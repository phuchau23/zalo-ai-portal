"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { CirclePause, Clock4, HandCoins, Trophy } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { useSession } from "@/components/session/session-provider";
import { StaffTabs, type StaffFeature } from "./staff-tabs";

const pages = {
  commissions: { icon: HandCoins, title: "Hoa hồng" },
  attendance: { icon: Clock4, title: "Chấm công" },
} as const;

/**
 * Trang của tính năng có công tắc ở máy chủ (hoa hồng, chấm công — chủ dự án tạm tắt 2026-12-02 cho sản phẩm gọn hơn).
 * Tắt: tab đã ẩn; ai mở thẳng đường dẫn (link cũ, dấu trang) thì thấy thông báo này thay vì lỗi. Dữ liệu cũ vẫn giữ, bật lại là thấy đủ.
 */
export function StaffFeatureGate({ feature, children }: { feature: StaffFeature; children: ReactNode }) {
  const { me } = useSession();
  if (me.features[feature]) {
    return children;
  }
  const { icon, title } = pages[feature];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader icon={icon} title={title} description="Phần này đang tạm tắt." />
      <StaffTabs />
      <EmptyState icon={CirclePause} title={`${title} đang tạm tắt`} description="Remi tạm ẩn phần này cho gọn. Dữ liệu cũ vẫn được giữ nguyên, khi bật lại sẽ hiện đầy đủ.">
        <Button asChild variant="outline" className="h-11 sm:h-10">
          <Link href="/staff/performance">
            <Trophy aria-hidden />
            Xem hiệu suất nhân viên
          </Link>
        </Button>
      </EmptyState>
    </div>
  );
}
