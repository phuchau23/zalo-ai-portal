"use client";

import { useState } from "react";
import { ArrowRight, BookAlert, BookOpenCheck, CircleAlert, LoaderCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { call } from "@/lib/api/call";
import { api, type KnowledgeMedicalReview } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import {
  medicalReviewLabels,
  reviewerNote,
  staleLinks,
  staleNote,
  staleTotal,
  type MedicalReviewState,
  type MedicalReviewTarget,
} from "@/lib/medical-review";

/**
 * Nhãn duyệt chuyên môn: đã duyệt (xanh), cần duyệt lại (cam — nội dung sức khỏe vừa đổi), chưa duyệt (xám).
 * Trong dòng bảng chỉ hiện hai trạng thái đầu; "Chưa duyệt chuyên môn" chỉ dùng ở phần chi tiết (`showNone`).
 */
export function MedicalReviewBadge({ state, showNone = false }: { state: MedicalReviewState; showNone?: boolean }) {
  if (state === "reviewed") {
    return (
      <Badge variant="success">
        <BookOpenCheck aria-hidden />
        {medicalReviewLabels.reviewed}
      </Badge>
    );
  }

  if (state === "stale") {
    return (
      <Badge variant="warning">
        <BookAlert aria-hidden />
        {medicalReviewLabels.stale}
      </Badge>
    );
  }

  return showNone ? <Badge variant="secondary">{medicalReviewLabels.none}</Badge> : null;
}

/**
 * Đánh dấu nội dung đã được người có chuyên môn (bác sĩ, kỹ thuật viên trưởng) duyệt.
 * Ngành sức khỏe: bot chỉ giải thích bệnh/tình trạng cơ thể từ nội dung đã duyệt. Nội dung sức khỏe đổi (nhập file, tải lại tài liệu)
 * → BE chuyển sang "cần duyệt lại". Cố ý KHÔNG có nút "duyệt tất cả": người duyệt phải đọc từng mục.
 */
export function MedicalReviewToggle({
  target,
  id,
  state,
  reviewedAt,
  reviewedByName,
  updatedAt,
  canEdit,
  onChanged,
  compact = false,
}: {
  target: MedicalReviewTarget;
  id: string;
  state: MedicalReviewState;
  reviewedAt: string | null;
  reviewedByName: string | null;
  updatedAt: string;
  canEdit: boolean;
  onChanged: () => void;
  /** Dùng trong dòng bảng: bỏ câu giải thích chung và nhãn "Chưa duyệt chuyên môn". */
  compact?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const reviewed = state === "reviewed";
  const reviewer = reviewerNote(state, reviewedAt, reviewedByName);

  async function toggle() {
    setBusy(true);
    setProblem(null);
    const body = { reviewed: !reviewed };
    const result =
      target === "items"
        ? await call(() => api.PUT("/knowledge/items/{itemId}/medically-reviewed", { params: { path: { itemId: id } }, body }))
        : await call(() => api.PUT("/knowledge/documents/{documentId}/medically-reviewed", { params: { path: { documentId: id } }, body }));
    setBusy(false);
    if (result.ok) onChanged();
    else setProblem(result.problem);
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <MedicalReviewBadge state={state} showNone={!compact} />
        {canEdit && (
          <Button
            variant="outline"
            size="sm"
            // Cho phép xuống dòng khi chỗ hẹp (ô bảng trên điện thoại) thay vì đẩy bảng cuộn ngang.
            className="h-auto min-h-8 py-1 whitespace-normal pointer-coarse:h-auto pointer-coarse:min-h-10"
            onClick={(e) => {
              e.stopPropagation();
              void toggle();
            }}
            disabled={busy}
          >
            {busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
            {reviewed ? "Bỏ đánh dấu" : "Đã đọc, đánh dấu đã duyệt"}
          </Button>
        )}
      </div>
      {state === "stale" && <p className="text-xs text-pretty text-foreground/80">{staleNote(target, updatedAt)}</p>}
      {reviewer && <p className="text-xs text-muted-foreground">{reviewer}</p>}
      {!compact && (
        <p className="text-xs text-muted-foreground">
          Chỉ đánh dấu khi người có chuyên môn đã đọc và xác nhận nội dung. Bot chỉ dùng nội dung đã duyệt để giải thích về bệnh hoặc tình trạng cơ thể.
        </p>
      )}
      {problem && (
        <p role="alert" className="flex items-center gap-1.5 text-sm text-destructive">
          <CircleAlert className="size-3.5 shrink-0" aria-hidden />
          {problemMessage(problem)}
        </p>
      )}
    </div>
  );
}

/**
 * Thông báo đầu trang Kho kiến thức khi có mục/tài liệu vừa đổi nội dung sức khỏe và mất dấu "Đã duyệt chuyên môn".
 * `hidden` bỏ nút của tab đang mở sẵn đúng bộ lọc (bấm cũng không đổi gì).
 */
export function MedicalReviewBanner({
  summary,
  onOpen,
  hidden = [],
}: {
  summary: KnowledgeMedicalReview | undefined;
  onOpen: (tab: MedicalReviewTarget) => void;
  hidden?: MedicalReviewTarget[];
}) {
  const total = staleTotal(summary);
  if (total === 0) return null;
  const links = staleLinks(summary).filter((l) => !hidden.includes(l.tab));

  return (
    <Alert variant="warning" role="status">
      <BookAlert aria-hidden />
      <AlertTitle className="text-pretty">{total} mục vừa đổi nội dung, cần người có chuyên môn duyệt lại</AlertTitle>
      <AlertDescription className="flex flex-col gap-2.5">
        <span>Trong lúc chờ, bot vẫn báo giá và đặt lịch bình thường nhưng không giải thích về sức khỏe từ các mục này.</span>
        {links.length > 0 && (
          <span className="flex flex-wrap gap-2">
            {links.map((link) => (
              <Button key={link.tab} variant="outline" size="sm" className="bg-card" onClick={() => onOpen(link.tab)}>
                {link.label}
                <ArrowRight aria-hidden />
              </Button>
            ))}
          </span>
        )}
      </AlertDescription>
    </Alert>
  );
}
