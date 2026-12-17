"use client";

import { useMemo, useState, type FormEvent, type KeyboardEvent } from "react";
import { LoaderCircle, RotateCcw, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession } from "@/components/session/session-provider";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { problemMessage, type ApiProblem } from "@/lib/api/problem";
import { cn } from "@/lib/utils";
import { groupLabelKey, type NavGroup, type NavItem } from "./nav-config";

const maxLength = 30;

type Entry = { key: string; defaultLabel: string; current: string; icon: LucideIcon | null };

/** Các ô sửa theo đúng thứ tự trên thanh bên: tên nhóm (nếu có) rồi các mục của nhóm, cuối cùng là Cài đặt. Bỏ phần hệ thống (super admin). */
function editableEntries(groups: NavGroup[], settings: NavItem | null): Entry[][] {
  const item = (i: NavItem): Entry => ({ key: i.href, defaultLabel: i.defaultLabel ?? i.label, current: i.label, icon: i.icon });
  const sections = groups
    .filter((g) => g.id !== "system")
    .map((g) => [
      ...(g.defaultLabel ? [{ key: groupLabelKey(g.id), defaultLabel: g.defaultLabel, current: g.label ?? g.defaultLabel, icon: null }] : []),
      ...g.items.map(item),
    ]);
  return settings ? [...sections, [item(settings)]] : sections;
}

/**
 * Chế độ đổi tên menu (chủ doanh nghiệp, 2026-12-02): thay danh sách menu bằng các ô nhập theo đúng thứ tự. Để trống / đúng tên gốc = dùng tên gốc.
 * Lưu → PUT /tenant/nav-labels (gửi trọn bảng) → tải lại phiên để thanh bên, thanh dưới điện thoại và tiêu đề trang đổi theo. Esc = Hủy.
 */
export function NavLabelEditor({ groups, settings, onClose }: { groups: NavGroup[]; settings: NavItem | null; onClose: () => void }) {
  const { reload } = useSession();
  const sections = useMemo(() => editableEntries(groups, settings), [groups, settings]);
  const entries = useMemo(() => sections.flat(), [sections]);
  const [draft, setDraft] = useState<Record<string, string>>(() => Object.fromEntries(entries.map((e) => [e.key, e.current])));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<ApiProblem | null>(null);
  const changed = entries.some((e) => (draft[e.key] ?? "").trim() !== e.current);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setProblem(null);
    // Chỉ lưu tên khác tên gốc; ô trống hoặc trùng tên gốc = dùng tên gốc.
    const labels = Object.fromEntries(
      entries.map((e) => [e.key, (draft[e.key] ?? "").trim().replace(/\s+/g, " ")] as const).filter(([key, value]) => value && value !== entries.find((e) => e.key === key)?.defaultLabel),
    );
    const result = await call(() => api.PUT("/tenant/nav-labels", { body: { labels } }));
    if (!result.ok) {
      setProblem(result.problem);
      setSaving(false);
      return;
    }
    await reload();
    onClose();
  }

  function onKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key === "Escape" && !saving) {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} onKeyDown={onKeyDown} className="flex min-h-0 flex-1 flex-col" aria-labelledby="nav-editor-title">
      <div className="flex flex-col gap-1 px-4 pt-3 pb-2">
        <h2 id="nav-editor-title" className="text-sm font-semibold text-foreground">
          Đổi tên menu
        </h2>
        <p className="text-xs leading-snug text-pretty text-shell-muted">Để trống là dùng tên gốc. Mọi người trong doanh nghiệp đều thấy tên mới.</p>
      </div>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 pb-3 [scrollbar-width:thin]">
        {sections.map((section) => (
          <div key={section[0]?.key} className="flex flex-col gap-1">
            {section.map((e) => {
              const value = draft[e.key] ?? "";
              const isGroup = e.icon === null;
              const Icon = e.icon;
              const custom = value.trim() !== "" && value.trim() !== e.defaultLabel;
              return (
                <div key={e.key} className={cn("flex items-center gap-2", isGroup ? "pt-1" : "pl-1")}>
                  {Icon ? <Icon className="size-[18px] shrink-0 text-shell-muted" aria-hidden /> : null}
                  <div className="relative min-w-0 flex-1">
                    <Input
                      value={value}
                      maxLength={maxLength}
                      placeholder={e.defaultLabel}
                      aria-label={isGroup ? `Tên mới cho nhóm “${e.defaultLabel}”` : `Tên mới cho mục “${e.defaultLabel}”`}
                      onChange={(ev) => setDraft((d) => ({ ...d, [e.key]: ev.target.value }))}
                      className={cn(
                        "h-9 bg-card/80 pr-9",
                        // Ô tên nhóm nhỏ, in hoa như tiêu đề nhóm trên thanh bên (md: để thắng cỡ chữ mặc định của ô nhập trên máy tính).
                        isGroup && "h-8 text-[11px] font-semibold tracking-wider uppercase placeholder:normal-case placeholder:tracking-normal md:text-[11px]",
                      )}
                    />
                    {custom && (
                      <button
                        type="button"
                        onClick={() => setDraft((d) => ({ ...d, [e.key]: e.defaultLabel }))}
                        aria-label={`Dùng lại tên gốc “${e.defaultLabel}”`}
                        title={`Tên gốc: ${e.defaultLabel}`}
                        className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-shell-muted transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                      >
                        <RotateCcw className="size-3.5" aria-hidden />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2 border-t border-shell-border px-3 py-3">
        {problem && (
          <p role="alert" className="text-xs text-destructive">
            {problemMessage(problem)}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" className="h-10 flex-1" disabled={saving || !changed}>
            {saving && <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden />}
            Lưu tên mới
          </Button>
          <Button type="button" variant="outline" className="h-10" disabled={saving} onClick={onClose}>
            Hủy
          </Button>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 text-shell-muted"
          disabled={saving}
          onClick={() => setDraft(Object.fromEntries(entries.map((e) => [e.key, e.defaultLabel])))}
        >
          <RotateCcw aria-hidden />
          Về tên gốc hết
        </Button>
      </div>
    </form>
  );
}
