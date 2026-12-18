import type { Metadata } from "next";
import { ProxiesPage } from "./proxies-page";

export const metadata: Metadata = { title: "Proxy Zalo cá nhân — Quản trị hệ thống" };

export default function Page() {
  return <ProxiesPage />;
}
