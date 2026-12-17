import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingRows } from "@/components/common/states";
import { StaffFeatureGate } from "../feature-gate";
import { CommissionsPage } from "./commissions-page";

export const metadata: Metadata = { title: "Hoa hồng — Remi" };

export default function Page() {
  return (
    <StaffFeatureGate feature="commissions">
      <Suspense fallback={<LoadingRows rows={4} columns={4} label="Đang tải hoa hồng" />}>
        <CommissionsPage />
      </Suspense>
    </StaffFeatureGate>
  );
}
