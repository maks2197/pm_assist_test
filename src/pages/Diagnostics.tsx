import { useState } from "react";
import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  Database,
  Bot,
  Brain,
  Globe,
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Zap,
} from "lucide-react";

type CheckStatus = "ok" | "error" | "warning";

const statusConfig: Record<CheckStatus, { icon: typeof CheckCircle2; color: string; label: string }> = {
  ok: { icon: CheckCircle2, color: "text-green-500", label: "Operational" },
  error: { icon: XCircle, color: "text-red-500", label: "Failed" },
  warning: { icon: AlertTriangle, color: "text-yellow-500", label: "Warning" },
};

const checkIcons: Record<string, typeof Database> = {
  database: Database,
  telegram: Bot,
  llm: Brain,
  webhook: Globe,
};

export default function Diagnostics() {
  const [running, setRunning] = useState(false);
  const { data, refetch, isFetching } = trpc.diagnostics.runAll.useQuery(undefined, {
    refetchInterval: 30000,
  });

  const handleRefresh = async () => {
    setRunning(true);
    await refetch();
    toast.success("Diagnostics refreshed");
    setRunning(false);
  };

  const overallColor = data?.overall === "healthy"
    ? "bg-green-500"
    : data?.overall === "critical"
    ? "bg-red-500"
    : "bg-yellow-500";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Diagnostics</h1>
          <p className="text-muted-foreground">Check all system connections and status</p>
        </div>
        <Button onClick={handleRefresh} disabled={running || isFetching}>
          <RefreshCw className={`h-4 w-4 mr-1 ${(running || isFetching) ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Overall Status */}
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center gap-4">
            <div className={`h-4 w-4 rounded-full ${overallColor}`} />
            <div>
              <p className="text-lg font-semibold capitalize">{data?.overall ?? "checking..."}</p>
              <p className="text-sm text-muted-foreground">
                Last checked: {data ? new Date(data.timestamp).toLocaleTimeString() : "—"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Individual Checks */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {data?.checks && Object.entries(data.checks).map(([key, check]) => {
          const config = statusConfig[check.status as CheckStatus];
          const Icon = config.icon;
          const CheckIcon = checkIcons[key] ?? Zap;
          return (
            <Card key={key}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <CheckIcon className="h-5 w-5 text-muted-foreground" />
                    <div>
                      <p className="font-medium capitalize">{key}</p>
                      <p className="text-sm text-muted-foreground">{check.message}</p>
                      {check.latency && (
                        <p className="text-xs text-muted-foreground">{check.latency}ms</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Icon className={`h-5 w-5 ${config.color}`} />
                    <span className={`text-xs font-medium ${config.color}`}>{config.label}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}

        {!data && (
          <Card className="md:col-span-2">
            <CardContent className="p-6 text-center text-muted-foreground">
              <RefreshCw className="h-8 w-8 mx-auto mb-2 animate-spin" />
              Running diagnostics...
            </CardContent>
          </Card>
        )}
      </div>

      {/* Manual Tests */}
      <Card>
        <CardHeader>
          <CardTitle>Manual Tests</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <TelegramTest />
        </CardContent>
      </Card>
    </div>
  );
}

function TelegramTest() {
  const [token, setToken] = useState("");
  const [result, setResult] = useState<{ success: boolean; bot?: { username: string }; error?: string } | null>(null);
  const testTg = trpc.diagnostics.testTelegram.useMutation();

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Test Telegram Token</p>
      <div className="flex gap-2">
        <Input
          placeholder="Paste bot token"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className="flex-1"
        />
        <Button
          disabled={!token.trim() || testTg.isPending}
          onClick={async () => {
            const res = await testTg.mutateAsync({ token });
            setResult(res);
          }}
        >
          {testTg.isPending ? "Testing..." : "Test"}
        </Button>
      </div>
      {result && (
        <div className="text-sm">
          {result.success ? (
            <p className="text-green-600 flex items-center gap-1">
              <CheckCircle2 className="h-4 w-4" />
              Connected as @{result.bot?.username}
            </p>
          ) : (
            <p className="text-red-600 flex items-center gap-1">
              <XCircle className="h-4 w-4" />
              {result.error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
