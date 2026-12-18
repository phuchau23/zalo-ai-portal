"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BookAlert,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  CopyPlus,
  Equal,
  FileUp,
  GitCompareArrows,
  GitMerge,
  Lock,
  Minus,
  PencilLine,
  Plus,
  Trash2,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { HashLink } from "@/components/common/hash-link";
import { IconTile, type Tone } from "@/components/common/icon-tile";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, LoadingRows } from "@/components/common/states";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useSession } from "@/components/session/session-provider";
import { call } from "@/lib/api/call";
import { api, type KnowledgeDiffItem, type KnowledgeImport, type Schemas } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { formatDateTime, formatFieldValue } from "@/lib/format";
import { knowledgeHref } from "@/lib/medical-review";
import { diffWords, isShortValue, type DiffSegment } from "@/lib/text-diff";
import { useApiData } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { importStatus } from "../../history-tab";
import {
  countLostReview,
  decide,
  initialDecisions,
  lockedMissingKeys,
  plannedCounts,
  setAll,
  showsLostReview,
  toSelections,
  type Decision,
  type Decisions,
} from "./selection";

/**
 * Trang duyệt nhập dữ liệu — kiểu "review pull request" (docs/KNOWLEDGE-FORMAT.md ở repo BE). Làm lại 2026-11-28 theo yêu cầu chủ dự án:
 * - Máy tính: cột trái là các nhóm thay đổi, cột phải dính cố định "Tóm tắt" (thanh tỷ lệ kiểu diffstat) + "Sẽ áp dụng" + nút Áp dụng.
 *   Điện thoại: tóm tắt lên đầu, nút Áp dụng ở thanh dưới.
 * - Mỗi trường đổi hiện "Hiện tại → Sau khi áp dụng"; chữ dài tô đúng TỪ bị bớt / được thêm (word diff), giá ngắn hiện gọn một dòng.
 * - Mục có thể trùng = giải quyết xung đột: đặt hai mục cạnh nhau kèm % giống, rồi chọn Gộp / Giữ cả hai / Bỏ qua.
 * - Mục không còn trong file: công tắc rõ chữ "Giữ lại | Xóa" (mặc định giữ) thay cho ô tích dễ hiểu nhầm.
 */
type Kind = {
  type: string;
  label: string;
  title: string;
  hint: string;
  icon: LucideIcon;
  tile: Tone;
  dot: string;
  text: string;
  badge: "warning" | "info" | "success" | "destructive";
};

const kinds: Kind[] = [
  {
    type: "possibleDuplicate",
    label: "Có thể trùng",
    title: "Có thể trùng — bạn quyết định",
    hint: "Mã khác nhưng tên gần giống một mục đang có — thường là cùng một dịch vụ được đặt mã mới.",
    icon: GitCompareArrows,
    tile: "warning",
    dot: "bg-warning",
    text: "text-warning",
    badge: "warning",
  },
  {
    type: "changed",
    label: "Thay đổi",
    title: "Thay đổi",
    hint: "Cùng mã, nội dung khác. Xem kỹ giá trước khi áp dụng.",
    icon: PencilLine,
    tile: "primary",
    dot: "bg-info",
    text: "text-info",
    badge: "info",
  },
  {
    type: "added",
    label: "Thêm mới",
    title: "Thêm mới",
    hint: "Mã chưa có trong dữ liệu hiện tại.",
    icon: Plus,
    tile: "success",
    dot: "bg-success",
    text: "text-success",
    badge: "success",
  },
  {
    type: "missing",
    label: "Không còn trong file",
    title: "Không còn trong file mới",
    hint: "Đang có nhưng file mới không có. Mặc định GIỮ LẠI — chỉ chọn Xóa khi chắc chắn bỏ hẳn.",
    icon: Minus,
    tile: "destructive",
    dot: "bg-destructive",
    text: "text-destructive",
    badge: "destructive",
  },
];

export function ImportReview({ importId }: { importId: string }) {
  const { me } = useSession();
  const canEdit = me.currentTenant?.role === "owner";
  const { data, problem, reload } = useApiData(() =>
    call(() => api.GET("/knowledge/imports/{importId}", { params: { path: { importId } } })),
  );
  // Kết quả áp dụng giữ ở đây: sau khi áp dụng, trạng thái đổi → <Review> dựng lại (key) nên state bên trong bị mất.
  const [result, setResult] = useState<Schemas["KnowledgeApplyResponse"] | null>(null);

  if (problem && !data) return <ErrorState problem={problem} onRetry={reload} />;

  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        <div className="skeleton h-20 rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <LoadingRows rows={6} columns={3} label="Đang tải bản so sánh" />
          <div className="skeleton hidden h-80 rounded-2xl lg:block" />
        </div>
      </div>
    );
  }

  // key theo id + trạng thái: sau khi áp dụng/hủy, phần chọn được dựng lại từ dữ liệu mới.
  return (
    <Review
      key={`${data.id}-${data.status}`}
      data={data}
      isOwner={canEdit}
      canEdit={canEdit && data.status === "preview"}
      result={result}
      onApplied={setResult}
      onChanged={reload}
    />
  );
}

function Review({
  data,
  isOwner,
  canEdit,
  result,
  onApplied,
  onChanged,
}: {
  data: KnowledgeImport;
  isOwner: boolean;
  canEdit: boolean;
  result: Schemas["KnowledgeApplyResponse"] | null;
  onApplied: (result: Schemas["KnowledgeApplyResponse"]) => void;
  onChanged: () => void;
}) {
  const items = data.items;
  const [decisions, setDecisions] = useState<Decisions>(() =>
    data.status === "preview"
      ? initialDecisions(items)
      : Object.fromEntries(items.map((i) => [i.key, data.selectedKeys.includes(i.key) ? "apply" : "skip"])),
  );
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const [confirm, setConfirm] = useState<"apply" | "discard" | null>(null);
  const [busy, setBusy] = useState(false);

  const locked = lockedMissingKeys(items, decisions);
  const counts = plannedCounts(items, decisions);
  const selections = toSelections(items, decisions);
  const lostReview = countLostReview(items, decisions);
  const status = importStatus[data.status] ?? { label: data.status, variant: "secondary" as const };

  async function apply() {
    setBusy(true);
    setProblem(null);
    const response = await call(() =>
      api.POST("/knowledge/imports/{importId}/apply", { params: { path: { importId: data.id } }, body: { selections } }),
    );
    setBusy(false);
    if (response.ok) {
      onApplied(response.data);
      onChanged();
    } else {
      setProblem(response.problem);
    }
  }

  async function discard() {
    setBusy(true);
    const response = await call(() => api.POST("/knowledge/imports/{importId}/discard", { params: { path: { importId: data.id } } }));
    setBusy(false);
    if (response.ok) onChanged();
    else setProblem(response.problem);
  }

  const applyLabel = `Áp dụng ${selections.length} mục`;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/knowledge?tab=history", label: "Lịch sử nhập" }}
        title="Duyệt nhập dữ liệu"
        meta={
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="font-medium break-all text-foreground">{data.fileName}</span>
            <Badge variant={status.variant}>{status.label}</Badge>
            <span>Tạo lúc {formatDateTime(data.createdAt)}</span>
            {data.appliedAt && <span>· Áp dụng lúc {formatDateTime(data.appliedAt)}</span>}
          </div>
        }
        actions={
          data.status !== "preview" && (
            <Link href="/knowledge?tab=import" className={buttonVariants({ variant: "outline" })}>
              <FileUp aria-hidden />
              Nhập file khác
            </Link>
          )
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <aside className="order-first flex flex-col gap-4 lg:sticky lg:top-6 lg:order-none lg:col-start-2 lg:row-start-1" aria-label="Tóm tắt lần nhập">
          <Summary summary={data.summary} />
          {canEdit && items.length > 0 && (
            <ApplyPanel
              counts={counts}
              lostReview={lostReview}
              busy={busy}
              disabled={selections.length === 0}
              label={applyLabel}
              onApply={() => setConfirm("apply")}
              onDiscard={() => setConfirm("discard")}
            />
          )}
        </aside>

        <div className="flex min-w-0 flex-col gap-5 lg:col-start-1 lg:row-start-1">
          {result && (
            <Alert variant="success">
              <CircleCheck aria-hidden />
              <AlertTitle>Đã áp dụng</AlertTitle>
              <AlertDescription>
                {result.added} thêm mới, {result.updated} cập nhật, {result.merged} gộp, {result.deleted} xóa. Bot dùng dữ liệu mới sau khi chuẩn bị xong
                (vài giây đến vài phút).{" "}
                <Link href="/knowledge" className="font-medium text-primary">
                  Xem dữ liệu
                </Link>
                {result.needsMedicalReview > 0 && (
                  <span className="mt-1.5 flex items-start gap-1.5 text-foreground">
                    <BookAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
                    <span>
                      {result.needsMedicalReview} mục cần người có chuyên môn duyệt lại.{" "}
                      <Link href={knowledgeHref("items", "stale")} className="font-medium text-primary" aria-label="Xem các mục cần duyệt lại">
                        Xem
                      </Link>
                    </span>
                  </span>
                )}
              </AlertDescription>
            </Alert>
          )}

          {problem && (
            <Alert variant="destructive">
              <CircleAlert aria-hidden />
              <AlertDescription>{problemMessage(problem)}</AlertDescription>
            </Alert>
          )}

          {!isOwner && data.status === "preview" && (
            <Alert>
              <Lock aria-hidden />
              <AlertDescription>Bạn đang xem với quyền nhân viên. Chỉ chủ doanh nghiệp được áp dụng thay đổi.</AlertDescription>
            </Alert>
          )}

          {items.length === 0 && <EmptyState icon={CircleCheck} title="Không có gì thay đổi" description="File không có gì khác so với dữ liệu hiện tại." />}

          {kinds.map((kind) => {
            const kindItems = items.filter((i) => i.type === kind.type);
            if (kindItems.length === 0) return null;
            return (
              <KindSection
                key={kind.type}
                kind={kind}
                items={kindItems}
                decisions={decisions}
                locked={locked}
                canEdit={canEdit}
                onSetAll={(d) => setDecisions(setAll(items, decisions, kind.type, d))}
                onDecide={(key, d) => setDecisions(decide(items, decisions, key, d))}
              />
            );
          })}
        </div>
      </div>

      {canEdit && items.length > 0 && (
        <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 md:bottom-4 lg:hidden">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-2xl border bg-card/95 px-4 py-3 shadow-card-hover backdrop-blur supports-backdrop-filter:bg-card/85">
            <PlanLine counts={counts} lostReview={lostReview} className="hidden min-w-0 flex-1 sm:flex" />
            {lostReview > 0 && (
              <p className="flex basis-full items-center gap-1.5 text-xs text-warning sm:hidden">
                <BookAlert className="size-3.5 shrink-0" aria-hidden />
                {lostReview} mục sẽ cần duyệt chuyên môn lại
              </p>
            )}
            <div className="flex flex-1 gap-2 sm:flex-none">
              <Button variant="outline" className="h-11 flex-1 sm:h-9 sm:flex-none" onClick={() => setConfirm("discard")} disabled={busy}>
                Hủy lần nhập
              </Button>
              <Button className="h-11 flex-1 sm:h-9 sm:flex-none" onClick={() => setConfirm("apply")} disabled={busy || selections.length === 0}>
                {applyLabel}
                <ArrowRight aria-hidden />
              </Button>
            </div>
          </div>
        </div>
      )}

      <AlertDialog open={confirm !== null} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "apply" ? "Áp dụng thay đổi?" : "Hủy lần nhập này?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "apply"
                ? `${counts.added} thêm mới, ${counts.updated} cập nhật, ${counts.merged} gộp, ${counts.deleted} xóa. Bot sẽ trả lời khách theo dữ liệu mới.` +
                  (lostReview > 0
                    ? ` ${lostReview} mục sẽ cần duyệt chuyên môn lại; trong lúc chờ, bot không giải thích về sức khỏe từ các mục đó.`
                    : "")
                : "Dữ liệu hiện tại giữ nguyên. Muốn nhập lại thì chọn file lần nữa."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Quay lại</AlertDialogCancel>
            <AlertDialogAction
              variant={confirm === "discard" ? "destructive" : "default"}
              onClick={() => {
                if (confirm === "apply") void apply();
                if (confirm === "discard") void discard();
                setConfirm(null);
              }}
            >
              {confirm === "apply" ? "Áp dụng" : "Hủy lần nhập"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Cột tóm tắt
// ---------------------------------------------------------------------------------------------------------------------

/** Tóm tắt kiểu "diffstat": một thanh tỷ lệ các loại thay đổi so với phần giữ nguyên, kèm chú thích bấm để nhảy tới nhóm. */
function Summary({ summary: s }: { summary: KnowledgeImport["summary"] }) {
  const rows = [
    ...kinds.map((k) => ({ type: k.type, label: k.label, value: s[k.type as keyof typeof s] ?? 0, dot: k.dot, jump: true })),
    { type: "unchanged", label: "Giữ nguyên", value: s.unchanged, dot: "bg-muted-foreground/30", jump: false },
  ];
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  const toReview = s.added + s.changed + s.possibleDuplicate + s.missing;

  return (
    <section className="surface flex flex-col gap-3.5 p-4" aria-labelledby="import-summary">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="import-summary" className="text-sm font-semibold">
          Tóm tắt
        </h2>
        <span className="text-xs text-muted-foreground">
          <span className="tabular font-semibold text-foreground">{toReview}</span> mục cần duyệt
        </span>
      </div>

      {total > 0 && (
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={rows.map((r) => `${r.label}: ${r.value}`).join(", ")}>
          {rows
            .filter((r) => r.value > 0)
            .map((r) => (
              <span key={r.type} className={cn("h-full min-w-1 first:rounded-l-full last:rounded-r-full", r.dot)} style={{ flexGrow: r.value }} />
            ))}
        </div>
      )}

      <ul className="-mx-1.5 grid grid-cols-2 gap-x-2 lg:grid-cols-1">
        {rows.map((r) => {
          const content = (
            <>
              <span className={cn("size-2.5 shrink-0 rounded-full", r.value ? r.dot : "bg-muted")} aria-hidden />
              <span className={cn("min-w-0 flex-1 leading-tight", !r.value && "text-muted-foreground")}>{r.label}</span>
              <span className={cn("tabular font-semibold", !r.value && "font-normal text-muted-foreground/70")}>{r.value}</span>
            </>
          );
          const cls = "flex min-h-9 items-center gap-2.5 rounded-lg px-1.5 text-sm";
          return (
            <li key={r.type}>
              {r.jump && r.value > 0 ? (
                <HashLink
                  href={`#section-${r.type}`}
                  className={cn(cls, "transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none")}
                >
                  {content}
                </HashLink>
              ) : (
                <div className={cls}>{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type Counts = ReturnType<typeof plannedCounts>;

const planItems: { key: keyof Counts; label: string; icon: LucideIcon; tone: string; tint: string }[] = [
  { key: "added", label: "Thêm", icon: Plus, tone: "text-success", tint: "bg-success/10" },
  { key: "updated", label: "Đổi", icon: PencilLine, tone: "text-info", tint: "bg-info/10" },
  { key: "merged", label: "Gộp", icon: GitMerge, tone: "text-warning", tint: "bg-warning/12" },
  { key: "deleted", label: "Xóa", icon: Trash2, tone: "text-destructive", tint: "bg-destructive/10" },
];

/** Hộp "Sẽ áp dụng" ở cột phải (máy tính): đếm theo lựa chọn hiện tại + nút Áp dụng / Hủy lần nhập. */
function ApplyPanel({
  counts,
  lostReview,
  busy,
  disabled,
  label,
  onApply,
  onDiscard,
}: {
  counts: Counts;
  /** Số mục được chọn sẽ mất dấu "Đã duyệt chuyên môn". */
  lostReview: number;
  busy: boolean;
  disabled: boolean;
  label: string;
  onApply: () => void;
  onDiscard: () => void;
}) {
  return (
    <section className="surface hidden flex-col gap-4 p-4 lg:flex" aria-labelledby="import-plan">
      <h2 id="import-plan" className="text-sm font-semibold">
        Sẽ áp dụng
      </h2>
      <dl className="grid grid-cols-2 gap-2">
        {planItems.map((p) => {
          const value = counts[p.key];
          return (
            <div key={p.key} className={cn("flex items-center gap-2 rounded-xl px-3 py-2.5", value ? p.tint : "bg-muted/50")}>
              <p.icon className={cn("size-4 shrink-0", value ? p.tone : "text-muted-foreground/60")} aria-hidden />
              <dt className="sr-only">{p.label}</dt>
              <dd className="flex items-baseline gap-1.5">
                <span className={cn("num-display text-xl leading-none", value ? "text-foreground" : "text-muted-foreground/60")}>{value}</span>
                <span className="text-xs text-muted-foreground" aria-hidden>
                  {p.label.toLowerCase()}
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
      {lostReview > 0 && (
        <p className="-mt-1.5 flex items-start gap-1.5 text-xs text-pretty text-warning">
          <BookAlert className="mt-px size-3.5 shrink-0" aria-hidden />
          {lostReview} mục sẽ cần duyệt chuyên môn lại
        </p>
      )}
      <div className="flex flex-col gap-2">
        <Button className="w-full" onClick={onApply} disabled={busy || disabled}>
          {label}
          <ArrowRight aria-hidden />
        </Button>
        <Button variant="ghost" className="w-full text-muted-foreground" onClick={onDiscard} disabled={busy}>
          Hủy lần nhập
        </Button>
      </div>
      <p className="text-xs text-pretty text-muted-foreground">Dữ liệu chỉ đổi khi bạn bấm Áp dụng. Bot dùng dữ liệu mới sau vài giây đến vài phút.</p>
    </section>
  );
}

/** Dòng đếm gọn cho thanh dưới (màn nhỏ). */
function PlanLine({ counts, lostReview, className }: { counts: Counts; lostReview: number; className?: string }) {
  return (
    <p className={cn("tabular flex-wrap items-center gap-x-3 gap-y-1 text-sm", className)}>
      <span className="text-muted-foreground">Sẽ áp dụng:</span>
      {planItems.map((p) => (
        <span key={p.key} className="inline-flex items-baseline gap-1">
          <span className={cn("font-semibold", counts[p.key] ? p.tone : "text-muted-foreground")}>{counts[p.key]}</span>
          <span className="text-muted-foreground">{p.label.toLowerCase()}</span>
        </span>
      ))}
      {lostReview > 0 && (
        <span className="inline-flex items-center gap-1 text-warning">
          <BookAlert className="size-3.5 shrink-0" aria-hidden />
          {lostReview} cần duyệt chuyên môn lại
        </span>
      )}
    </p>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Từng nhóm thay đổi
// ---------------------------------------------------------------------------------------------------------------------

function KindSection({
  kind,
  items,
  decisions,
  locked,
  canEdit,
  onSetAll,
  onDecide,
}: {
  kind: Kind;
  items: KnowledgeDiffItem[];
  decisions: Decisions;
  locked: Set<string>;
  canEdit: boolean;
  onSetAll: (decision: "apply" | "skip") => void;
  onDecide: (key: string, decision: Decision) => void;
}) {
  const picked = items.filter((i) => (decisions[i.key] ?? "skip") !== "skip").length;
  const bulk = canEdit && kind.type !== "possibleDuplicate";
  const missing = kind.type === "missing";

  return (
    <section id={`section-${kind.type}`} className="scroll-mt-20 overflow-hidden rounded-2xl border bg-card shadow-card" aria-labelledby={`title-${kind.type}`}>
      <header className="flex flex-col gap-3 border-b px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <IconTile icon={kind.icon} tone={kind.tile} size="sm" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h2 id={`title-${kind.type}`} className="flex flex-wrap items-center gap-2 font-semibold">
              {kind.title}
              <Badge variant={kind.badge} className="tabular">
                {items.length}
              </Badge>
            </h2>
            <p className="text-sm text-pretty text-muted-foreground">{kind.hint}</p>
          </div>
        </div>
        {bulk && (
          <div className="flex shrink-0 items-center gap-1 sm:pl-3">
            <span className="tabular mr-1 text-xs text-muted-foreground">
              {missing ? "xóa" : "đã chọn"} {picked}/{items.length}
            </span>
            <Button variant="ghost" size="sm" className="h-9 sm:h-8" onClick={() => onSetAll(missing ? "skip" : "apply")}>
              {missing ? "Giữ tất cả" : "Chọn tất cả"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className={cn("h-9 sm:h-8", missing && "text-destructive hover:text-destructive")}
              onClick={() => onSetAll(missing ? "apply" : "skip")}
            >
              {missing ? "Xóa tất cả" : "Bỏ chọn"}
            </Button>
          </div>
        )}
      </header>
      <ul className="divide-y">
        {items.map((item) => (
          <DiffRow
            key={item.key}
            item={item}
            kind={kind}
            decision={decisions[item.key] ?? "skip"}
            locked={locked.has(item.key)}
            canEdit={canEdit}
            onDecide={(d) => onDecide(item.key, d)}
          />
        ))}
      </ul>
    </section>
  );
}

function DiffRow({
  item,
  kind,
  decision,
  locked,
  canEdit,
  onDecide,
}: {
  item: KnowledgeDiffItem;
  kind: Kind;
  decision: Decision;
  locked: boolean;
  canEdit: boolean;
  onDecide: (d: Decision) => void;
}) {
  const [open, setOpen] = useState(item.type === "changed" || item.type === "possibleDuplicate");
  const uid = useId();
  const id = `pick-${item.key}`;
  const detailsId = `${uid}-details`;
  const checkable = item.type === "added" || item.type === "changed";
  const willDelete = item.type === "missing" && decision === "apply";
  const skipped = decision === "skip";

  return (
    <li className={cn("flex flex-col gap-3 px-4 py-4 transition-colors", willDelete && "bg-destructive/[0.04]")}>
      <div className="flex flex-wrap items-start gap-3">
        {checkable && (
          <Checkbox
            id={id}
            className="mt-0.5"
            checked={decision === "apply"}
            disabled={!canEdit || locked}
            onCheckedChange={(checked) => onDecide(checked === true ? "apply" : "skip")}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {checkable ? (
            <label htmlFor={id} className={cn("font-medium", canEdit && "cursor-pointer", skipped && canEdit && "text-muted-foreground")}>
              {item.title}
            </label>
          ) : (
            <p className={cn("font-medium", willDelete && "text-destructive line-through decoration-destructive/40")}>{item.title}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className="rounded-md border bg-card px-1.5 py-px font-medium text-foreground/75">{item.kindLabel}</span>
            <code className="font-mono text-[11px]">{item.code}</code>
            {showsLostReview(item, decision) && (
              <span className="inline-flex items-center gap-1 rounded-md bg-warning/10 px-1.5 py-px font-medium text-warning">
                <BookAlert className="size-3 shrink-0" aria-hidden />
                Sẽ phải duyệt chuyên môn lại
              </span>
            )}
            {skipped && canEdit && checkable && <span>· bỏ qua</span>}
            {locked && (
              <span className="inline-flex items-center gap-1">
                <Lock className="size-3" aria-hidden />
                Đang được gộp với mục mới nên không xóa.
              </span>
            )}
          </div>
        </div>
        {item.type === "missing" && (
          <div className="max-sm:order-last max-sm:basis-full">
            <KeepOrDelete title={item.title} remove={willDelete} disabled={!canEdit || locked} onChange={(remove) => onDecide(remove ? "apply" : "skip")} />
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          className="h-9 shrink-0 text-muted-foreground sm:h-8"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={detailsId}
        >
          <span className="hidden sm:inline">{open ? "Thu gọn" : "Chi tiết"}</span>
          <ChevronDown className={cn("transition-transform motion-reduce:transition-none", open && "rotate-180")} aria-hidden />
          <span className="sr-only sm:hidden">{open ? "Thu gọn" : "Chi tiết"}</span>
        </Button>
      </div>

      {item.type === "possibleDuplicate" && <DuplicateResolver item={item} decision={decision} canEdit={canEdit} onDecide={onDecide} />}

      {open && (
        <div id={detailsId} className={cn(checkable && "sm:pl-7")}>
          <FieldChanges item={item} accent={kind.text} />
        </div>
      )}
    </li>
  );
}

/** Công tắc rõ chữ cho mục không còn trong file: mặc định Giữ lại, chọn Xóa mới xóa. */
function KeepOrDelete({ title, remove, disabled, onChange }: { title: string; remove: boolean; disabled: boolean; onChange: (remove: boolean) => void }) {
  const base =
    "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-default disabled:opacity-60 sm:h-8";
  return (
    <div className="inline-flex shrink-0 rounded-full border bg-muted/50 p-0.5" role="group" aria-label={`Giữ hay xóa “${title}”`}>
      <button type="button" aria-pressed={!remove} disabled={disabled} onClick={() => onChange(false)} className={cn(base, !remove ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")}>
        <Undo2 className="size-3.5" aria-hidden />
        Giữ lại
      </button>
      <button
        type="button"
        aria-pressed={remove}
        disabled={disabled}
        onClick={() => onChange(true)}
        className={cn(base, remove ? "bg-destructive text-white shadow-sm" : "text-muted-foreground hover:text-destructive")}
      >
        <Trash2 className="size-3.5" aria-hidden />
        Xóa
      </button>
    </div>
  );
}

/** Giải quyết "có thể trùng": hai mục đặt cạnh nhau + % giống, rồi chọn một trong ba cách. */
function DuplicateResolver({
  item,
  decision,
  canEdit,
  onDecide,
}: {
  item: KnowledgeDiffItem;
  decision: Decision;
  canEdit: boolean;
  onDecide: (d: Decision) => void;
}) {
  const id = `pick-${item.key}`;
  const percent = Math.round((item.similarity ?? 0) * 100);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 rounded-xl border border-warning/25 bg-warning/[0.05] p-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
        <ItemSide label="Trong file mới" title={item.title} code={item.code} />
        <div className="flex items-center gap-2 sm:flex-col sm:gap-1 sm:px-2">
          <span className="tabular rounded-full bg-warning/15 px-2 py-0.5 text-xs font-semibold text-warning">giống {percent}%</span>
          <GitCompareArrows className="hidden size-4 text-warning/70 sm:block" aria-hidden />
        </div>
        <ItemSide label="Mục đang có" title={item.existingTitle ?? "—"} code={item.existingCode ?? ""} />
      </div>

      <RadioGroup className="grid gap-2 md:grid-cols-3" value={decision} onValueChange={(v) => onDecide(v as Decision)} disabled={!canEdit} aria-label={`Xử lý mục có thể trùng ${item.title}`}>
        <Choice id={`${id}-merge`} value="merge" icon={GitMerge} title="Gộp vào mục cũ" tag="Thường chọn">
          Cập nhật “{item.existingTitle}” theo file mới
        </Choice>
        <Choice id={`${id}-keep`} value="keepBoth" icon={CopyPlus} title="Giữ cả hai">
          Thêm thành một mục mới riêng
        </Choice>
        <Choice id={`${id}-skip`} value="skip" icon={Equal} title="Bỏ qua">
          Không đổi gì
        </Choice>
      </RadioGroup>
    </div>
  );
}

function ItemSide({ label, title, code }: { label: string; title: string; code: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{label}</span>
      <span className="text-sm font-medium break-words">{title}</span>
      {code && <code className="font-mono text-[11px] text-muted-foreground">{code}</code>}
    </div>
  );
}

function Choice({ id, value, icon: Icon, title, tag, children }: { id: string; value: Decision; icon: LucideIcon; title: string; tag?: string; children: ReactNode }) {
  return (
    <label
      htmlFor={id}
      className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-xl border bg-card px-3 py-2.5 text-sm transition-colors hover:bg-muted/50 has-data-checked:border-foreground/40 has-data-checked:bg-muted/60 has-data-checked:shadow-card has-disabled:cursor-default"
    >
      <RadioGroupItem value={value} id={id} className="mt-0.5" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1.5 font-medium">
          <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0">{title}</span>
          {tag && <span className="ml-auto shrink-0 rounded-full bg-lime/70 px-1.5 py-px text-[10px] font-semibold text-foreground">{tag}</span>}
        </span>
        <span className="text-xs text-pretty text-muted-foreground">{children}</span>
      </span>
    </label>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Nội dung từng trường
// ---------------------------------------------------------------------------------------------------------------------

function FieldChanges({ item, accent }: { item: KnowledgeDiffItem; accent: string }) {
  if (item.changes.length === 0) return <p className="text-sm text-muted-foreground">Không có trường nào khác.</p>;

  // Thêm mới / không còn trong file: chỉ một phía → bảng nội dung gọn.
  if (item.type === "added" || item.type === "missing") {
    const added = item.type === "added";
    return (
      <dl
        className={cn(
          "grid gap-x-4 gap-y-2 rounded-xl border p-3 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]",
          added ? "border-success/20 bg-success/[0.04]" : "border-destructive/15 bg-destructive/[0.03]",
        )}
      >
        {item.changes.map((c) => (
          <div key={c.field} className="contents">
            <dt className="text-xs text-muted-foreground sm:pt-0.5 sm:text-sm">{c.label}</dt>
            <dd className={cn("break-words whitespace-pre-wrap", !added && "text-foreground/70")}>{shown(c.fieldType, added ? c.new : c.old) || <Empty />}</dd>
          </div>
        ))}
      </dl>
    );
  }

  const oldLabel = item.type === "possibleDuplicate" ? "Mục cũ" : "Hiện tại";
  return (
    <div className="flex flex-col gap-3">
      {item.changes.map((c) => {
        const before = shown(c.fieldType, c.old);
        const after = shown(c.fieldType, c.new);
        const diff = diffWords(before, after);
        return (
          <div key={c.field} className="flex flex-col gap-1.5">
            <span className={cn("text-[11px] font-semibold tracking-wider uppercase", accent)}>{c.label}</span>
            {isShortValue(before, after) ? (
              <p className="flex flex-wrap items-center gap-2 text-sm">
                <span className="rounded-lg bg-destructive/[0.06] px-2 py-1 text-foreground/70">
                  {before ? <Segments segments={diff.before} kind="removed" /> : <Empty />}
                </span>
                <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
                <span className="rounded-lg bg-success/[0.08] px-2 py-1 font-medium">{after ? <Segments segments={diff.after} kind="added" /> : <Empty />}</span>
              </p>
            ) : (
              <div className="grid gap-2 md:grid-cols-2">
                <Pane label={oldLabel} icon={Minus} tone="removed">
                  {before ? <Segments segments={diff.before} kind="removed" /> : <Empty />}
                </Pane>
                <Pane label="Sau khi áp dụng" icon={Plus} tone="added">
                  {after ? <Segments segments={diff.after} kind="added" /> : <Empty />}
                </Pane>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Pane({ label, icon: Icon, tone, children }: { label: string; icon: LucideIcon; tone: "removed" | "added"; children: ReactNode }) {
  const removed = tone === "removed";
  return (
    <div className={cn("flex flex-col gap-1.5 rounded-xl border p-3", removed ? "border-destructive/15 bg-destructive/[0.03]" : "border-success/20 bg-success/[0.05]")}>
      <span className={cn("flex items-center gap-1 text-[11px] font-semibold", removed ? "text-destructive/80" : "text-success")}>
        <Icon className="size-3" aria-hidden />
        {label}
      </span>
      <p className={cn("text-sm leading-relaxed break-words whitespace-pre-wrap", removed && "text-foreground/70")}>{children}</p>
    </div>
  );
}

/** Đoạn chữ với phần bị bớt (gạch, nền đỏ nhạt) / được thêm (nền xanh) — tô đúng từng từ. */
function Segments({ segments, kind }: { segments: DiffSegment[]; kind: "removed" | "added" }) {
  const allChanged = segments.length === 1 && segments[0].changed;
  return (
    <>
      {segments.map((s, i) =>
        !s.changed || allChanged ? (
          <span key={i}>{s.text}</span>
        ) : kind === "removed" ? (
          <del key={i} className="rounded-sm bg-destructive/15 text-destructive decoration-destructive/50">
            {s.text}
          </del>
        ) : (
          <ins key={i} className="rounded-sm bg-success/20 text-foreground no-underline">
            {s.text}
          </ins>
        ),
      )}
    </>
  );
}

/** Giá trị để hiện / so sánh; trống → "" (hiện chữ nghiêng “Chưa có” thay cho "(trống)"). */
function shown(fieldType: string, value: string | null): string {
  return value ? formatFieldValue(fieldType, value) : "";
}

function Empty() {
  return <span className="text-muted-foreground italic">Chưa có</span>;
}
