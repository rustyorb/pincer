#!/usr/bin/env node
/**
 * Cross-platform detached server controller for RedPincer.
 * Zero external dependencies — uses only Node.js built-ins.
 *
 * Usage:
 *   node scripts/server-ctl.mjs start [--port <N>] [--host <addr>] [--prod]
 *   node scripts/server-ctl.mjs stop
 *   node scripts/server-ctl.mjs status
 */

import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_PORT = 6660;
const DEFAULT_HOST = "0.0.0.0";
const MAX_PORT_SCAN = 100;
const READY_TIMEOUT_MS = 30_000;
const READY_POLL_MS = 400;
const STOP_TIMEOUT_MS = 5_000;

/**
 * Ports blocked by the WHATWG Fetch Standard (browsers return ERR_UNSAFE_PORT)
 * and Next.js (`get-reserved-port.js`), including IRC ports 6665-6669 & 6697.
 */
const RESERVED_PORTS = {
  1: "tcpmux",
  7: "echo",
  9: "discard",
  11: "systat",
  13: "daytime",
  15: "netstat",
  17: "qotd",
  19: "chargen",
  20: "ftp-data",
  21: "ftp",
  22: "ssh",
  23: "telnet",
  25: "smtp",
  37: "time",
  42: "name",
  43: "nicname",
  53: "domain",
  69: "tftp",
  77: "rje",
  79: "finger",
  87: "link",
  95: "supdup",
  101: "hostname",
  102: "iso-tsap",
  103: "gppitnp",
  104: "acr-nema",
  109: "pop2",
  110: "pop3",
  111: "sunrpc",
  113: "auth",
  115: "sftp",
  117: "uucp-path",
  119: "nntp",
  123: "ntp",
  135: "epmap",
  137: "netbios-ns",
  139: "netbios-ssn",
  143: "imap",
  161: "snmp",
  179: "bgp",
  389: "ldap",
  427: "svrloc",
  465: "submissions",
  512: "exec",
  513: "login",
  514: "shell",
  515: "printer",
  526: "tempo",
  530: "courier",
  531: "chat",
  532: "netnews",
  540: "uucp",
  548: "afp",
  554: "rtsp",
  556: "remotefs",
  563: "nntps",
  587: "submission",
  601: "syslog-conn",
  636: "ldaps",
  989: "ftps-data",
  990: "ftps",
  993: "imaps",
  995: "pop3s",
  1719: "h323gatestat",
  1720: "h323hostcall",
  1723: "pptp",
  2049: "nfs",
  3659: "apple-sasl",
  4045: "npp",
  5060: "sip",
  5061: "sips",
  6000: "x11",
  6566: "sane-port",
  6665: "ircu",
  6666: "ircu",
  6667: "ircu",
  6668: "ircu",
  6669: "ircu",
  6697: "ircs-u",
  10080: "amanda",
};

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

const STATE_FILE = path.join(ROOT_DIR, ".pincer.json");
const PID_FILE = path.join(ROOT_DIR, ".pincer.pid");
const PORT_FILE = path.join(ROOT_DIR, ".pincer.port");
const LOG_FILE = path.join(ROOT_DIR, ".pincer.log");
const NEXT_BIN = path.join(ROOT_DIR, "node_modules", "next", "dist", "bin", "next");
const BUILD_ID_FILE = path.join(ROOT_DIR, ".next", "BUILD_ID");

const IS_WIN = process.platform === "win32";
const START_CMD = IS_WIN ? "start.bat" : "./start.sh";
const STOP_CMD = IS_WIN ? "stop.bat" : "./stop.sh";

function parseArgs(argv) {
  const args = argv.slice(2);
  let command = "";
  let portRaw = process.env.PINCER_PORT ?? "";
  let host = DEFAULT_HOST;
  let prod = false;
  let help = false;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") {
      help = true;
    } else if (arg === "--prod" || arg === "--production") {
      prod = true;
    } else if (arg === "--no-pause") {
      // Handled by .bat wrappers; ignore here.
    } else if (arg === "--port" || arg === "-p") {
      portRaw = args[i + 1] ?? "";
      i += 1;
    } else if (arg.startsWith("--port=")) {
      portRaw = arg.slice("--port=".length);
    } else if (arg === "--host" || arg === "-H") {
      host = args[i + 1] ?? DEFAULT_HOST;
      i += 1;
    } else if (arg.startsWith("--host=")) {
      host = arg.slice("--host=".length) || DEFAULT_HOST;
    } else if (!command && !arg.startsWith("-")) {
      command = arg.toLowerCase();
    } else {
      console.error(`Unknown option: ${arg}`);
      process.exit(1);
    }
  }

  let preferredPort = DEFAULT_PORT;
  if (portRaw !== "") {
    const parsed = Number.parseInt(portRaw, 10);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
      console.error(`Invalid port "${portRaw}". Use a number between 1 and 65535.`);
      process.exit(1);
    }
    preferredPort = parsed;
  }

  return { command, preferredPort, host, prod, help };
}

function printUsage() {
  console.log(`RedPincer Server Controller

Usage:
  ${START_CMD} [--port <N>] [--host <addr>] [--prod]
  ${STOP_CMD}
  node scripts/server-ctl.mjs status

Options:
  --port, -p <N>     Preferred port (default: ${DEFAULT_PORT}, env: PINCER_PORT)
                     If busy, automatically picks the next free port.
  --host, -H <addr>  Bind address (default: ${DEFAULT_HOST})
  --prod             Run production server (next start) instead of next dev.
  --help, -h         Show this help text.
`);
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err && err.code === "EPERM";
  }
}

function readState() {
  try {
    const raw = fs.readFileSync(STATE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    if (parsed && Number.isInteger(parsed.pid) && Number.isInteger(parsed.port)) {
      return parsed;
    }
  } catch {
    // Fall back to legacy .pincer.pid / .pincer.port files below.
  }

  try {
    const pid = Number.parseInt(fs.readFileSync(PID_FILE, "utf8").trim(), 10);
    if (!Number.isInteger(pid) || pid <= 0) return null;
    let port = DEFAULT_PORT;
    try {
      const p = Number.parseInt(fs.readFileSync(PORT_FILE, "utf8").trim(), 10);
      if (Number.isInteger(p) && p > 0) port = p;
    } catch {
      // Ignore missing port file.
    }
    return {
      pid,
      port,
      host: DEFAULT_HOST,
      mode: "dev",
      startedAt: null,
      logFile: ".pincer.log",
    };
  } catch {
    return null;
  }
}

function writeState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2) + "\n", "utf8");
  fs.writeFileSync(PID_FILE, String(state.pid) + "\n", "utf8");
  fs.writeFileSync(PORT_FILE, String(state.port) + "\n", "utf8");
}

function cleanStateFiles() {
  for (const file of [STATE_FILE, PID_FILE, PORT_FILE]) {
    try {
      fs.unlinkSync(file);
    } catch {
      // Already removed.
    }
  }
}

function canBind(port, bindHost) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();
    server.once("error", () => {
      resolve(false);
    });
    server.listen({ port, host: bindHost, exclusive: true }, () => {
      server.close(() => resolve(true));
    });
  });
}

async function isPortFree(port) {
  const freeAll = await canBind(port, "0.0.0.0");
  if (!freeAll) return false;
  return canBind(port, "127.0.0.1");
}

function getEphemeralPort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.once("error", reject);
    server.listen({ port: 0, host: "0.0.0.0" }, () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => {
        if (port > 0) resolve(port);
        else reject(new Error("Could not allocate an ephemeral port."));
      });
    });
  });
}

async function findFreePort(preferredPort) {
  const limit = Math.min(preferredPort + MAX_PORT_SCAN, 65535);
  for (let port = preferredPort; port <= limit; port += 1) {
    if (Object.hasOwn(RESERVED_PORTS, port)) continue;
    if (await isPortFree(port)) return port;
  }
  return getEphemeralPort();
}

function getLanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info && info.family === "IPv4" && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return [...new Set(ips)];
}

function checkHttpReady(port) {
  return new Promise((resolve) => {
    const req = http.get(
      {
        hostname: "127.0.0.1",
        port,
        path: "/",
        timeout: 2000,
      },
      (res) => {
        res.resume();
        resolve(typeof res.statusCode === "number" && res.statusCode > 0);
      }
    );
    req.once("error", () => resolve(false));
    req.once("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function tailFile(filePath, lines = 20) {
  try {
    const content = fs.readFileSync(filePath, "utf8");
    const split = content.split(/\r?\n/);
    return split.slice(-lines).join("\n").trim();
  } catch {
    return "";
  }
}

function printServerInfo(state, heading) {
  const modeLabel =
    state.mode === "prod" ? "Production (next start)" : "Development (next dev)";
  const lanIps = getLanIps();
  const bindHost = state.host || DEFAULT_HOST;
  const exposeLan = bindHost === "0.0.0.0" || bindHost === "::";

  console.log("");
  console.log("============================================================");
  console.log(`  ${heading}`);
  console.log("============================================================");
  console.log(`  Mode:        ${modeLabel}`);
  console.log("  Status:      Running in background (safe to close this terminal)");
  console.log(`  Local URL:   http://localhost:${state.port}`);
  if (exposeLan && lanIps.length > 0) {
    console.log(`  Network URL: http://${lanIps[0]}:${state.port}`);
    for (const extra of lanIps.slice(1)) {
      console.log(`               http://${extra}:${state.port}`);
    }
  } else if (exposeLan) {
    console.log(`  Network IP:  (no external IPv4 detected; bound to ${bindHost})`);
  } else {
    console.log(`  Bound Host:  ${bindHost}`);
  }
  console.log(`  Port:        ${state.port}`);
  console.log(`  PID:         ${state.pid}`);
  console.log(`  Log file:    ${state.logFile || ".pincer.log"}`);
  if (state.startedAt) {
    console.log(`  Started:     ${state.startedAt}`);
  }
  console.log(`  Stop cmd:    ${STOP_CMD}`);
  console.log("============================================================");
  console.log("");
}

async function cmdStart({ preferredPort, host, prod }) {
  const existing = readState();
  if (existing && isPidAlive(existing.pid)) {
    printServerInfo(existing, "RedPincer is already running");
    return;
  }
  if (existing) {
    console.log(
      `Found stale server state (PID ${existing.pid} is not running). Cleaning up...`
    );
    cleanStateFiles();
  }

  if (!fs.existsSync(NEXT_BIN)) {
    console.error("Dependencies are not installed (Next.js binary not found).");
    console.error("Run: npm ci");
    process.exit(1);
  }

  if (prod && !fs.existsSync(BUILD_ID_FILE)) {
    console.error("Production build not found (.next/BUILD_ID is missing).");
    console.error("Run: npm run build");
    process.exit(1);
  }

  console.log(`Checking port ${preferredPort}...`);
  const port = await findFreePort(preferredPort);
  if (Object.hasOwn(RESERVED_PORTS, preferredPort)) {
    console.log(
      `Port ${preferredPort} is blocked by browsers/Next.js (reserved for ${RESERVED_PORTS[preferredPort]}) — automatically using free port ${port}.`
    );
  } else if (port !== preferredPort) {
    console.log(
      `Port ${preferredPort} is busy — automatically using free port ${port}.`
    );
  } else {
    console.log(`Port ${port} is free.`);
  }

  const mode = prod ? "prod" : "dev";
  const modeCmd = prod ? "start" : "dev";
  const startedAt = new Date().toISOString();

  const logFd = fs.openSync(LOG_FILE, "w");
  fs.writeSync(
    logFd,
    `[RedPincer] Starting ${mode} server on ${host}:${port} at ${startedAt}\n`
  );

  let child;
  try {
    child = spawn(
      process.execPath,
      [NEXT_BIN, modeCmd, "-H", host, "-p", String(port)],
      {
        cwd: ROOT_DIR,
        detached: true,
        windowsHide: true,
        stdio: ["ignore", logFd, logFd],
        env: { ...process.env, PORT: String(port) },
      }
    );
  } catch (err) {
    fs.closeSync(logFd);
    console.error(`Failed to spawn server: ${err.message}`);
    process.exit(1);
  }

  fs.closeSync(logFd);

  if (!child.pid) {
    console.error("Failed to start RedPincer (no PID returned).");
    process.exit(1);
  }

  child.unref();

  const state = {
    pid: child.pid,
    port,
    host,
    mode,
    startedAt,
    logFile: ".pincer.log",
  };
  writeState(state);

  process.stdout.write(
    `Starting RedPincer (${mode}) on port ${port} (PID ${child.pid})`
  );

  const deadline = Date.now() + READY_TIMEOUT_MS;
  let ready = false;
  let ticks = 0;

  while (Date.now() < deadline) {
    if (!isPidAlive(child.pid)) {
      console.log("\n");
      console.error("RedPincer exited before becoming ready.");
      const tail = tailFile(LOG_FILE, 20);
      if (tail) {
        console.error("\n--- Last lines of .pincer.log ---");
        console.error(tail);
        console.error("---------------------------------\n");
      }
      cleanStateFiles();
      process.exit(1);
    }

    if (await checkHttpReady(port)) {
      ready = true;
      break;
    }

    ticks += 1;
    if (ticks % 2 === 0) process.stdout.write(".");
    await sleep(READY_POLL_MS);
  }

  console.log("");

  if (ready) {
    printServerInfo(state, "RedPincer is running");
  } else {
    printServerInfo(state, "RedPincer started (still warming up)");
    console.log(
      `Note: Server did not respond within ${READY_TIMEOUT_MS / 1000}s yet. Check .pincer.log if it does not open shortly.\n`
    );
  }
}

async function cmdStop() {
  const state = readState();
  if (!state) {
    console.log("RedPincer is not currently running.");
    return;
  }

  if (!isPidAlive(state.pid)) {
    cleanStateFiles();
    console.log(
      `RedPincer is not currently running (cleaned stale PID ${state.pid}).`
    );
    return;
  }

  console.log(`Stopping RedPincer (PID ${state.pid}, port ${state.port})...`);

  if (IS_WIN) {
    try {
      execFileSync("taskkill", ["/PID", String(state.pid), "/T", "/F"], {
        stdio: "ignore",
      });
    } catch {
      try {
        process.kill(state.pid);
      } catch {
        // Process already exited.
      }
    }
  } else {
    try {
      process.kill(-state.pid, "SIGTERM");
    } catch {
      try {
        process.kill(state.pid, "SIGTERM");
      } catch {
        // Process already exited.
      }
    }

    const deadline = Date.now() + STOP_TIMEOUT_MS;
    while (Date.now() < deadline && isPidAlive(state.pid)) {
      await sleep(200);
    }

    if (isPidAlive(state.pid)) {
      try {
        process.kill(-state.pid, "SIGKILL");
      } catch {
        try {
          process.kill(state.pid, "SIGKILL");
        } catch {
          // Process already exited.
        }
      }
    }
  }

  const waitFreeDeadline = Date.now() + 2000;
  while (Date.now() < waitFreeDeadline && isPidAlive(state.pid)) {
    await sleep(150);
  }

  cleanStateFiles();

  const portFree = await isPortFree(state.port);
  if (portFree) {
    console.log(`RedPincer stopped. Port ${state.port} is free.`);
  } else {
    console.log(
      `RedPincer stopped (PID ${state.pid} terminated). Note: port ${state.port} may still be releasing.`
    );
  }
}

function cmdStatus() {
  const state = readState();
  if (!state) {
    console.log("RedPincer is not currently running.");
    return;
  }
  if (!isPidAlive(state.pid)) {
    cleanStateFiles();
    console.log("RedPincer is not currently running (cleaned stale state).");
    return;
  }
  printServerInfo(state, "RedPincer status");
}

async function main() {
  const opts = parseArgs(process.argv);
  if (opts.help || !opts.command) {
    printUsage();
    process.exit(opts.help ? 0 : 1);
  }

  if (opts.command === "start") {
    await cmdStart(opts);
  } else if (opts.command === "stop") {
    await cmdStop();
  } else if (opts.command === "status") {
    cmdStatus();
  } else {
    console.error(`Unknown command: ${opts.command}`);
    printUsage();
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
