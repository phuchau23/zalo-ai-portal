import type { Metadata } from "next";
import { Suspense } from "react";
import { ZaloPersonalHub } from "./zalo-personal-hub";

export const metadata: Metadata = { title: "Zalo cá nhân — Remi" };

export default function Page() {
  // useSearchParams (?tab=&nick=) cần Suspense để trang vẫn dựng tĩnh được.
  return (
    <Suspense fallback={<div role="status" aria-label="Đang tải Zalo cá nhân" className="skeleton h-40 rounded-2xl" />}>
      <ZaloPersonalHub />
    </Suspense>
  );
}
