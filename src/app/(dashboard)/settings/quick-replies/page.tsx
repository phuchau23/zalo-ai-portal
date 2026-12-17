import type { Metadata } from "next";
import { QuickRepliesSection } from "./quick-replies-section";

export const metadata: Metadata = { title: "Tin nhắn mẫu — Remi" };

export default function Page() {
  return <QuickRepliesSection />;
}
