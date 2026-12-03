import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Clock3, Globe2, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { normalizeDomain } from "../domains.js";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

const intervals = [
  ["0", "关闭自动清理"], ["15", "每 15 分钟"], ["30", "每 30 分钟"],
  ["60", "每 1 小时"], ["360", "每 6 小时"], ["1440", "每 24 小时"]
];

export default function Popup() {
  const [stats, setStats] = useState(null);
  const [domain, setDomain] = useState("");
  const [includeSubdomains, setIncludeSubdomains] = useState(true);
  const [interval, setInterval] = useState("0");
  const [nextRun, setNextRun] = useState(null);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState(null);
  const rules = stats?.ruleStats ?? [];

  useEffect(() => {
    const reportError = error => setNotice({ error: true, text: error.message });
    Promise.all([request("getRuleStats"), request("getSchedule")])
      .then(([savedStats, schedule]) => {
        setStats(savedStats);
        setInterval(String(schedule.periodInMinutes));
        setNextRun(schedule.nextRun);
      })
      .catch(reportError)
      .finally(() => setBusy(false));

    const onChanged = (changes, area) => {
      if (area === "local" && changes.lastCleanup) {
        request("getRuleStats").then(setStats).catch(reportError);
        request("getSchedule").then(schedule => setNextRun(schedule.nextRun)).catch(reportError);
      }
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);

  async function runAction(action) {
    setBusy(true);
    setNotice(null);
    try {
      await action();
    } catch (error) {
      setNotice({ error: true, text: error.message });
    } finally {
      setBusy(false);
    }
  }

  async function saveRules(nextRules) {
    await chrome.storage.local.set({
      rules: nextRules.map(({ domain, includeSubdomains }) => ({ domain, includeSubdomains }))
    });
    setStats(await request("getRuleStats"));
  }

  function addDomain(event) {
    event.preventDefault();
    runAction(async () => {
      const normalized = normalizeDomain(domain);
      if (rules.some(rule => rule.domain === normalized)) throw new Error("这个域名已在清理名单中。");
      await saveRules([...rules, { domain: normalized, includeSubdomains }]);
      setDomain("");
      setNotice({ text: `已添加 ${normalized}` });
    });
  }

  function updateRule(domain, includeSubdomains) {
    runAction(async () => {
      await saveRules(rules.map(rule => ({
        ...rule,
        includeSubdomains: rule.domain === domain ? includeSubdomains : rule.includeSubdomains
      })));
      setNotice({ text: "域名规则已保存。" });
    });
  }

  function removeRule(domain) {
    runAction(async () => {
      await saveRules(rules.filter(rule => rule.domain !== domain));
      setNotice({ text: `已移除 ${domain}` });
    });
  }

  function cleanHistory() {
    runAction(async () => {
      setNotice({ text: "正在清理，关闭窗口后仍会继续…" });
      const { lastCleanup } = await request("clean");
      setNotice({ text: `清理完成，已删除 ${lastCleanup.count} 个网址的全部历史记录。` });
    });
  }

  function saveSchedule(event) {
    event.preventDefault();
    runAction(async () => {
      const schedule = await request("setSchedule", { periodInMinutes: Number(interval) });
      setNextRun(schedule.nextRun);
      setNotice({ text: schedule.periodInMinutes ? "定时清理已开启。" : "定时清理已关闭。" });
    });
  }

  return (
    <div className="flex h-[600px] w-[420px] flex-col bg-background">
      <header className="flex shrink-0 items-center gap-3 px-5 py-4">
        <img src="icons/icon-48.png" className="size-10 rounded-xl" alt="" />
        <div className="flex-1">
          <p className="text-[10px] font-semibold tracking-[0.18em] text-muted-foreground">DOMAIN CLEANER</p>
          <h1 className="mt-0.5 text-lg font-semibold tracking-tight">让历史，少一点</h1>
        </div>
        <Badge variant="secondary" className="gap-1 text-[10px]"><ShieldCheck className="size-3" />本地运行</Badge>
      </header>
      <Separator />
      <ScrollArea className="min-h-0 flex-1">
        <main className="space-y-4 px-5 py-4" aria-busy={busy}>
          <section aria-labelledby="add-title">
            <h2 id="add-title" className="text-sm font-medium">只清理你指定的网站</h2>
            <p className="mt-1 text-xs text-muted-foreground">保存域名，随时清理，也可交给定时任务。</p>
            <form onSubmit={addDomain} className="mt-3 space-y-3">
              <Label htmlFor="domain-input" className="sr-only">添加域名</Label>
              <div className="flex gap-2">
                <Input id="domain-input" value={domain} onChange={event => setDomain(event.target.value)}
                  placeholder="example.com 或完整网址" autoComplete="off" spellCheck={false} required
                  maxLength={2048} disabled={busy} className="min-w-0 flex-1" />
                <Button type="submit" disabled={busy}><Plus />添加</Button>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="include-subdomains" checked={includeSubdomains} onCheckedChange={setIncludeSubdomains} disabled={busy} />
                <Label htmlFor="include-subdomains" className="text-xs font-normal">包含子域名</Label>
                <span className="ml-auto text-[11px] text-muted-foreground">如 www.example.com</span>
              </div>
            </form>
          </section>

          <Card size="sm" aria-labelledby="rules-title">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle id="rules-title" className="text-sm">清理名单</CardTitle>
              <Badge variant="secondary" className="tabular-nums">{rules.length} 个域名</Badge>
            </CardHeader>
            <CardContent>
              {stats === null ? (
                <div className="space-y-2" role="status" aria-label="正在统计待清理记录">
                  <Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" />
                </div>
              ) : rules.length ? (
                <ul className="divide-y" aria-label="域名清理名单">
                  {rules.map(rule => <RuleRow key={rule.domain} rule={rule} busy={busy} onUpdate={updateRule} onRemove={removeRule} />)}
                </ul>
              ) : (
                <Empty className="border px-3 py-4">
                  <EmptyHeader>
                    <EmptyMedia variant="icon"><Globe2 /></EmptyMedia>
                    <EmptyTitle className="text-xs">还没有添加网站</EmptyTitle>
                    <EmptyDescription className="text-xs">从一个你想清理的域名开始。</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              )}
            </CardContent>
          </Card>

          <Card size="sm" aria-labelledby="schedule-title">
            <CardHeader className="flex flex-row items-center gap-2">
              <Clock3 className="size-4 text-muted-foreground" />
              <CardTitle id="schedule-title" className="text-sm">定时清理</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <form onSubmit={saveSchedule} className="flex gap-2">
                <Label htmlFor="cleanup-interval" className="sr-only">清理频率</Label>
                <Select value={interval} onValueChange={setInterval} disabled={busy}>
                  <SelectTrigger id="cleanup-interval" className="w-full flex-1" aria-describedby="schedule-note"><SelectValue /></SelectTrigger>
                  <SelectContent position="popper">{intervals.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
                <Button type="submit" variant="outline" disabled={busy}>保存</Button>
              </form>
              <p className="text-[11px] text-muted-foreground">{nextRun ? `下次预计：${formatTime(nextRun)}` : "自动清理已关闭"}</p>
              <p id="schedule-note" className="text-[11px] leading-relaxed text-muted-foreground">按当前名单自动删除历史。浏览器关闭时不执行，休眠可能使任务延迟。</p>
            </CardContent>
          </Card>
        </main>
      </ScrollArea>
      <Separator />
      <footer className="shrink-0 space-y-2 px-5 py-3">
        {notice && <Alert variant={notice.error ? "destructive" : "default"} className="flex items-start gap-2 py-2" role={notice.error ? "alert" : "status"}>
          {notice.error ? <AlertCircle className="size-4 shrink-0" /> : <CheckCircle2 className="size-4 shrink-0 text-primary" />}
          <AlertDescription className="text-xs">{notice.text}</AlertDescription>
        </Alert>}
        <Button className="h-9 w-full" disabled={busy || !rules.length} onClick={cleanHistory}>
          {busy ? <Spinner aria-label="正在处理" /> : <Trash2 />}
          一键清理{stats && rules.length > 0 ? ` · ${stats.total} 个网址` : ""}
        </Button>
        <p className="text-center text-[10px] leading-relaxed text-muted-foreground">删除全部时间的匹配历史，无法撤销。<br />不会清除 Cookie、缓存、密码或书签。</p>
      </footer>
    </div>
  );
}

function RuleRow({ rule, busy, onUpdate, onRemove }) {
  const checkboxId = `subdomains-${rule.domain}`;
  return (
    <li className="flex gap-2.5 py-3 first:pt-0 last:pb-0">
      <Avatar className="mt-0.5 size-8 rounded-lg"><AvatarFallback className="rounded-lg bg-primary/10 text-xs font-semibold text-primary">{rule.domain[0].toUpperCase()}</AvatarFallback></Avatar>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-xs font-medium" title={rule.domain}>{rule.domain}</span>
          <Badge variant={rule.count ? "secondary" : "outline"} className="shrink-0 text-[10px] tabular-nums">待清理 {rule.count} 个</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id={checkboxId} checked={rule.includeSubdomains} disabled={busy} onCheckedChange={checked => onUpdate(rule.domain, checked)} />
          <Label htmlFor={checkboxId} className="text-[11px] font-normal text-muted-foreground">包含子域名</Label>
        </div>
        <p className="text-[10px] text-muted-foreground" title={rule.lastCleanupAt ? new Date(rule.lastCleanupAt).toLocaleString("zh-CN") : undefined}>
          上次清理：{rule.lastCleanupAt ? formatTime(rule.lastCleanupAt) : "暂无记录"}
        </p>
      </div>
      <Button type="button" variant="ghost" size="icon-xs" disabled={busy} aria-label={`移除 ${rule.domain}`} onClick={() => onRemove(rule.domain)} className="text-muted-foreground hover:text-destructive"><Trash2 className="size-3.5" /></Button>
    </li>
  );
}

async function request(action, data = {}) {
  const result = await chrome.runtime.sendMessage({ action, ...data });
  if (!result.ok) throw new Error(result.error);
  return result;
}

function formatTime(at) {
  return new Date(at).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
