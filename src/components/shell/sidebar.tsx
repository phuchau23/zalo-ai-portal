"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { motion } from "motion/react";
import { Blend, Building2, Check, ChevronsUpDown, LogOut, PanelLeftClose, PanelLeftOpen, PencilLine, Square, UserRound } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Me } from "@/lib/api/client";
import { parseAppearance, useAppearance } from "@/lib/appearance";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { LogoMark, Wordmark } from "@/components/brand/logo";
import { glassShell, useGlass } from "@/components/common/glass";
import { isActive, type NavBadge, type NavGroup, type NavItem } from "./nav-config";
import { NavLabelEditor } from "./nav-label-editor";
import { initials, roleLabel } from "./shell-parts";

export const badgeLabels: Record<NavBadge, string> = { inbox: "khách đang chờ nhân viên", care: "khách cần chăm sóc hoặc cần gọi điện" };

/** Bề rộng thanh bên: mở rộng / thu gọn (chỉ còn biểu tượng). */
const fullWidth = 264;
const railWidth = 76;
/** Rê chuột lâu hơn mức này mới mở rộng, tránh bung ra khi chỉ lướt chuột qua. */
const peekDelayMs = 140;

type SidebarProps = {
  me: Me;
  groups: NavGroup[];
  settings: NavItem | null;
  pathname: string;
  counts: Record<NavBadge, number>;
  busy: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onSwitchTenant: (tenantId: string) => void;
  onLogout: () => void;
};

/**
 * Thanh bên (máy tính, từ md), nền trắng, xanh Zalo chỉ làm điểm nhấn.
 * - Thu gọn được thành dải biểu tượng (nút ghim hoặc Ctrl+B, nhớ trên máy này). Khi thu gọn, rê chuột hoặc dùng phím Tab vào
 *   thì thanh bên mở rộng đè lên nội dung (không đẩy trang), rời ra thì thu lại.
 * - Mục đang mở có nền dải màu; nền này trượt sang mục mới khi chuyển trang (motion `layoutId`).
 * - Chữ của mục luôn nằm trong cây truy cập (chỉ mờ đi khi thu gọn) nên trình đọc màn hình vẫn đọc đúng tên.
 */
export function Sidebar({ me, groups, settings, pathname, counts, busy, collapsed, onToggleCollapsed, onSwitchTenant, onLogout }: SidebarProps) {
  const [peek, setPeek] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Chế độ đổi tên menu (chỉ chủ doanh nghiệp): thanh bên mở rộng hết và thay danh sách bằng các ô nhập.
  const [editing, setEditing] = useState(false);
  const isOwner = me.currentTenant?.role === "owner";
  const glass = useGlass();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const open = !collapsed || peek || menuOpen || editing;

  const navRef = useRef<HTMLElement>(null);

  useEffect(() => () => clearPeekTimer(), []);

  // Màn thấp (laptop 900px): menu dài hơn khung → kéo mục đang mở vào tầm nhìn khi đổi trang (chỉ cuộn trong menu).
  useEffect(() => {
    const nav = navRef.current;
    const el = nav?.querySelector<HTMLElement>("[aria-current=page]");
    if (!nav || !el) return;
    const navBox = nav.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    if (box.top < navBox.top) nav.scrollTop -= navBox.top - box.top + 8;
    else if (box.bottom > navBox.bottom) nav.scrollTop += box.bottom - navBox.bottom + 8;
  }, [pathname]);

  function clearPeekTimer() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }

  function onEnter() {
    if (!collapsed) return;
    clearPeekTimer();
    timer.current = setTimeout(() => setPeek(true), peekDelayMs);
  }

  function onLeave() {
    clearPeekTimer();
    setPeek(false);
  }

  // Chỉ mở rộng khi tới bằng bàn phím; focus do menu trả về sau khi bấm chuột thì không.
  function onFocus(event: FocusEvent<HTMLElement>) {
    if (collapsed && event.target instanceof HTMLElement && event.target.matches(":focus-visible")) setPeek(true);
  }

  function onBlur(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPeek(false);
  }

  function toggle() {
    setPeek(false);
    onToggleCollapsed();
  }

  return (
    <>
      {/* Giữ chỗ cho thanh bên (thanh bên nằm cố định để khi mở rộng tạm thời thì đè lên nội dung). */}
      <motion.div aria-hidden className="hidden shrink-0 md:block" initial={false} animate={{ width: collapsed ? railWidth : fullWidth }} transition={spring} />

      <motion.aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden flex-col overflow-hidden bg-shell-gradient text-shell-foreground transition-[background-color,border-color] duration-300 md:flex",
          // Trang bằng kính: thanh bên là kính mờ trên cùng nền màu với nội dung.
          glass && glassShell,
        )}
        initial={false}
        animate={{
          width: open ? fullWidth : railWidth,
          boxShadow: collapsed && open ? "16px 0 40px -12px rgb(15 23 42 / 0.18)" : "0 0 0 0 rgb(0 0 0 / 0)",
        }}
        transition={spring}
        onMouseEnter={onEnter}
        onMouseLeave={onLeave}
        onFocus={onFocus}
        onBlur={onBlur}
      >
        <div className="relative flex h-[68px] shrink-0 items-center gap-2 pr-3 pl-[20px]">
          <Link
            href="/"
            aria-label="Remi — về trang Tổng quan"
            className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <LogoMark size={30} />
            <Reveal open={open} className="flex min-w-0 items-baseline">
              <Wordmark />
            </Reveal>
          </Link>
          <Reveal open={open}>
            <button
              type="button"
              onClick={toggle}
              aria-label={collapsed ? "Ghim menu ở dạng mở rộng" : "Thu gọn menu"}
              title={`${collapsed ? "Ghim menu mở rộng" : "Thu gọn menu"} (Ctrl+B)`}
              className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-shell-muted transition-colors hover:bg-shell-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
              {collapsed ? <PanelLeftOpen className="size-[18px]" aria-hidden /> : <PanelLeftClose className="size-[18px]" aria-hidden />}
            </button>
          </Reveal>
        </div>

        <TenantMenu me={me} open={open} busy={busy} onSwitch={onSwitchTenant} onOpenChange={setMenuOpen} />

        {editing ? (
          <NavLabelEditor groups={groups} settings={settings} onClose={() => setEditing(false)} />
        ) : (
          <>
            {/* Thanh cuộn của menu chỉ hiện khi rê chuột vào hoặc đang đi bằng phím Tab (Windows vẽ cả mũi tên lên/xuống, để thường
                trực trông rối). Không dùng focus-within: bấm chuột vào một mục thì mục đó giữ focus → thanh cuộn hiện mãi. Thu gọn (dải
                biểu tượng hẹp): ẩn hẳn thanh cuộn, vẫn lăn chuột được, đáy mờ dần báo còn mục bên dưới; rê vào thì menu mở rộng và thanh
                cuộn hiện như trên. */}
            <nav
              ref={navRef}
              aria-label="Menu chính"
              className={cn(
                "relative flex flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto px-3 pt-3 pb-3",
                open
                  ? "[scrollbar-width:thin] [scrollbar-color:transparent_transparent] hover:[scrollbar-color:color-mix(in_oklch,var(--foreground)_18%,transparent)_transparent] has-[:focus-visible]:[scrollbar-color:color-mix(in_oklch,var(--foreground)_18%,transparent)_transparent]"
                  : "[mask-image:linear-gradient(to_bottom,#000_calc(100%-16px),transparent)] [scrollbar-width:none]",
              )}
            >
              {groups.map((group) => (
                <div key={group.id} className="flex flex-col gap-0.5">
                  {group.label && (
                    <div className="relative flex h-6 items-center px-[17px]">
                      <Reveal open={open} className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider whitespace-nowrap text-shell-muted uppercase">
                        
                        {group.label}
                      </Reveal>
                      <motion.span
                        aria-hidden
                        className="absolute left-[14px] h-px w-6 bg-shell-border"
                        initial={false}
                        animate={{ opacity: open ? 0 : 1 }}
                      />
                    </div>
                  )}
                  {group.items.map((item) => (
                    <SidebarLink key={item.href} item={item} open={open} active={isActive(pathname, item.href)} count={item.badge ? counts[item.badge] : 0} />
                  ))}
                </div>
              ))}
              {isOwner && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  aria-label="Đổi tên menu"
                  title="Đổi tên các mục menu cho hợp với doanh nghiệp"
                  className="group relative flex h-9 shrink-0 cursor-pointer items-center gap-3 rounded-full pr-3 pl-[17px] text-sm text-shell-muted transition-colors hover:bg-shell-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  <PencilLine className="size-[18px] shrink-0" aria-hidden />
                  <Reveal open={open} className="relative flex-1 truncate text-left">
                    Đổi tên menu
                  </Reveal>
                </button>
              )}
            </nav>

            <div className="relative flex flex-col gap-1 border-t border-shell-border px-3 py-3">
              {settings && <SidebarLink item={settings} open={open} active={isActive(pathname, settings.href)} count={0} />}
              <UserMenu me={me} open={open} busy={busy} onLogout={onLogout} onOpenChange={setMenuOpen} />
            </div>
          </>
        )}
      </motion.aside>
    </>
  );
}

/** Chữ hiện dần khi thanh bên mở rộng, mờ đi khi thu gọn (vẫn trong cây truy cập). */
function Reveal({ open, className, children }: { open: boolean; className?: string; children: ReactNode }) {
  return (
    <motion.span
      className={cn("min-w-0", className)}
      initial={false}
      animate={{ opacity: open ? 1 : 0, x: open ? 0 : -4 }}
      transition={{ duration: open ? 0.2 : 0.1, delay: open ? 0.06 : 0 }}
    >
      {children}
    </motion.span>
  );
}

function SidebarLink({ item, open, active, count }: { item: NavItem; open: boolean; active: boolean; count: number }) {
  const Icon = item.icon;
  const className = cn(
    "group relative flex h-9 shrink-0 items-center gap-3 rounded-full pr-3 pl-[17px] text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none",
    active ? "font-semibold text-background" : "text-shell-foreground hover:bg-shell-accent hover:text-foreground",
  );
  const content = (
    <>
      {active && (
        <motion.span layoutId="sidebar-active" className="absolute inset-0 rounded-full bg-foreground" transition={spring}>

        </motion.span>
      )}
      <span className="relative flex shrink-0">
        <Icon className={cn("size-[18px]", active ? "text-lime" : "text-shell-muted group-hover:text-foreground")} aria-hidden />
        {count > 0 && !open && <span className="absolute -top-1 -right-1.5 size-2.5 rounded-full bg-warning ring-2 ring-shell" aria-hidden />}
      </span>
      <Reveal open={open} className="relative flex-1 truncate">
        {item.label}
      </Reveal>
      {count > 0 && (
        <Reveal open={open} className="relative">
          <span
            className={cn(
              "tabular inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
              "bg-lime text-lime-foreground",
            )}
          >
            {count > 99 ? "99+" : count}
          </span>
          <span className="sr-only"> {item.badge ? badgeLabels[item.badge] : ""}</span>
        </Reveal>
      )}
    </>
  );
  return item.external ? (
    <a href={item.href} className={className} title={item.description}>
      {content}
    </a>
  ) : (
    <Link href={item.href} className={className} title={item.description} aria-current={active ? "page" : undefined}>
      {content}
    </Link>
  );
}

/** Doanh nghiệp đang làm việc. Thuộc nhiều doanh nghiệp thì bấm để đổi. */
function TenantMenu({
  me,
  open,
  busy,
  onSwitch,
  onOpenChange,
}: {
  me: Me;
  open: boolean;
  busy: boolean;
  onSwitch: (tenantId: string) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const tenant = me.currentTenant;
  if (!tenant) return null;
  const active = me.tenants.filter((t) => t.isActive);
  const body = (
    <>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card text-foreground/70 ring-1 ring-shell-border" aria-hidden>
        {tenant.name.trim() ? <span className="text-xs font-semibold">{initials(tenant.name)}</span> : <Building2 className="size-4" />}
      </span>
      <Reveal open={open} className="flex flex-1 flex-col text-left leading-tight">
        <span className="text-[11px] font-medium text-shell-muted">Doanh nghiệp</span>
        <span className="truncate text-sm font-medium text-foreground">{tenant.name}</span>
      </Reveal>
      {active.length > 1 && (
        <Reveal open={open}>
          <ChevronsUpDown className="size-4 text-shell-muted" aria-hidden />
        </Reveal>
      )}
    </>
  );
  const boxClass = "relative mx-3 flex h-[54px] shrink-0 items-center gap-3 rounded-xl border border-shell-border bg-shell-accent pr-3 pl-[5px]";

  if (active.length <= 1) return <div className={boxClass}>{body}</div>;

  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        disabled={busy}
        aria-label={`Doanh nghiệp: ${tenant.name}. Bấm để đổi`}
        className={cn(boxClass, "cursor-pointer transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none")}
      >
        {body}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="start" sideOffset={10} className="w-64">
        <DropdownMenuLabel>Chuyển doanh nghiệp</DropdownMenuLabel>
        {active.map((t) => (
          <DropdownMenuItem key={t.id} onSelect={() => t.id !== tenant.id && onSwitch(t.id)} className="min-h-10 cursor-pointer">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-accent text-[11px] font-semibold text-accent-foreground" aria-hidden>
              {initials(t.name)}
            </span>
            <span className="flex-1 truncate">{t.name}</span>
            {t.id === tenant.id && <Check className="text-primary" aria-label="Đang chọn" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Người đang đăng nhập: bấm để mở menu Tài khoản / Giao diện (lối tắt, chọn đầy đủ ở trang Tài khoản) / Đăng xuất. */
function UserMenu({
  me,
  open,
  busy,
  onLogout,
  onOpenChange,
}: {
  me: Me;
  open: boolean;
  busy: boolean;
  onLogout: () => void;
  onOpenChange: (open: boolean) => void;
}) {
  const role = roleLabel(me);
  const [appearance, setAppearance] = useAppearance();
  return (
    <DropdownMenu onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        aria-label={`Tài khoản: ${me.name}`}
        className="flex h-12 w-full cursor-pointer items-center gap-3 rounded-xl pr-3 pl-[11px] text-left transition-colors hover:bg-shell-accent focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <span className="relative flex size-[30px] shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background ring-2 ring-background" aria-hidden>
          {initials(me.name)}
          <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-success ring-2 ring-shell" />
        </span>
        <Reveal open={open} className="flex flex-1 flex-col leading-tight">
          <span className="truncate text-sm font-medium text-foreground">{me.name}</span>
          {role && <span className="truncate text-xs text-shell-muted">{role}</span>}
        </Reveal>
        <Reveal open={open}>
          <ChevronsUpDown className="size-4 text-shell-muted" aria-hidden />
        </Reveal>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="end" sideOffset={10} className="w-60">
        <DropdownMenuLabel className="flex flex-col gap-0.5">
          <span className="truncate text-sm font-medium text-foreground">{me.name}</span>
          <span className="truncate text-xs font-normal text-muted-foreground">{me.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
          <Link href="/account">
            <UserRound aria-hidden />
            Tài khoản & mật khẩu
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">Giao diện</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={appearance} onValueChange={(value) => setAppearance(parseAppearance(value))}>
          <DropdownMenuRadioItem value="glass" className="min-h-10 cursor-pointer">
            <Blend aria-hidden />
            Kính trong
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="classic" className="min-h-10 cursor-pointer">
            <Square aria-hidden />
            Cổ điển
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={busy} onSelect={onLogout} className="min-h-10 cursor-pointer">
          <LogOut aria-hidden />
          Đăng xuất
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
