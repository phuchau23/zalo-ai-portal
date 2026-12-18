"use client";

import { usePathname } from "next/navigation";
import { Clock4, HandCoins, Trophy, UsersRound, type LucideIcon } from "lucide-react";
import { LinkTabs } from "@/components/common/link-tabs";
import { useSession } from "@/components/session/session-provider";
import type { Schemas } from "@/lib/api/client";

/** Tính năng bật/tắt được ở máy chủ (cấu hình Features, đọc qua /auth/me). */
export type StaffFeature = keyof Schemas["FeatureFlags"];

const tabs: { href: string; label: string; icon: LucideIcon; feature?: StaffFeature }[] = [
  { href: "/staff", label: "Hồ sơ & ca làm", icon: UsersRound },
  { href: "/staff/performance", label: "Hiệu suất", icon: Trophy },
  { href: "/staff/commissions", label: "Hoa hồng", icon: HandCoins, feature: "commissions" },
  { href: "/staff/attendance", label: "Chấm công", icon: Clock4, feature: "attendance" },
];

/** Các mục của khu Nhân viên, mỗi mục một đường dẫn (gửi link được). Hoa hồng / Chấm công chỉ hiện khi máy chủ bật tính năng đó. */
export function StaffTabs() {
  const pathname = usePathname();
  const { features } = useSession().me;
  const visible = tabs.filter((t) => !t.feature || features[t.feature]);
  return <LinkTabs label="Mục nhân viên" tabs={visible.map((t) => ({ ...t, active: t.href === "/staff" ? pathname === "/staff" : pathname.startsWith(t.href) }))} />;
}
