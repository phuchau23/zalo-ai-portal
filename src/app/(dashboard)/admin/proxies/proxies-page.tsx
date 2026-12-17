"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import {
  ArrowRightLeft,
  CircleAlert,
  CircleCheck,
  CircleX,
  Eye,
  EyeOff,
  Hourglass,
  Link2,
  LoaderCircle,
  Network,
  Plus,
  ServerCog,
  Smartphone,
  TriangleAlert,
  Unlink,
} from "lucide-react";
import { Field, describedBy } from "@/components/common/field";
import { IconTile } from "@/components/common/icon-tile";
import { MetricTile } from "@/components/common/metric-tile";
import { PageHeader, SectionHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/states";
import { StatusPill } from "@/components/common/status-pill";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import {
  adminNickStatus,
  isCooling,
  proxyChoices,
  proxyCooldownDays,
  proxyStatusOf,
  proxyTestText,
  proxyUrlHint,
  type AdminNick,
  type AdminProxy,
  type ProxyTest,
} from "@/lib/admin-proxies";
import { formatDateTime, formatVnDayTime } from "@/lib/format";
import { useApiData, useNow } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { AddPanel } from "../../settings/settings-ui";

type TestState = { busy: boolean; result?: ProxyTest; problem?: ApiProblem };

/**
 * Kho proxy IP riêng cho nick Zalo cá nhân (chỉ super admin, docs/ZALO-PERSONAL-PLAN.md mục 8). Quyền thật do BE kiểm
 * (RequireSuperAdmin); người khác bị chặn ở admin/layout.tsx (SuperAdminGate).
 */
export function ProxiesPage() {
  const proxies = useApiData(() => call(() => api.GET("/admin/proxies")));
  const nicks = useApiData(() => call(() => api.GET("/admin/zalo-personal/nicks")));
  const now = useNow(60_000);
  const [adding, setAdding] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [tests, setTests] = useState<Record<string, TestState>>({});
  const [retiring, setRetiring] = useState<AdminProxy | null>(null);
  const [actionProblem, setActionProblem] = useState<ApiProblem | null>(null);

  const list = [...(proxies.data ?? [])].sort((a, b) => Number(a.status === "retired") - Number(b.status === "retired"));
  const usable = list.filter((p) => p.status === "active");
  const free = usable.filter((p) => !p.connectionId && !isCooling(p, now)).length;
  const assigned = list.filter((p) => p.connectionId).length;
  const failing = list.filter((p) => p.status === "failing").length;
  const cooling = usable.filter((p) => !p.connectionId && isCooling(p, now)).length;

  function begin() {
    setFlash(null);
    setActionProblem(null);
  }

  async function test(p: Pick<AdminProxy, "id">) {
    setTests((t) => ({ ...t, [p.id]: { busy: true } }));
    const result = await call(() => api.POST("/admin/proxies/{proxyId}/test", { params: { path: { proxyId: p.id } } }));
    setTests((t) => ({ ...t, [p.id]: result.ok ? { busy: false, result: result.data } : { busy: false, problem: result.problem } }));
    proxies.reload();
  }

  async function retire(p: AdminProxy) {
    begin();
    const result = await call(() => api.POST("/admin/proxies/{proxyId}/retire", { params: { path: { proxyId: p.id } } }));
    if (result.ok) setFlash(`Đã ngừng dùng proxy ${p.label}.`);
    else setActionProblem(result.problem);
    proxies.reload();
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={Network}
        title="Proxy Zalo cá nhân"
        description="Mỗi nick Zalo cá nhân đi qua một IP riêng cố định. Mật khẩu proxy chỉ gửi lên một lần, không bao giờ hiện lại. Doanh nghiệp không thấy trang này."
        actions={
          !adding && (
            <Button
              className="h-11 sm:h-9"
              onClick={() => {
                begin();
                setAdding(true);
              }}
            >
              <Plus aria-hidden />
              Thêm proxy
            </Button>
          )
        }
        help={
          <ul>
            <li>Mua proxy dân cư hoặc 4G tại Việt Nam, IP cố định. Thêm vào kho rồi bấm Kiểm tra để xem IP ra.</li>
            <li>Nick mới tự lấy một proxy trống lúc quét QR. Không còn proxy trống thì doanh nghiệp không kết nối được nick mới.</li>
            <li>Proxy lỗi 2 lần kiểm liên tiếp thì nick dừng (không bao giờ đi thẳng). Đổi proxy khác cho nick ở mục Nick Zalo cá nhân.</li>
            <li>Proxy đang gán cho nick thì không ngừng dùng được; đổi proxy cho nick đó trước.</li>
          </ul>
        }
      />

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricTile icon={Network} tone={free < 2 ? "warning" : "success"} highlight={free < 2} label="Proxy trống" value={free} hint="Sẵn sàng cho nick mới" />
        <MetricTile icon={Smartphone} label="Đang gán cho nick" value={assigned} />
        <MetricTile icon={TriangleAlert} tone={failing > 0 ? "destructive" : "muted"} highlight={failing > 0} label="Đang lỗi" value={failing} />
        <MetricTile icon={Hourglass} tone="muted" label="Đang nghỉ" value={cooling} hint={`Nghỉ ${proxyCooldownDays} ngày sau khi thôi dùng`} />
      </dl>

      {proxies.data && free < 2 && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden />
          <AlertDescription>
            Còn {free} proxy trống. Nick mới cần một proxy trống để kết nối (hết thì doanh nghiệp thấy &quot;Hết IP riêng, liên hệ Remi&quot;). Nên mua thêm.
          </AlertDescription>
        </Alert>
      )}

      {flash && (
        <Alert variant="success" role="status">
          <CircleCheck aria-hidden />
          <AlertDescription>{flash}</AlertDescription>
        </Alert>
      )}
      {actionProblem && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>{problemMessage(actionProblem)}</AlertDescription>
        </Alert>
      )}

      {adding && (
        <AddProxyForm
          onCancel={() => setAdding(false)}
          onAdded={(p) => {
            setAdding(false);
            setFlash(`Đã thêm proxy ${p.label}. Đang kiểm tra IP ra...`);
            proxies.reload();
            void test(p);
          }}
        />
      )}

      <section aria-labelledby="proxy-list" className="flex flex-col gap-3">
        <SectionHeader title={<span id="proxy-list">Kho proxy</span>} description="Địa chỉ chỉ hiện máy chủ và cổng; tài khoản và mật khẩu không bao giờ trả ra." />
        {proxies.problem && !proxies.data && <ErrorState problem={proxies.problem} onRetry={proxies.reload} />}
        {proxies.loading && !proxies.data && <LoadingRows rows={3} columns={4} label="Đang tải kho proxy" />}
        {proxies.data && list.length === 0 && (
          <EmptyState icon={Network} title="Chưa có proxy nào" description="Thêm proxy đầu tiên để doanh nghiệp kết nối được nick Zalo cá nhân.">
            {!adding && (
              <Button onClick={() => setAdding(true)}>
                <Plus aria-hidden />
                Thêm proxy
              </Button>
            )}
          </EmptyState>
        )}
        {list.length > 0 && (
          <ul className="flex flex-col gap-3" aria-label="Danh sách proxy">
            {list.map((p) => (
              <ProxyRow key={p.id} proxy={p} now={now} test={tests[p.id]} onTest={() => void test(p)} onRetire={() => setRetiring(p)} />
            ))}
          </ul>
        )}
      </section>

      <NicksSection nicks={nicks} proxies={list} now={now} onAssigned={(text) => {
        setFlash(text);
        proxies.reload();
        nicks.reload();
      }} />

      <AlertDialog open={retiring !== null} onOpenChange={(open) => !open && setRetiring(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ngừng dùng proxy {retiring?.label}?</AlertDialogTitle>
            <AlertDialogDescription>
              Proxy không được cấp cho nick nào nữa. Proxy vẫn nằm trong kho (mờ đi) để giữ lịch sử, không dùng lại được.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Không</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (retiring) void retire(retiring);
                setRetiring(null);
              }}
            >
              Ngừng dùng
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ProxyRow({ proxy: p, now, test, onTest, onRetire }: { proxy: AdminProxy; now: number; test?: TestState; onTest: () => void; onRetire: () => void }) {
  const status = proxyStatusOf(p, now);
  const retired = p.status === "retired";
  const cooling = isCooling(p, now);
  const inUse = Boolean(p.connectionId);

  return (
    <li className={cn("flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-card", retired && "opacity-70", p.status === "failing" && "border-destructive/30")}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <IconTile icon={ServerCog} tone={status.tone} size="md" />
          <div className="flex min-w-0 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold break-words">{p.label}</span>
              <StatusPill
                icon={status.tone === "success" ? CircleCheck : status.tone === "destructive" ? CircleX : status.tone === "warning" ? Hourglass : Unlink}
                tone={status.tone}
                label={status.label}
                size="sm"
              />
            </div>
            <span className="font-mono text-xs break-all text-muted-foreground">{p.endpoint}</span>
          </div>
        </div>
        {!retired && (
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={onTest} disabled={test?.busy}>
              {test?.busy ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Network aria-hidden />}
              {test?.busy ? "Đang kiểm tra..." : "Kiểm tra"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
              onClick={onRetire}
              disabled={inUse}
              title={inUse ? "Proxy đang gán cho một nick. Đổi proxy cho nick đó trước." : undefined}
            >
              <Unlink aria-hidden />
              Ngừng dùng
            </Button>
          </div>
        )}
      </div>

      {test && !test.busy && (test.result || test.problem) && (
        <p
          role="status"
          className={cn(
            "flex items-start gap-1.5 rounded-lg px-3 py-2 text-sm",
            test.result?.ok ? "bg-success/10 text-success" : "bg-destructive/5 text-destructive",
          )}
        >
          {test.result?.ok ? <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden /> : <CircleX className="mt-0.5 size-4 shrink-0" aria-hidden />}
          <span className="break-words">{test.result ? proxyTestText(test.result) : test.problem ? problemMessage(test.problem) : ""}</span>
        </p>
      )}

      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
        <Item label="Quốc gia">{p.country ?? "—"}</Item>
        <Item label="IP ra">
          <span className="font-mono tabular-nums">{p.exitIp ?? "—"}</span>
        </Item>
        <Item label="Kiểm lần cuối">{p.lastCheckedAt ? formatDateTime(p.lastCheckedAt) : "Chưa kiểm"}</Item>
        <Item label="Số lần lỗi liền">
          <span className={cn("tabular", p.failCount > 0 && "font-semibold text-destructive")}>{p.failCount}</span>
        </Item>
        <Item label="Đang dùng cho">
          {inUse ? (
            <span className="break-words">
              {p.nickName ?? "Nick"}
              {p.tenantName && <span className="text-muted-foreground"> · {p.tenantName}</span>}
            </span>
          ) : (
            <span className="text-muted-foreground">Chưa gán</span>
          )}
        </Item>
        <Item label="Nghỉ đến">{cooling && p.coolingUntil ? formatVnDayTime(p.coolingUntil) : "—"}</Item>
        {p.lastError && (
          <Item label="Lỗi gần nhất" className="col-span-2 sm:col-span-3 lg:col-span-6">
            <span className="break-words text-destructive">{p.lastError}</span>
          </Item>
        )}
      </dl>
    </li>
  );
}

function Item({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", className)}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function AddProxyForm({ onCancel, onAdded }: { onCancel: () => void; onAdded: (proxy: AdminProxy) => void }) {
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [country, setCountry] = useState("VN");
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const errors = problem?.fieldErrors ?? {};
  const otherError = problem && Object.keys(errors).length === 0 ? problemMessage(problem) : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setProblem(null);
    const result = await call(() => api.POST("/admin/proxies", { body: { label: label.trim(), url: url.trim(), country: country.trim() || null } }));
    setSaving(false);
    if (!result.ok) return setProblem(result.problem);
    setUrl(""); // không giữ mật khẩu proxy trong bộ nhớ trang lâu hơn cần thiết
    onAdded(result.data);
  }

  return (
    <AddPanel icon={Network} title="Thêm proxy" description="Proxy mới vào kho ở trạng thái hoạt động; Remi kiểm tra IP ra ngay sau khi lưu.">
      <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {otherError && (
          <Alert variant="destructive">
            <CircleAlert aria-hidden />
            <AlertDescription>{otherError}</AlertDescription>
          </Alert>
        )}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]">
          <Field id="proxy-label" label="Tên gợi nhớ" hint="Ví dụ: VN-4G-01 (nhà cung cấp + số thứ tự)." error={errors.label}>
            <Input
              id="proxy-label"
              value={label}
              maxLength={100}
              disabled={saving}
              onChange={(e) => setLabel(e.target.value)}
              aria-invalid={Boolean(errors.label)}
              aria-describedby={describedBy("proxy-label", errors.label, true)}
              className="h-11 bg-card sm:h-9"
            />
          </Field>
          <Field id="proxy-country" label="Quốc gia" error={errors.country}>
            <Input
              id="proxy-country"
              value={country}
              maxLength={50}
              disabled={saving}
              onChange={(e) => setCountry(e.target.value)}
              aria-invalid={Boolean(errors.country)}
              className="h-11 bg-card sm:h-9"
            />
          </Field>
        </div>
        <Field id="proxy-url" label="Địa chỉ proxy" hint={`Dạng ${proxyUrlHint} (hoặc https://...).`} error={errors.url}>
          <div className="relative">
            <Input
              id="proxy-url"
              type={show ? "text" : "password"}
              value={url}
              maxLength={500}
              disabled={saving}
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => setUrl(e.target.value)}
              aria-invalid={Boolean(errors.url)}
              aria-describedby={describedBy("proxy-url", errors.url, true)}
              className="h-11 bg-card pr-12 font-mono sm:h-9"
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Ẩn địa chỉ proxy" : "Hiện địa chỉ proxy"}
              aria-pressed={show}
              className="absolute top-1/2 right-1 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:size-11"
            >
              {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
        </Field>
        <div className="flex gap-2">
          <Button type="submit" className="h-11 sm:h-9" disabled={saving || !label.trim() || !url.trim()}>
            {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
            {saving ? "Đang lưu..." : "Lưu proxy"}
          </Button>
          <Button type="button" variant="ghost" className="h-11 sm:h-9" disabled={saving} onClick={onCancel}>
            Hủy
          </Button>
        </div>
      </form>
    </AddPanel>
  );
}

type NickData = { data?: AdminNick[]; problem?: ApiProblem; loading: boolean; reload: () => void };

function NicksSection({ nicks, proxies, now, onAssigned }: { nicks: NickData; proxies: AdminProxy[]; now: number; onAssigned: (text: string) => void }) {
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<{ nick: AdminNick; proxy: AdminProxy } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);

  async function assign(nick: AdminNick, proxy: AdminProxy) {
    setBusy(true);
    setProblem(null);
    const result = await call(() =>
      api.PUT("/admin/zalo-personal/{connectionId}/proxy", { params: { path: { connectionId: nick.connectionId } }, body: { proxyId: proxy.id } }),
    );
    setBusy(false);
    if (!result.ok) return setProblem(result.problem);
    setChoice((c) => ({ ...c, [nick.connectionId]: "" }));
    onAssigned(`Đã gán proxy ${proxy.label} cho nick ${nick.nickName ?? ""} (${nick.tenantName}). Nick đang đăng nhập lại qua IP mới.`);
  }

  return (
    <section aria-labelledby="nick-list" className="flex flex-col gap-3">
      <SectionHeader
        title={<span id="nick-list">Nick Zalo cá nhân</span>}
        description={`Chọn proxy để gán hoặc đổi cho từng nick. Đổi proxy: nick dừng rồi đăng nhập lại qua IP mới; nếu Zalo đòi xác minh, chủ doanh nghiệp phải quét lại mã QR. Proxy cũ nghỉ ${proxyCooldownDays} ngày rồi mới được cấp cho nick khác.`}
      />
      {problem && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertDescription>{problemMessage(problem)}</AlertDescription>
        </Alert>
      )}
      {nicks.problem && !nicks.data && <ErrorState problem={nicks.problem} onRetry={nicks.reload} />}
      {nicks.loading && !nicks.data && <LoadingRows rows={2} columns={3} label="Đang tải nick" />}
      {nicks.data && nicks.data.length === 0 && (
        <EmptyState icon={Smartphone} title="Chưa có nick Zalo cá nhân nào" description="Khi doanh nghiệp kết nối nick, nick hiện ở đây kèm proxy đang dùng." />
      )}
      {nicks.data && nicks.data.length > 0 && (
        <ul className="flex flex-col gap-3" aria-label="Nick Zalo cá nhân">
          {nicks.data.map((n) => {
            const status = adminNickStatus(n);
            const current = proxies.find((p) => p.id === n.proxyId);
            const choices = proxyChoices(proxies, n, now);
            const picked = choice[n.connectionId] ?? "";
            const pickedProxy = proxies.find((p) => p.id === picked);
            const selectId = `nick-proxy-${n.connectionId}`;
            return (
              <li key={n.connectionId} className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <IconTile icon={Smartphone} size="md" />
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold break-words">{n.nickName ?? "Nick chưa có tên"}</span>
                      <StatusPill icon={status.tone === "success" ? CircleCheck : CircleAlert} tone={status.tone} label={status.label} size="sm" />
                    </div>
                    <span className="text-sm text-muted-foreground">{n.tenantName}</span>
                    <span className="flex items-center gap-1.5 text-sm">
                      <Link2 className="size-3.5 text-muted-foreground" aria-hidden />
                      {current ? (
                        <>
                          {current.label}
                          {current.exitIp && <span className="font-mono text-xs text-muted-foreground tabular-nums">({current.exitIp})</span>}
                        </>
                      ) : (
                        <span className="text-warning">Chưa có IP riêng</span>
                      )}
                    </span>
                  </div>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end lg:shrink-0">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={selectId} className="text-xs font-medium text-muted-foreground">
                      {current ? "Đổi sang proxy" : "Gán proxy"}
                    </label>
                    <Select value={picked} onValueChange={(v) => setChoice((c) => ({ ...c, [n.connectionId]: v }))} disabled={busy}>
                      <SelectTrigger id={selectId} className="h-11 w-full rounded-xl sm:h-9 sm:w-64">
                        <SelectValue placeholder="Chọn proxy" />
                      </SelectTrigger>
                      <SelectContent>
                        {choices.length === 0 && (
                          <SelectItem value="__none__" disabled>
                            Chưa có proxy nào trong kho
                          </SelectItem>
                        )}
                        {choices.map(({ proxy, disabledReason }) => (
                          <SelectItem key={proxy.id} value={proxy.id} disabled={disabledReason !== null}>
                            {proxy.label}
                            {proxy.exitIp ? ` · ${proxy.exitIp}` : ""}
                            {disabledReason ? ` (${disabledReason})` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button className="h-11 sm:h-9" disabled={busy || !pickedProxy} onClick={() => pickedProxy && setConfirm({ nick: n, proxy: pickedProxy })}>
                    <ArrowRightLeft aria-hidden />
                    {current ? "Đổi proxy" : "Gán"}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm && proxies.some((p) => p.id === confirm.nick.proxyId) ? "Đổi proxy" : "Gán proxy"} cho nick {confirm?.nick.nickName ?? ""}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Nick dừng rồi đăng nhập lại qua {confirm?.proxy.label}. Nếu Zalo đòi xác minh, chủ doanh nghiệp {confirm?.nick.tenantName} phải quét lại mã
              QR. Proxy cũ (nếu có) nghỉ {proxyCooldownDays} ngày rồi mới được cấp cho nick khác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Không</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirm) void assign(confirm.nick, confirm.proxy);
                setConfirm(null);
              }}
            >
              Đồng ý
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
