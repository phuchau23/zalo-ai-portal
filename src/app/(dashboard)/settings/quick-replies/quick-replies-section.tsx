"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { CircleAlert, CircleCheck, Keyboard, LoaderCircle, Lock, MessageSquareQuote, Pencil, Plus, Trash2 } from "lucide-react";
import { Field, describedBy } from "@/components/common/field";
import { SectionHeader } from "@/components/common/page-header";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { WideDialogBody, WideDialogContent, WideDialogFooter, WideDialogHeader, WideDialogSection } from "@/components/common/wide-dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/components/session/session-provider";
import { call } from "@/lib/api/call";
import { api, type Schemas } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import {
  quickReplyContentMaxLength,
  quickReplyTitleMaxLength,
  shortcutError,
  shortcutMaxLength,
  shortcutRule,
  toShortcut,
  type QuickReply,
} from "@/lib/quick-replies";
import { useApiData } from "@/lib/use-api-data";
import { cn } from "@/lib/utils";
import { MotionItem, MotionList } from "../settings-ui";

type Body = Schemas["QuickReplyRequest"];

/** Thông báo ngắn sau thao tác, tự ẩn sau vài giây. */
const flashMs = 6000;

/**
 * Cài đặt → Tin nhắn mẫu (docs/ZALO-PERSONAL-PLAN.md Z4): câu trả lời soạn sẵn, nhân viên gõ "/" + phím tắt trong ô trả lời của
 * Hộp thư để chèn. Chủ doanh nghiệp tạo/sửa/xóa; nhân viên chỉ xem (BE kiểm quyền lại).
 */
export function QuickRepliesSection() {
  const { me } = useSession();
  const isOwner = me.currentTenant?.role === "owner";
  const { data, problem, loading, reload } = useApiData(() => call(() => api.GET("/quick-replies")));
  const [editing, setEditing] = useState<QuickReply | "new" | null>(null);
  const [removing, setRemoving] = useState<QuickReply | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [actionProblem, setActionProblem] = useState<ApiProblem | null>(null);

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), flashMs);
    return () => clearTimeout(timer);
  }, [flash]);

  const items = [...(data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.shortcut.localeCompare(b.shortcut));
  const nextOrder = items.length ? Math.min(10_000, Math.max(...items.map((i) => i.sortOrder)) + 10) : 10;

  async function remove(item: QuickReply) {
    setActionProblem(null);
    setFlash(null);
    const result = await call(() => api.DELETE("/quick-replies/{id}", { params: { path: { id: item.id } } }));
    if (result.ok) setFlash(`Đã xóa mẫu /${item.shortcut}.`);
    else setActionProblem(result.problem);
    reload();
  }

  return (
    <div className="flex flex-col gap-5">
      <SectionHeader
        icon={MessageSquareQuote}
        title="Tin nhắn mẫu"
        description="Câu trả lời soạn sẵn cho câu khách hay hỏi (giá, địa chỉ, giờ mở cửa...). Nhân viên gõ “/” trong ô trả lời ở Hộp thư để chèn nhanh."
        actions={
          isOwner && (
            <Button
              className="h-11 sm:h-9"
              onClick={() => {
                setFlash(null);
                setEditing("new");
              }}
            >
              <Plus aria-hidden />
              Thêm mẫu
            </Button>
          )
        }
      />

      <div className="flex items-start gap-3 rounded-2xl bg-tint-sky p-4 text-sm text-foreground">
        <Keyboard className="mt-0.5 size-4 shrink-0" aria-hidden />
        <div className="flex flex-col gap-1">
          <p>
            <span className="font-semibold">Cách dùng:</span> trong Hộp thư, gõ <kbd className="rounded bg-card px-1.5 py-0.5 font-mono text-xs">/</kbd> rồi vài
            chữ của phím tắt hoặc tên mẫu, ví dụ <kbd className="rounded bg-card px-1.5 py-0.5 font-mono text-xs">/gia</kbd>. Dùng phím mũi tên để chọn, Enter để
            chèn, Esc để đóng.
          </p>
          <p className="text-foreground/75">Phím tắt: {shortcutRule}</p>
        </div>
      </div>

      {!isOwner && (
        <Alert>
          <Lock aria-hidden />
          <AlertDescription>Chỉ chủ doanh nghiệp thêm, sửa, xóa mẫu. Bạn vẫn dùng được mẫu bằng cách gõ “/” trong Hộp thư.</AlertDescription>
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

      {problem && !data ? (
        <ErrorState problem={problem} onRetry={reload} />
      ) : loading && !data ? (
        <LoadingRows rows={3} columns={3} label="Đang tải tin nhắn mẫu" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={MessageSquareQuote}
          title="Chưa có tin nhắn mẫu"
          description={isOwner ? "Tạo vài mẫu cho câu khách hay hỏi để nhân viên trả lời nhanh và giống nhau." : "Chủ doanh nghiệp chưa tạo mẫu nào."}
        >
          {isOwner && (
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden />
              Thêm mẫu đầu tiên
            </Button>
          )}
        </EmptyState>
      ) : (
        <MotionList label="Tin nhắn mẫu" className="grid gap-3 lg:grid-cols-2">
          {items.map((item) => (
            <MotionItem key={item.id} className="flex flex-col gap-3 p-4">
              <div className="flex items-start gap-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="w-fit rounded-md bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold">/{item.shortcut}</span>
                  <span className="text-sm font-semibold break-words">{item.title}</span>
                </div>
                {isOwner && (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="size-11 text-muted-foreground sm:size-8"
                      aria-label={`Sửa mẫu /${item.shortcut}`}
                      onClick={() => {
                        setFlash(null);
                        setEditing(item);
                      }}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="size-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:size-8"
                      aria-label={`Xóa mẫu /${item.shortcut}`}
                      onClick={() => setRemoving(item)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                )}
              </div>
              <p className="line-clamp-4 text-sm whitespace-pre-wrap text-muted-foreground">{item.content}</p>
            </MotionItem>
          ))}
        </MotionList>
      )}

      {editing && (
        <QuickReplyDialog
          item={editing === "new" ? null : editing}
          nextOrder={nextOrder}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setEditing(null);
            setFlash(`Đã lưu mẫu /${saved.shortcut}.`);
            reload();
          }}
        />
      )}

      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa mẫu /{removing?.shortcut}?</AlertDialogTitle>
            <AlertDialogDescription>Nhân viên sẽ không chèn được mẫu “{removing?.title}” nữa. Tin đã gửi cho khách không bị ảnh hưởng.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Không</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (removing) void remove(removing);
                setRemoving(null);
              }}
            >
              Xóa mẫu
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function QuickReplyDialog({
  item,
  nextOrder,
  onClose,
  onSaved,
}: {
  item: QuickReply | null;
  nextOrder: number;
  onClose: () => void;
  onSaved: (saved: QuickReply) => void;
}) {
  const id = useId();
  const [values, setValues] = useState<Body>({
    title: item?.title ?? "",
    shortcut: item?.shortcut ?? "",
    content: item?.content ?? "",
    sortOrder: item?.sortOrder ?? nextOrder,
  });
  // Phím tắt tự gợi ý theo tên mẫu cho tới khi người dùng tự sửa ô phím tắt (mẫu đang có thì giữ nguyên).
  const [shortcutTouched, setShortcutTouched] = useState(item !== null);
  const [orderText, setOrderText] = useState(String(values.sortOrder));
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);

  const errors = problem?.fieldErrors ?? {};
  const localShortcut = touched ? shortcutError(values.shortcut) : null;
  const orderOk = /^\d{1,5}$/.test(orderText.trim()) && Number(orderText) <= 10_000;
  const titleError = touched && !values.title.trim() ? "Nhập tên mẫu." : errors.title;
  const contentError = touched && !values.content.trim() ? "Nhập nội dung." : errors.content;
  const shortcutErr = localShortcut ?? errors.shortcut ?? (problem?.code === "quick_reply_duplicate" ? problemMessage(problem) : undefined);
  const orderError = touched && !orderOk ? "Nhập số từ 0 đến 10000." : errors.sortOrder;
  const otherError = problem && Object.keys(errors).length === 0 && problem.code !== "quick_reply_duplicate" ? problemMessage(problem) : null;

  function update(patch: Partial<Body>) {
    setValues((v) => ({ ...v, ...patch }));
    setProblem(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTouched(true);
    if (!values.title.trim() || !values.content.trim() || shortcutError(values.shortcut) || !orderOk) return;
    setBusy(true);
    setProblem(null);
    const body: Body = { title: values.title.trim(), shortcut: values.shortcut.trim(), content: values.content.trim(), sortOrder: Number(orderText) };
    const result = item
      ? await call(() => api.PUT("/quick-replies/{id}", { params: { path: { id: item.id } }, body }))
      : await call(() => api.POST("/quick-replies", { body }));
    setBusy(false);
    if (!result.ok) return setProblem(result.problem);
    onSaved(result.data);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      {/* Máy tính: 2 cột — tên/phím tắt/thứ tự bên trái, nội dung (ô soạn cao) bên phải; nút Lưu ở chân hộp đứng yên
          (chủ dự án yêu cầu 2026-11-29: hộp dọc phải cuộn → xấu). Điện thoại: sheet trượt từ dưới lên, một cột. */}
      <WideDialogContent size="lg">
        <WideDialogHeader>
          <DialogTitle className="text-lg font-semibold">{item ? `Sửa mẫu /${item.shortcut}` : "Thêm tin nhắn mẫu"}</DialogTitle>
          <DialogDescription className="text-pretty">Viết như nhân viên nói với khách. Nhân viên vẫn sửa được sau khi chèn, trước khi gửi.</DialogDescription>
        </WideDialogHeader>

        <form id={id} noValidate onSubmit={(e) => void submit(e)} className="flex min-h-0 flex-1 flex-col">
          <WideDialogBody className="grid content-start gap-x-8 gap-y-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
            {otherError && (
              <Alert variant="destructive" className="md:col-span-full">
                <CircleAlert aria-hidden />
                <AlertDescription>{otherError}</AlertDescription>
              </Alert>
            )}

            <WideDialogSection>
              <Field id={`${id}-title`} label="Tên mẫu" hint="Ví dụ: Bảng giá gội đầu dưỡng sinh." error={titleError}>
                <Input
                  id={`${id}-title`}
                  value={values.title}
                  maxLength={quickReplyTitleMaxLength}
                  disabled={busy}
                  onChange={(e) => update(shortcutTouched ? { title: e.target.value } : { title: e.target.value, shortcut: toShortcut(e.target.value) })}
                  aria-invalid={Boolean(titleError)}
                  aria-describedby={describedBy(`${id}-title`, titleError, true)}
                  className="h-11 sm:h-9"
                />
              </Field>

              <Field id={`${id}-shortcut`} label="Phím tắt" hint={shortcutRule} error={shortcutErr}>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center font-mono text-sm text-muted-foreground" aria-hidden>
                    /
                  </span>
                  <Input
                    id={`${id}-shortcut`}
                    value={values.shortcut}
                    maxLength={shortcutMaxLength}
                    disabled={busy}
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    onChange={(e) => {
                      setShortcutTouched(true);
                      update({ shortcut: e.target.value.toLowerCase() });
                    }}
                    aria-invalid={Boolean(shortcutErr)}
                    aria-describedby={describedBy(`${id}-shortcut`, shortcutErr, true)}
                    className="h-11 pl-6 font-mono sm:h-9"
                  />
                </div>
              </Field>

              <Field id={`${id}-order`} label="Thứ tự" hint="Số nhỏ hiện trước trong danh sách gợi ý." error={orderError}>
                <Input
                  id={`${id}-order`}
                  inputMode="numeric"
                  value={orderText}
                  maxLength={5}
                  disabled={busy}
                  onChange={(e) => {
                    setOrderText(e.target.value);
                    setProblem(null);
                  }}
                  aria-invalid={Boolean(orderError)}
                  aria-describedby={describedBy(`${id}-order`, orderError, true)}
                  className="h-11 tabular-nums sm:h-9 sm:max-w-32"
                />
              </Field>
            </WideDialogSection>

            <WideDialogSection>
              <Field id={`${id}-content`} label="Nội dung" error={contentError}>
                <Textarea
                  id={`${id}-content`}
                  value={values.content}
                  rows={6}
                  maxLength={quickReplyContentMaxLength}
                  disabled={busy}
                  onChange={(e) => update({ content: e.target.value })}
                  aria-invalid={Boolean(contentError)}
                  aria-describedby={describedBy(`${id}-content`, contentError)}
                  className="min-h-32 md:min-h-64"
                />
              </Field>
              <p className={cn("-mt-2 text-right text-xs tabular-nums", values.content.length >= quickReplyContentMaxLength ? "text-destructive" : "text-muted-foreground")}>
                {values.content.length}/{quickReplyContentMaxLength}
              </p>
            </WideDialogSection>
          </WideDialogBody>

          <WideDialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy} className="h-11 sm:h-9">
              Hủy
            </Button>
            <Button type="submit" form={id} disabled={busy} className="h-11 sm:h-9">
              {busy && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
              {busy ? "Đang lưu..." : "Lưu mẫu"}
            </Button>
          </WideDialogFooter>
        </form>
      </WideDialogContent>
    </Dialog>
  );
}
