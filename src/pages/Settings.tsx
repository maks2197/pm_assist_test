import { useState } from "react";
import { trpc } from "@/providers/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Bot, Key, Brain, Save, Plus, Trash2, TestTube } from "lucide-react";

export default function Settings() {
  const utils = trpc.useUtils();
  const { data: providers } = trpc.settings.listProviders.useQuery();
  const { data: botToken } = trpc.settings.getSetting.useQuery({ key: "telegram_bot_token" });
  const createProv = trpc.settings.createProvider.useMutation({
    onSuccess: () => { utils.settings.listProviders.invalidate(); toast.success("Provider added"); },
  });
  const updateProv = trpc.settings.updateProvider.useMutation({
    onSuccess: () => utils.settings.listProviders.invalidate(),
  });
  const deleteProv = trpc.settings.deleteProvider.useMutation({
    onSuccess: () => { utils.settings.listProviders.invalidate(); toast.success("Provider deleted"); },
  });
  const setSetting = trpc.settings.setSetting.useMutation();
  const testProvider = trpc.llm.testProvider.useMutation();

  const [token, setToken] = useState("");
  const [provOpen, setProvOpen] = useState(false);
  const [provForm, setProvForm] = useState({
    name: "", provider: "openai" as string, apiKey: "", apiUrl: "", model: "gpt-4o-mini",
    temperature: "0.7", maxTokens: 2000,
  });
  const [testingId, setTestingId] = useState<number | null>(null);

  const handleSaveToken = () => {
    if (!token.trim()) return;
    setSetting.mutate({ key: "telegram_bot_token", value: token, description: "Telegram Bot Token" });
    toast.success("Token saved! Restart required for bot.");
    setToken("");
  };

  const handleAddProvider = () => {
    if (!provForm.name.trim() || !provForm.model.trim()) return;
    createProv.mutate({
      name: provForm.name,
      provider: provForm.provider as "openai" | "anthropic" | "yandex" | "custom",
      apiKey: provForm.apiKey || undefined,
      apiUrl: provForm.apiUrl || undefined,
      model: provForm.model,
      isActive: true,
      temperature: provForm.temperature,
      maxTokens: provForm.maxTokens,
    });
    setProvForm({ name: "", provider: "openai", apiKey: "", apiUrl: "", model: "gpt-4o-mini", temperature: "0.7", maxTokens: 2000 });
    setProvOpen(false);
  };

  const handleTest = async (id: number) => {
    setTestingId(id);
    const result = await testProvider.mutateAsync({ id });
    if (result.success) {
      toast.success(`${result.provider}: ${result.response?.slice(0, 100)} (${result.latency}ms)`);
    } else {
      toast.error(`${result.provider}: ${result.error}`);
    }
    setTestingId(null);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Configure bot, LLM providers, and integrations</p>
      </div>

      {/* Telegram Bot */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bot className="h-5 w-5" />
            Telegram Bot
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Bot Token</Label>
            <div className="flex gap-2 mt-1">
              <Input
                type="password"
                placeholder={botToken?.value ? "•••••••• (configured)" : "Enter bot token from @BotFather"}
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
              <Button onClick={handleSaveToken} disabled={!token.trim()}>
                <Save className="h-4 w-4 mr-1" />
                Save
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Get token from{" "}
              <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="text-primary underline">
                @BotFather
              </a>
              . Restart server after saving.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* LLM Providers */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Brain className="h-5 w-5" />
            LLM Providers
          </CardTitle>
          <Dialog open={provOpen} onOpenChange={setProvOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-1" />
                Add
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add LLM Provider</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 pt-2">
                <Input placeholder="Name (e.g. OpenAI GPT-4)" value={provForm.name} onChange={(e) => setProvForm({ ...provForm, name: e.target.value })} />
                <Select value={provForm.provider} onValueChange={(v) => setProvForm({ ...provForm, provider: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="openai">OpenAI</SelectItem>
                    <SelectItem value="anthropic">Anthropic</SelectItem>
                    <SelectItem value="yandex">Yandex GPT</SelectItem>
                    <SelectItem value="custom">Custom (OpenAI-compatible)</SelectItem>
                  </SelectContent>
                </Select>
                <Input placeholder="API Key" value={provForm.apiKey} onChange={(e) => setProvForm({ ...provForm, apiKey: e.target.value })} />
                <Input placeholder="API URL (optional)" value={provForm.apiUrl} onChange={(e) => setProvForm({ ...provForm, apiUrl: e.target.value })} />
                <Input placeholder="Model (e.g. gpt-4o-mini)" value={provForm.model} onChange={(e) => setProvForm({ ...provForm, model: e.target.value })} />
                <Button onClick={handleAddProvider} className="w-full">Add Provider</Button>
              </div>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent className="space-y-3">
          {providers?.length === 0 && (
            <p className="text-sm text-muted-foreground">No providers configured. Add one to enable AI features.</p>
          )}
          {providers?.map((p) => (
            <div key={p.id} className="flex items-center justify-between p-3 border rounded-lg">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-sm">{p.name}</p>
                  {p.isDefault && <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">DEFAULT</span>}
                </div>
                <p className="text-xs text-muted-foreground">{p.provider} / {p.model}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Switch
                  checked={p.isActive ?? false}
                  onCheckedChange={(checked) => updateProv.mutate({ id: p.id, isActive: checked })}
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs"
                  disabled={testingId === p.id}
                  onClick={() => handleTest(p.id)}
                >
                  <TestTube className="h-3 w-3 mr-1" />
                  {testingId === p.id ? "..." : "Test"}
                </Button>
                {!p.isDefault && (
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateProv.mutate({ id: p.id, isDefault: true })}>
                    <Key className="h-3.5 w-3.5" />
                  </Button>
                )}
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => deleteProv.mutate({ id: p.id })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
