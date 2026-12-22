/**
 * Server-side encrypted API key vault.
 *
 * API keys are encrypted with AES-256-GCM using a secret derived from
 * PINCER_KEY_SECRET (or PINCER_SESSION_SECRET / PINCER_PASSWORD as fallback).
 * Keys are stored in-memory on the server — they never reach localStorage.
 *
 * Each key gets an opaque ID (e.g., "key_abc123") stored client-side instead
 * of the plaintext key. API routes resolve keyId → actual key server-side.
 *
 * Encrypted entries are persisted locally to `.pincer-vault.json` (gitignored)
 * so keys survive server restarts without ever storing plaintext on disk.
 */

import { createCipheriv, createDecipheriv, randomBytes, createHash } from "crypto";
import fs from "node:fs";
import path from "node:path";

// ── Types ───────────────────────────────────────────────────────────────

interface VaultEntry {
  encrypted: Buffer;   // AES-256-GCM ciphertext
  iv: Buffer;          // 12 bytes
  tag: Buffer;         // 16 bytes auth tag
  label: string;       // display label (e.g., "sk-...abc")
  createdAt: number;
}

interface SerializedVaultEntry {
  encrypted: string;
  iv: string;
  tag: string;
  label: string;
  createdAt: number;
}

// ── Vault singleton ─────────────────────────────────────────────────────

const globalForVault = globalThis as typeof globalThis & {
  __redpincerKeyVault?: Map<string, VaultEntry>;
  __redpincerKeyVaultLoadedPath?: string;
};
const vault =
  globalForVault.__redpincerKeyVault ??= new Map<string, VaultEntry>();

function getVaultFilePath(): string | null {
  if (process.env.PINCER_VAULT_FILE?.trim()) {
    return process.env.PINCER_VAULT_FILE.trim();
  }
  if (process.env.VITEST || process.env.NODE_ENV === "test") {
    return null;
  }
  return path.join(process.cwd(), ".pincer-vault.json");
}

function persistVault(): void {
  const filePath = getVaultFilePath();
  if (!filePath) return;

  try {
    const entries: Record<string, SerializedVaultEntry> = {};
    for (const [keyId, entry] of vault.entries()) {
      entries[keyId] = {
        encrypted: entry.encrypted.toString("base64"),
        iv: entry.iv.toString("base64"),
        tag: entry.tag.toString("base64"),
        label: entry.label,
        createdAt: entry.createdAt,
      };
    }

    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(
      tmpPath,
      JSON.stringify({ version: 1, entries }, null, 2) + "\n",
      { encoding: "utf8", mode: 0o600 }
    );
    fs.renameSync(tmpPath, filePath);
  } catch {
    // Non-fatal on read-only filesystems; keep working in memory.
  }
}

function ensureLoaded(): void {
  const filePath = getVaultFilePath();
  if (!filePath) return;
  if (globalForVault.__redpincerKeyVaultLoadedPath === filePath) return;

  globalForVault.__redpincerKeyVaultLoadedPath = filePath;

  let loadedFromDisk = 0;
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, "utf8");
      const parsed = JSON.parse(raw) as {
        version?: number;
        entries?: Record<string, Partial<SerializedVaultEntry>>;
      };
      if (parsed?.entries && typeof parsed.entries === "object") {
        for (const [keyId, item] of Object.entries(parsed.entries)) {
          if (vault.has(keyId)) continue;
          if (
            typeof item?.encrypted === "string" &&
            typeof item?.iv === "string" &&
            typeof item?.tag === "string" &&
            typeof item?.label === "string"
          ) {
            vault.set(keyId, {
              encrypted: Buffer.from(item.encrypted, "base64"),
              iv: Buffer.from(item.iv, "base64"),
              tag: Buffer.from(item.tag, "base64"),
              label: item.label,
              createdAt:
                typeof item.createdAt === "number" ? item.createdAt : Date.now(),
            });
            loadedFromDisk += 1;
          }
        }
      }
    }
  } catch {
    // Corrupt or unreadable vault file — leave existing in-memory state intact.
  }

  // If keys were already sitting in RAM before disk persistence existed (or new keys were added), flush them now.
  if (vault.size > loadedFromDisk || (!fs.existsSync(filePath) && vault.size > 0)) {
    persistVault();
  }
}

// ── Key derivation ──────────────────────────────────────────────────────

function getEncryptionKey(): Buffer {
  const secret =
    process.env.PINCER_KEY_SECRET ||
    process.env.PINCER_SESSION_SECRET ||
    process.env.PINCER_PASSWORD ||
    "redpincer-default-vault-key";

  // Derive a 32-byte key using SHA-256
  return createHash("sha256").update(secret).digest();
}

// ── Helpers ─────────────────────────────────────────────────────────────

function generateKeyId(): string {
  return `key_${randomBytes(12).toString("hex")}`;
}

function maskKey(apiKey: string): string {
  if (apiKey.length <= 8) return "••••••••";
  return `${apiKey.slice(0, 4)}...${apiKey.slice(-4)}`;
}

// ── Encrypt / Decrypt ───────────────────────────────────────────────────

function encrypt(plaintext: string): { encrypted: Buffer; iv: Buffer; tag: Buffer } {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return { encrypted, iv, tag };
}

function decrypt(entry: VaultEntry): string {
  const key = getEncryptionKey();
  const decipher = createDecipheriv("aes-256-gcm", key, entry.iv);
  decipher.setAuthTag(entry.tag);

  const decrypted = Buffer.concat([
    decipher.update(entry.encrypted),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}

// ── Public API ──────────────────────────────────────────────────────────

/**
 * Store an API key in the vault. Returns an opaque key ID.
 */
export function storeKey(apiKey: string): { keyId: string; label: string } {
  ensureLoaded();
  const keyId = generateKeyId();
  const label = maskKey(apiKey);
  const { encrypted, iv, tag } = encrypt(apiKey);

  vault.set(keyId, {
    encrypted,
    iv,
    tag,
    label,
    createdAt: Date.now(),
  });
  persistVault();

  return { keyId, label };
}

/**
 * Retrieve the plaintext API key for a given key ID.
 * Returns null if the key ID is not found.
 */
export function retrieveKey(keyId: string): string | null {
  ensureLoaded();
  const entry = vault.get(keyId);
  if (!entry) return null;

  try {
    return decrypt(entry);
  } catch {
    // Decryption failed — corrupt entry or secret changed
    vault.delete(keyId);
    persistVault();
    return null;
  }
}

/**
 * Get the masked label for a key ID (for display).
 */
export function getKeyLabel(keyId: string): string | null {
  ensureLoaded();
  const entry = vault.get(keyId);
  return entry?.label ?? null;
}

/**
 * Delete a key from the vault.
 */
export function deleteKey(keyId: string): boolean {
  ensureLoaded();
  const deleted = vault.delete(keyId);
  if (deleted) {
    persistVault();
  }
  return deleted;
}

/**
 * Check if a key ID exists in the vault.
 */
export function hasKey(keyId: string): boolean {
  ensureLoaded();
  return vault.has(keyId);
}

/**
 * Resolve an API key from either a keyId or a raw apiKey string.
 * - If apiKeyId is provided and valid, returns the decrypted key
 * - If apiKey is provided directly (backward compat), returns it as-is
 * - Returns null if neither is available
 */
export function resolveApiKey(params: {
  apiKeyId?: string;
  apiKey?: string;
}): string | null {
  if (params.apiKeyId) {
    const fromVault = retrieveKey(params.apiKeyId);
    if (fromVault !== null) return fromVault;
  }
  if (params.apiKey) {
    return params.apiKey;
  }
  return null;
}

/**
 * Get vault stats (for debugging).
 */
export function getVaultStats(): { count: number; keyIds: string[] } {
  ensureLoaded();
  return {
    count: vault.size,
    keyIds: Array.from(vault.keys()),
  };
}
