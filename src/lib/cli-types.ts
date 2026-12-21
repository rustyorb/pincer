import type { ProviderId } from "./providers";

export type CliAgentStatus =
  | "ready"
  | "update_available"
  | "issue"
  | "not_installed";

export interface CliAgentProbeResult {
  providerId: ProviderId;
  name: string;
  description: string;
  status: CliAgentStatus;
  installed: boolean;
  binaryPath?: string;
  installedVersion?: string;
  latestVersion?: string;
  updateAvailable: boolean;
  deprecated?: boolean;
  issueMessage?: string;
  fixHint?: string;
  updateCommand?: string;
  installCommand: string;
  authDetected: boolean;
  supportsHeadless: boolean;
  defaultModel: string;
  suggestedModels: string[];
}
