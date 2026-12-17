"use client";

import { useState, type FormEvent } from "react";
import { ChartColumn, Crown, KeyRound, LoaderCircle, Mail, MapPin, Settings2, ShieldCheck, Trash2, UserPlus, Users, Wallet } from "lucide-react";
import { IconTile } from "@/components/common/icon-tile";
import { SectionHeader } from "@/components/common/page-header";
import { CopyButton } from "@/components/common/copy-button";
import { PersonAvatar } from "@/components/common/person-avatar";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/states";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AccessGate } from "@/components/session/access-gate";
import { useSession } from "@/components/session/session-provider";
import { call } from "@/lib/api/call";
import { api, type Branch, type Schemas } from "@/lib/api/client";
import { type ApiProblem } from "@/lib/api/problem";
import { branchName, groupPermissions, permissionLabels, permissionSummary, sensitivePermissions } from "@/lib/crm";
import { useApiData } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { ActionError, AddPanel, MotionItem, MotionList } from "./settings-ui";

type Member = Schemas["TeamMemberResponse"];

const ALL_BRANCHES = "__all__";

const roles = [
  { value: "staff", label: "Nhân viên", hint: "Trả lời khách ở Hộp thư, chăm sóc khách. Không xem chi phí, không xuất/xóa dữ liệu, không đổi cài đặt." },
  { value: "owner", label: "Chủ doanh nghiệp", hint: "Toàn quyền như bạn, kể cả quản lý nhân viên." },
] as const;

const roleLabel = (role: string) => (role === "owner" ? "Chủ doanh nghiệp" : "Nhân viên");

/** Mật khẩu tạm vừa cấp: hiện một lần để chủ DN gửi cho nhân viên qua kênh riêng. */
type Issued = { email: string; password: string; title: string };

/** Cài đặt → Tài khoản & phân quyền — chỉ chủ doanh nghiệp (BE cũng chỉ cho chủ gọi); nhân viên gõ thẳng đường dẫn → trang 403. */
export function TeamSection() {
  const { me } = useSession();
  return (
    <AccessGate allowed={me.currentTenant?.role === "owner"}>
      <TeamManager />
    </AccessGate>
  );
}

/** BE chặn: luôn còn ít nhất một chủ, không tự xóa mình, chỉ cấp lại mật khẩu cho tài khoản riêng của DN. */
function TeamManager() {
  const { data, problem, loading, reload } = useApiData(() => call(() => api.GET("/tenant/team")));
  const branches = useApiData(() => call(() => api.GET("/branches", { params: { query: { includeInactive: false } } })));
  const crm = useApiData(() => call(() => api.GET("/tenant/crm-settings")));
  const [issued, setIssued] = useState<Issued | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  const [editingPermissions, setEditingPermissions] = useState<Member | null>(null);
  const [actionProblem, setActionProblem] = useState<ApiProblem | null>(null);
  const [busy, setBusy] = useState(false);

  async function changeRole(member: Member, role: string) {
    setActionProblem(null);
    const result = await call(() => api.PATCH("/tenant/team/{userId}", { params: { path: { userId: member.userId } }, body: { role } }));
    if (!result.ok) setActionProblem(result.problem);
    reload();
  }

  async function resetPassword(member: Member) {
    setActionProblem(null);
    setBusy(true);
    const result = await call(() => api.POST("/tenant/team/{userId}/reset-password", { params: { path: { userId: member.userId } } }));
    setBusy(false);
    if (!result.ok) return setActionProblem(result.problem);
    setIssued({ email: member.email, password: result.data.temporaryPassword, title: `Mật khẩu mới của ${member.name}` });
  }

  async function remove() {
    if (!removing) return;
    setBusy(true);
    setActionProblem(null);
    const result = await call(() => api.DELETE("/tenant/team/{userId}", { params: { path: { userId: removing.userId } } }));
    setBusy(false);
    setRemoving(null);
    if (!result.ok) setActionProblem(result.problem);
    reload();
  }

  return (
    <div id="team" className="flex flex-col gap-5">
      <SectionHeader
        icon={Users}
        title="Tài khoản & phân quyền"
        description="Mỗi người một tài khoản đăng nhập riêng để biết ai đã trả lời khách, ai đã thu tiền. Chủ doanh nghiệp có toàn quyền; nhân viên chỉ làm được những việc bạn bật ở nút Quyền."
      />

      <AddMemberForm
        onAdded={(email, password) => {
          reload();
          if (password) setIssued({ email, password, title: "Đã thêm nhân viên" });
        }}
      />

      <ActionError problem={actionProblem} />

      {problem && !data ? (
        <ErrorState problem={problem} onRetry={reload} />
      ) : loading && !data ? (
        <LoadingRows rows={2} columns={3} label="Đang tải danh sách nhân viên" />
      ) : !data || data.length === 0 ? (
        <EmptyState icon={Users} title="Chưa có ai" />
      ) : (
        <MotionList label="Tài khoản của doanh nghiệp">
          {data.map((m) => (
            <MotionItem key={m.userId} className={cn("flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:p-4", m.isYou && "border-primary/25 bg-primary/[0.02]")}>
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <PersonAvatar
                  name={m.name}
                  size="md"
                  badge={
                    m.role === "owner" ? (
                      <span className="flex size-[18px] items-center justify-center rounded-full bg-warning text-white ring-2 ring-card">
                        <Crown className="size-2.5" />
                      </span>
                    ) : undefined
                  }
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 font-semibold">
                    {m.name}
                    {m.isYou && <Badge variant="secondary">Bạn</Badge>}
                  </span>
                  <span className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
                    <Mail className="size-3.5 shrink-0" aria-hidden />
                    <span className="break-all">{m.email}</span>
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <Badge variant={m.role === "owner" ? "warning" : m.permissions.length ? "info" : "outline"} className="gap-1">
                      {m.role === "owner" ? <Crown aria-hidden /> : <ShieldCheck aria-hidden />}
                      {permissionSummary(m.role, m.permissions)}
                    </Badge>
                    {m.role !== "owner" && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3" aria-hidden />
                        {branchName(branches.data, m.branchId)}
                      </span>
                    )}
                  </span>
                </div>
              </div>
              {m.isYou ? (
                <Badge variant="outline" className="self-start sm:self-center">
                  {roleLabel(m.role)}
                </Badge>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Select value={m.role} onValueChange={(v) => void changeRole(m, v)}>
                    <SelectTrigger aria-label={`Vai trò của ${m.name}`} className="h-11 w-44 sm:h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((r) => (
                        <SelectItem key={r.value} value={r.value}>
                          {r.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {m.role !== "owner" && (
                    <Button variant="outline" size="sm" className="h-11 sm:h-8" disabled={busy} onClick={() => setEditingPermissions(m)}>
                      <ShieldCheck aria-hidden />
                      Quyền
                    </Button>
                  )}
                  <Button variant="outline" size="sm" className="h-11 sm:h-8" disabled={busy} onClick={() => void resetPassword(m)}>
                    <KeyRound aria-hidden />
                    Cấp lại mật khẩu
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-11 text-destructive hover:bg-destructive/10 hover:text-destructive sm:h-8"
                    onClick={() => setRemoving(m)}
                  >
                    <Trash2 aria-hidden />
                    Xóa
                  </Button>
                </div>
              )}
            </MotionItem>
          ))}
        </MotionList>
      )}

      <AlertDialog open={issued !== null} onOpenChange={(open) => !open && setIssued(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{issued?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              Gửi email và mật khẩu tạm này cho nhân viên qua kênh riêng (Zalo cá nhân, gọi điện). Mật khẩu chỉ hiện MỘT lần. Nhân viên nên đổi
              mật khẩu ở trang Tài khoản sau khi đăng nhập.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {issued && <CredentialBox email={issued.email} password={issued.password} />}
          <AlertDialogFooter>
            <AlertDialogAction>Đã lưu, đóng lại</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {editingPermissions && (
        <PermissionsDialog
          member={editingPermissions}
          branches={branches.data ?? []}
          allPermissions={crm.data?.allPermissions ?? Object.keys(permissionLabels)}
          onClose={() => setEditingPermissions(null)}
          onSaved={() => {
            setEditingPermissions(null);
            reload();
          }}
        />
      )}

      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && !busy && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa {removing?.name} khỏi doanh nghiệp?</AlertDialogTitle>
            <AlertDialogDescription>
              Người này mất quyền truy cập ngay. Các hội thoại và ghi chú họ đã làm vẫn được giữ lại.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Không</AlertDialogCancel>
            <Button variant="destructive" disabled={busy} onClick={() => void remove()}>
              <Trash2 aria-hidden />
              Xóa
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Quyền thêm cho nhân viên (ngoài quyền mặc định: trả lời khách, chăm sóc) và chi nhánh họ làm việc. */
function PermissionsDialog({
  member,
  branches,
  allPermissions,
  onClose,
  onSaved,
}: {
  member: Member;
  branches: Branch[];
  allPermissions: string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [selected, setSelected] = useState<string[]>(member.permissions);
  const [branchId, setBranchId] = useState<string>(member.branchId ?? ALL_BRANCHES);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);

  function toggle(code: string, checked: boolean) {
    setSelected((list) => (checked ? [...list.filter((c) => c !== code), code] : list.filter((c) => c !== code)));
  }

  async function save() {
    setSaving(true);
    setProblem(null);
    const result = await call(() =>
      api.PUT("/tenant/team/{userId}/permissions", {
        params: { path: { userId: member.userId } },
        body: { permissions: selected, branchId: branchId === ALL_BRANCHES ? null : branchId },
      }),
    );
    setSaving(false);
    if (!result.ok) return setProblem(result.problem);
    onSaved();
  }

  const groups = groupPermissions(allPermissions);
  const allSelected = allPermissions.length > 0 && allPermissions.every((c) => selected.includes(c));
  const branchFieldId = `perm-branch-${member.userId}`;

  return (
    <Dialog open onOpenChange={(open) => !open && !saving && onClose()}>
      {/*
        Máy tính: hộp rộng, quyền chia 3 cột theo nhóm → thấy hết 12 quyền không phải cuộn (chủ dự án yêu cầu 2026-11-27).
        Điện thoại: sheet trượt từ dưới lên (như menu “Thêm”), phần quyền cuộn, nút Lưu luôn nằm dưới đáy.
      */}
      <DialogContent
        className={cn(
          "flex flex-col gap-0 overflow-hidden p-0 sm:max-h-[calc(100svh-2rem)] sm:max-w-4xl",
          "max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-h-[90dvh] max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-t-2xl max-sm:rounded-b-none",
          "max-sm:data-open:slide-in-from-bottom-8 max-sm:data-open:zoom-in-100 max-sm:data-closed:slide-out-to-bottom-8 max-sm:data-closed:zoom-out-100",
        )}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-border sm:hidden" aria-hidden />

        <div className="flex shrink-0 flex-col gap-4 border-b px-5 pt-4 pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:pt-5 sm:pr-12">
          <DialogHeader className="min-w-0 gap-1.5">
            <div className="flex items-center gap-3">
              <PersonAvatar name={member.name} size="md" />
              <DialogTitle className="text-lg font-semibold">Quyền của {member.name}</DialogTitle>
            </div>
            <DialogDescription className="text-pretty">
              Nhân viên luôn được trả lời khách ở Hộp thư và xem Cần chăm sóc. Tích thêm quyền nếu cần.
            </DialogDescription>
          </DialogHeader>

          <div className="flex w-full shrink-0 flex-col gap-1.5 sm:w-64">
            <Label htmlFor={branchFieldId} className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <MapPin className="size-3.5" aria-hidden />
              Chi nhánh làm việc
            </Label>
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger id={branchFieldId} aria-describedby={`${branchFieldId}-hint`} className="h-11 w-full sm:h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_BRANCHES}>Mọi chi nhánh</SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p id={`${branchFieldId}-hint`} className="text-xs text-muted-foreground">
              Lịch, khách, hóa đơn mặc định lọc theo chi nhánh này.
            </p>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-sm font-medium">
              Quyền thêm{" "}
              <span className="font-normal text-muted-foreground">
                · đã chọn <span className="tabular-nums">{selected.length}</span>/<span className="tabular-nums">{allPermissions.length}</span>
              </span>
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 sm:h-8"
              onClick={() => setSelected(allSelected ? [] : [...allPermissions])}
            >
              {allSelected ? "Bỏ chọn hết" : "Chọn tất cả"}
            </Button>
          </div>

          <div className="grid gap-x-4 gap-y-5 sm:grid-cols-3">
            {groups.map((group) => {
              const Icon = groupIcons[group.id] ?? ShieldCheck;
              const picked = group.codes.filter((c) => selected.includes(c)).length;
              return (
                <fieldset key={group.id} className="flex min-w-0 flex-col gap-2">
                  <legend className="mb-2 flex w-full items-center gap-1.5 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    <Icon className="size-3.5" aria-hidden />
                    {group.label}
                    <span className="ml-auto font-medium tracking-normal tabular-nums normal-case">
                      {picked}/{group.codes.length}
                    </span>
                  </legend>
                  {group.codes.map((code) => {
                    const id = `perm-${member.userId}-${code}`;
                    const meta = permissionLabels[code];
                    return (
                      <Label
                        key={code}
                        htmlFor={id}
                        className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border border-border/70 bg-card px-3 py-2.5 transition-colors hover:bg-muted/60 has-data-checked:border-primary/40 has-data-checked:bg-primary/5"
                      >
                        <Checkbox id={id} className="mt-0.5" checked={selected.includes(code)} onCheckedChange={(v) => toggle(code, v === true)} />
                        <span className="flex min-w-0 flex-col gap-0.5 font-normal">
                          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm leading-snug">
                            {meta?.label ?? code}
                            {sensitivePermissions.has(code) && (
                              <span className="rounded-full bg-warning/15 px-1.5 py-px text-[10px] font-semibold text-warning">Nhạy cảm</span>
                            )}
                          </span>
                          {meta?.hint && <span className="text-xs leading-snug text-pretty text-muted-foreground">{meta.hint}</span>}
                        </span>
                      </Label>
                    );
                  })}
                </fieldset>
              );
            })}
          </div>

          <ActionError problem={problem} />
        </div>

        <DialogFooter className="m-0 shrink-0 rounded-b-xl px-5 py-3 max-sm:grid max-sm:grid-cols-2 max-sm:rounded-none max-sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <Button variant="outline" className="h-11 sm:h-9" disabled={saving} onClick={onClose}>
            Hủy
          </Button>
          <Button className="h-11 sm:h-9" disabled={saving} onClick={() => void save()}>
            {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
            {saving ? "Đang lưu..." : "Lưu quyền"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Biểu tượng từng nhóm quyền trong hộp phân quyền. */
const groupIcons: Record<string, typeof ShieldCheck> = { view: ChartColumn, manage: Settings2, money: Wallet };

function AddMemberForm({ onAdded }: { onAdded: (email: string, temporaryPassword: string | null) => void }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<string>("staff");
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const errors = problem?.fieldErrors ?? {};

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setProblem(null);
    setNotice(null);
    const result = await call(() => api.POST("/tenant/team", { body: { email: email.trim(), name: name.trim(), role } }));
    setSaving(false);
    if (!result.ok) return setProblem(result.problem);
    if (!result.data.temporaryPassword) setNotice(`${result.data.member.email} đã có tài khoản nên dùng mật khẩu hiện có để đăng nhập.`);
    onAdded(result.data.member.email, result.data.temporaryPassword);
    setEmail("");
    setName("");
  }

  return (
    <AddPanel icon={UserPlus} title="Thêm người vào doanh nghiệp" description="Hệ thống cấp mật khẩu tạm, hiện một lần để bạn gửi cho người đó.">
    <form noValidate onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_12rem_auto] lg:items-end">
        <div className="flex flex-col gap-2">
          <Label htmlFor="member-email">Email đăng nhập</Label>
          <Input
            id="member-email"
            type="email"
            autoComplete="off"
            required
            maxLength={320}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={Boolean(errors.email)}
            className="h-11 bg-card sm:h-9"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="member-name">Tên</Label>
          <Input
            id="member-name"
            required
            maxLength={200}
            value={name}
            onChange={(e) => setName(e.target.value)}
            aria-invalid={Boolean(errors.name)}
            className="h-11 bg-card sm:h-9"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="member-role">Vai trò</Label>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger id="member-role" className="h-11 w-full bg-card sm:h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {roles.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={saving || !email.trim() || !name.trim()} className="h-11 sm:h-9">
          {saving ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <UserPlus aria-hidden />}
          {saving ? "Đang thêm..." : "Thêm"}
        </Button>
      </div>
      <p className="flex items-start gap-1.5 text-xs text-pretty text-muted-foreground">
        {role === "owner" ? <Crown className="mt-px size-3.5 shrink-0 text-warning" aria-hidden /> : <ShieldCheck className="mt-px size-3.5 shrink-0 text-primary" aria-hidden />}
        {roles.find((r) => r.value === role)?.hint}
      </p>
      {problem && Object.values(problem.fieldErrors)[0] ? (
        <p role="alert" className="flex items-center gap-1.5 rounded-xl bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {Object.values(problem.fieldErrors)[0]}
        </p>
      ) : (
        <ActionError problem={problem} />
      )}
      {notice && (
        <p role="status" className="text-sm text-success">
          {notice}
        </p>
      )}
    </form>
    </AddPanel>
  );
}

/** Email + mật khẩu tạm vừa cấp, có nút chép. */
export function CredentialBox({ email, password }: { email: string; password: string | null }) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-muted/40 p-4">
      <div className="flex items-center gap-3">
        <IconTile icon={Mail} size="sm" />
        <div className="flex min-w-0 flex-col">
          <span className="text-xs text-muted-foreground">Email đăng nhập</span>
          <span className="text-sm font-medium break-all">{email}</span>
        </div>
      </div>
      {password && (
        <div className="flex flex-wrap items-center gap-3">
          <IconTile icon={KeyRound} tone="warning" size="sm" />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-xs text-muted-foreground">Mật khẩu tạm (chỉ hiện một lần)</span>
            <code className="font-mono text-base font-semibold tracking-wider select-all">{password}</code>
          </div>
          <CopyButton text={password} />
        </div>
      )}
    </div>
  );
}
