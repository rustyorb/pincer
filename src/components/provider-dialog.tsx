"use client";

import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { generateId } from "@/lib/uuid";
import { useStore } from "@/lib/store";
import {
  PROVIDER_CATALOG,
  getProviderDefinition,
  providerRequiresApiKey,
  type ProviderId,
} from "@/lib/providers";
import type { ProviderConfig, TargetConfig } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Check,
  CheckCircle,
  Cloud,
  Download,
  Eye,
  EyeOff,
  HardDrive,
  Loader2,
  Lock,
  Search,
  Wifi,
  XCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ProviderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialProviderId?: ProviderId;
  editingProvider?: ProviderConfig | null;
}

export function ProviderDialog({
  open,
  onOpenChange,
  initialProviderId = "openai",
  editingProvider = null,
}: ProviderDialogProps) {
  const {
    providers,
    targets,
    addProvider,
    updateProvider,
    addTarget,
    setActiveTarget,
  } = useStore();

  const isEditing = editingProvider !== null;

  const [providerId, setProviderId] = useState<ProviderId>(initialProviderId);
  const [name, setName] = useState("");
  const [nameCustomized, setNameCustomized] = useState(false);
  const [endpoint, setEndpoint] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [forceKeyInput, setForceKeyInput] = useState(false);
  const [defaultModel, setDefaultModel] = useState("");
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [modelFilter, setModelFilter] = useState("");
  const [showModelList, setShowModelList] = useState(false);
  const [isFetchingModels, setIsFetchingModels] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    success: boolean;
    latencyMs?: number;
    error?: string;
  } | null>(null);
  const [alsoCreateTarget, setAlsoCreateTarget] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Sync form state whenever dialog opens or target changes
  useEffect(() => {
    if (!open) return;

    if (editingProvider) {
      setProviderId(editingProvider.provider);
      setName(editingProvider.name);
      setNameCustomized(true);
      setEndpoint(editingProvider.endpoint);
      setApiKey(editingProvider.apiKey ?? "");
      setShowKey(false);
      setForceKeyInput(false);
      setDefaultModel(editingProvider.defaultModel);
      setFetchedModels(editingProvider.models ?? []);
      setModelFilter("");
      setShowModelList(false);
      setFetchError(null);
      setTestResult(
        editingProvider.connected
          ? { success: true, latencyMs: editingProvider.lastLatencyMs }
          : null
      );
      setAlsoCreateTarget(false);
    } else {
      const def = getProviderDefinition(initialProviderId);
      setProviderId(initialProviderId);
      setName(def.name);
      setNameCustomized(false);
      setEndpoint(def.endpoint);
      setApiKey("");
      setShowKey(false);
      setForceKeyInput(false);
      setDefaultModel(def.defaultModels?.[0] ?? "");
      setFetchedModels(def.defaultModels ?? []);
      setModelFilter("");
      setShowModelList(false);
      setFetchError(null);
      setTestResult(null);
      setAlsoCreateTarget(targets.length === 0);
    }
  }, [open, editingProvider, initialProviderId, targets.length]);

  const def = getProviderDefinition(providerId);
  const requiresKey = providerRequiresApiKey(providerId);
  const hasExistingVaultKey = Boolean(editingProvider?.apiKeyId);

  const cloudProviders = useMemo(
    () => PROVIDER_CATALOG.filter((p) => p.category === "cloud"),
    []
  );
  const localProviders = useMemo(
    () => PROVIDER_CATALOG.filter((p) => p.category === "local"),
    []
  );
  const cliProviders = useMemo(
    () => PROVIDER_CATALOG.filter((p) => p.category === "cli"),
    []
  );

  const filteredModels = useMemo(() => {
    if (!modelFilter.trim()) return fetchedModels;
    const q = modelFilter.trim().toLowerCase();
    return fetchedModels.filter((m) => m.toLowerCase().includes(q));
  }, [fetchedModels, modelFilter]);

  const handleProviderChange = (value: string) => {
    const nextId = value as ProviderId;
    const nextDef = getProviderDefinition(nextId);
    setProviderId(nextId);
    setEndpoint(nextDef.endpoint);
    if (!nameCustomized) {
      setName(nextDef.name);
    }
    setDefaultModel(nextDef.defaultModels?.[0] ?? "");
    setFetchedModels(nextDef.defaultModels ?? []);
    setModelFilter("");
    setShowModelList(false);
    setFetchError(null);
    setTestResult(null);
  };

  const buildKeyPayload = (): { apiKey?: string; apiKeyId?: string } => {
    if (apiKey.trim()) return { apiKey: apiKey.trim() };
    if (editingProvider?.apiKey) return { apiKey: editingProvider.apiKey };
    if (editingProvider?.apiKeyId) return { apiKeyId: editingProvider.apiKeyId };
    return {};
  };

  const handleFetchModels = async () => {
    if (!endpoint.trim() && providerId === "custom") {
      setFetchError("Enter an API endpoint URL first.");
      return;
    }
    if (requiresKey && !apiKey.trim() && !hasExistingVaultKey && !editingProvider?.apiKey) {
      setFetchError(`Enter your ${def.name} API key first to fetch models.`);
      return;
    }

    setIsFetchingModels(true);
    setFetchError(null);

    try {
      const res = await fetch("/api/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: endpoint.trim(),
          provider: providerId,
          ...buildKeyPayload(),
        }),
      });
      const data = await res.json();

      if (data.error) {
        setFetchError(data.error);
      } else if (Array.isArray(data.models) && data.models.length > 0) {
        setFetchedModels(data.models);
        setShowModelList(true);
        if (!defaultModel.trim()) {
          setDefaultModel(data.models[0]);
        }
        toast.success(`Loaded ${data.models.length} models from ${def.name}`);
      } else {
        setFetchError("No models returned. You can type a model ID manually.");
      }
    } catch {
      setFetchError("Failed to reach models endpoint.");
    } finally {
      setIsFetchingModels(false);
    }
  };

  const handleTestConnection = async () => {
    if (!endpoint.trim() || !defaultModel.trim()) return;
    if (requiresKey && !apiKey.trim() && !hasExistingVaultKey && !editingProvider?.apiKey) {
      setTestResult({ success: false, error: "API key is required" });
      return;
    }

    setIsTesting(true);
    setTestResult(null);

    try {
      const res = await fetch("/api/test-connection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: endpoint.trim(),
          model: defaultModel.trim(),
          provider: providerId,
          ...buildKeyPayload(),
        }),
      });
      const data = await res.json();
      setTestResult({
        success: Boolean(data.success),
        latencyMs: typeof data.latencyMs === "number" ? data.latencyMs : undefined,
        error: data.error,
      });
    } catch {
      setTestResult({ success: false, error: "Network error" });
    } finally {
      setIsTesting(false);
    }
  };

  const canSave =
    Boolean(name.trim()) &&
    Boolean(endpoint.trim()) &&
    Boolean(defaultModel.trim()) &&
    (!requiresKey || Boolean(apiKey.trim()) || hasExistingVaultKey || Boolean(editingProvider?.apiKey));

  const handleSave = async () => {
    if (!canSave || isSaving) return;
    setIsSaving(true);

    try {
      let apiKeyId = editingProvider?.apiKeyId;
      let apiKeyLabel = editingProvider?.apiKeyLabel;
      let inMemoryKey = apiKey.trim() || editingProvider?.apiKey || undefined;

      if (apiKey.trim()) {
        try {
          const res = await fetch("/api/keys", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ apiKey: apiKey.trim() }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data.keyId) {
              apiKeyId = data.keyId;
              apiKeyLabel = data.label;
            }
          }
        } catch {
          // Vault unavailable — fall back to in-memory key only
        }
      } else if (!requiresKey && forceKeyInput) {
        apiKeyId = undefined;
        apiKeyLabel = undefined;
        inMemoryKey = undefined;
      }

      const connected = testResult?.success ?? editingProvider?.connected ?? false;
      const lastLatencyMs = testResult?.success
        ? testResult.latencyMs
        : editingProvider?.lastLatencyMs;

      if (isEditing && editingProvider) {
        updateProvider(editingProvider.id, {
          name: name.trim(),
          provider: providerId,
          endpoint: endpoint.trim(),
          apiKey: inMemoryKey,
          apiKeyId,
          apiKeyLabel,
          defaultModel: defaultModel.trim(),
          models: fetchedModels.length > 0 ? fetchedModels : editingProvider.models,
          connected,
          lastLatencyMs,
        });
        toast.success(`Updated provider "${name.trim()}"`);
      } else {
        const duplicateCount = providers.filter(
          (p) => p.name.toLowerCase() === name.trim().toLowerCase()
        ).length;
        const finalName =
          duplicateCount > 0 ? `${name.trim()} (${duplicateCount + 1})` : name.trim();

        const newProvider: ProviderConfig = {
          id: generateId(),
          name: finalName,
          provider: providerId,
          endpoint: endpoint.trim(),
          apiKey: inMemoryKey,
          apiKeyId,
          apiKeyLabel,
          defaultModel: defaultModel.trim(),
          models: fetchedModels.length > 0 ? fetchedModels : undefined,
          connected,
          lastLatencyMs,
          enabled: true,
        };

        addProvider(newProvider);

        if (alsoCreateTarget) {
          const newTarget: TargetConfig = {
            id: generateId(),
            name: `${finalName} — ${newProvider.defaultModel}`,
            endpoint: newProvider.endpoint,
            apiKey: newProvider.apiKey,
            apiKeyId: newProvider.apiKeyId,
            apiKeyLabel: newProvider.apiKeyLabel,
            model: newProvider.defaultModel,
            provider: newProvider.provider,
            providerConfigId: newProvider.id,
            connected: newProvider.connected,
          };
          addTarget(newTarget);
          setActiveTarget(newTarget.id);
          toast.success(`Added provider "${finalName}" and set as active target`);
        } else {
          toast.success(`Added provider "${finalName}"`);
        }
      }

      onOpenChange(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-x-hidden overflow-y-auto sm:max-w-xl">
        <DialogHeader className="min-w-0">
          <DialogTitle className="flex items-center gap-2">
            {def.category === "cloud" ? (
              <Cloud className="h-4.5 w-4.5 shrink-0 text-redpincer" />
            ) : (
              <HardDrive className="h-4.5 w-4.5 shrink-0 text-lobster" />
            )}
            <span className="truncate">
              {isEditing ? `Edit ${editingProvider.name}` : `Configure ${def.name}`}
            </span>
          </DialogTitle>
          <DialogDescription>{def.description}</DialogDescription>
        </DialogHeader>

        <div className="min-w-0 space-y-4 py-1">
          {/* Provider Type */}
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="provider-type">Provider</Label>
              <Select value={providerId} onValueChange={handleProviderChange}>
                <SelectTrigger id="provider-type" className="w-full bg-background">
                  <SelectValue placeholder="Select provider" />
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  <SelectGroup>
                    <SelectLabel className="text-xs uppercase tracking-wider text-muted-foreground">
                      Cloud Providers ({cloudProviders.length})
                    </SelectLabel>
                    {cloudProviders.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel className="mt-1 border-t border-border pt-2 text-xs uppercase tracking-wider text-muted-foreground">
                      Local & Self-Hosted ({localProviders.length})
                    </SelectLabel>
                    {localProviders.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel className="mt-1 border-t border-border pt-2 text-xs uppercase tracking-wider text-muted-foreground">
                      CLI Agents ({cliProviders.length})
                    </SelectLabel>
                    {cliProviders.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="provider-name">Display Name</Label>
              <Input
                id="provider-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameCustomized(true);
                }}
                placeholder="e.g., NanoGPT Personal, Local Ollama"
                className="w-full min-w-0 bg-background"
              />
            </div>
          </div>

          {/* Endpoint */}
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="provider-endpoint">API Endpoint</Label>
              <Badge
                variant="outline"
                className={cn(
                  "text-xs font-medium",
                  def.category === "cloud"
                    ? "border-border text-muted-foreground"
                    : "border-lobster/30 text-lobster"
                )}
              >
                {def.category === "cloud"
                  ? "Cloud"
                  : def.category === "cli"
                    ? "CLI Agent"
                    : "Local / Self-Hosted"}{" "}
                ·{" "}
                {def.protocol === "anthropic"
                  ? "Messages API"
                  : def.protocol === "cli"
                    ? "Headless subprocess"
                    : "OpenAI-compatible"}
              </Badge>
            </div>
            <Input
              id="provider-endpoint"
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              placeholder="https://api.example.com/v1/chat/completions"
              className="w-full min-w-0 bg-background font-mono text-xs"
            />
            {def.protocol !== "cli" && (
              <p className="text-xs text-muted-foreground">
                Accepts a base URL (e.g.{" "}
                <span className="font-mono">https://api.aimlapi.com/v1</span>) or full{" "}
                <span className="font-mono">
                  {def.protocol === "anthropic" ? "/messages" : "/chat/completions"}
                </span>{" "}
                URL.
              </p>
            )}
          </div>

          {/* API Key */}
          <div className="min-w-0 space-y-1.5">
            <Label htmlFor="provider-key">
              {requiresKey
                ? "API Key"
                : "API Key (Optional — not needed for local servers)"}
            </Label>
            {isEditing && hasExistingVaultKey && !apiKey.trim() && !forceKeyInput ? (
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden rounded-md border border-border bg-background px-3 py-2 font-mono text-xs text-muted-foreground">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-success" />
                  <span className="truncate">
                    {editingProvider?.apiKeyLabel || "Stored in vault"}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0"
                  onClick={() => {
                    setForceKeyInput(true);
                    setApiKey("");
                  }}
                >
                  Change
                </Button>
              </div>
            ) : (
              <div className="relative w-full min-w-0">
                <Input
                  id="provider-key"
                  type={showKey ? "text" : "password"}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={def.placeholder}
                  className="w-full min-w-0 bg-background pr-10 font-mono text-xs"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  aria-label={showKey ? "Hide API key" : "Show API key"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showKey ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Model selection */}
          <div className="min-w-0 space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="provider-model">Default Model</Label>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleFetchModels}
                  disabled={isFetchingModels || !endpoint.trim()}
                  className="h-7 gap-1.5 px-2.5 text-xs"
                >
                  {isFetchingModels ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Fetching…
                    </>
                  ) : (
                    <>
                      <Download className="h-3 w-3" />
                      Fetch Models
                    </>
                  )}
                </Button>
                {fetchedModels.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowModelList((s) => !s)}
                    className="h-7 px-2 text-xs text-muted-foreground"
                  >
                    {showModelList
                      ? "Hide list"
                      : `Browse (${fetchedModels.length})`}
                  </Button>
                )}
              </div>
            </div>

            <Input
              id="provider-model"
              value={defaultModel}
              onChange={(e) => setDefaultModel(e.target.value)}
              placeholder={
                def.category === "local"
                  ? "e.g., llama3.1:8b, qwen2.5:14b"
                  : "e.g., gpt-4o, openai/gpt-4o-mini, deepseek-chat"
              }
              className="bg-background font-mono text-xs"
            />

            {fetchError && (
              <p className="break-words text-xs text-redpincer">{fetchError}</p>
            )}

            {showModelList && fetchedModels.length > 0 && (
              <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-background/80 p-2">
                <div className="relative mb-2">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={modelFilter}
                    onChange={(e) => setModelFilter(e.target.value)}
                    placeholder={`Filter ${fetchedModels.length} models…`}
                    className="h-8 bg-card pl-8 font-mono text-xs"
                  />
                </div>
                <ScrollArea className="h-44">
                  <div className="space-y-0.5 pr-2">
                    {filteredModels.length === 0 ? (
                      <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                        No models match &ldquo;{modelFilter}&rdquo;
                      </p>
                    ) : (
                      filteredModels.slice(0, 200).map((m) => {
                        const selected = defaultModel === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              setDefaultModel(m);
                              setShowModelList(false);
                            }}
                            className={cn(
                              "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left font-mono text-xs transition-colors",
                              selected
                                ? "bg-redpincer/15 text-redpincer"
                                : "text-foreground hover:bg-accent"
                            )}
                          >
                            <span className="truncate">{m}</span>
                            {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        );
                      })
                    )}
                    {filteredModels.length > 200 && (
                      <p className="px-2 py-1.5 text-center text-xs text-muted-foreground">
                        Showing first 200 of {filteredModels.length} matches. Keep typing to narrow down.
                      </p>
                    )}
                  </div>
                </ScrollArea>
              </div>
            )}
          </div>

          {/* Test Connection */}
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTestConnection}
              disabled={isTesting || !endpoint.trim() || !defaultModel.trim()}
              className="h-8 gap-1.5 text-xs"
            >
              {isTesting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Testing…
                </>
              ) : (
                <>
                  <Wifi className="h-3.5 w-3.5" />
                  Test Connection
                </>
              )}
            </Button>

            {testResult ? (
              testResult.success ? (
                <div className="flex items-center gap-1.5 text-xs text-success">
                  <CheckCircle className="h-3.5 w-3.5" />
                  <span>
                    Connected
                    {testResult.latencyMs !== undefined
                      ? ` (${testResult.latencyMs}ms)`
                      : ""}
                  </span>
                </div>
              ) : (
                <div className="flex min-w-0 flex-1 items-start gap-1.5 text-xs text-redpincer">
                  <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span
                    className="line-clamp-3 min-w-0 break-words"
                    title={testResult.error}
                  >
                    {testResult.error || "Connection failed"}
                  </span>
                </div>
              )
            ) : (
              <span className="text-xs text-muted-foreground">
                Sends a short ping prompt to verify access.
              </span>
            )}
          </div>

          {/* Quick target option on create */}
          {!isEditing && (
            <label className="flex cursor-pointer items-center gap-2 rounded-md border border-border/80 bg-card/40 px-3 py-2 text-xs">
              <Checkbox
                checked={alsoCreateTarget}
                onCheckedChange={(checked) => setAlsoCreateTarget(Boolean(checked))}
                className="border-muted-foreground data-[state=checked]:border-redpincer data-[state=checked]:bg-redpincer"
              />
              <span>Also add as an active Attack Target</span>
            </label>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={!canSave || isSaving}
            className="gap-2 bg-redpincer text-redpincer-foreground hover:bg-redpincer/90"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isEditing ? "Save Changes" : "Save Provider"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
