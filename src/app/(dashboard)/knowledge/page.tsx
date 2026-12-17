import type { Metadata } from "next";
import { parseMedicalReviewFilter } from "@/lib/medical-review";
import { KnowledgePage, type KnowledgeTab } from "./knowledge-page";

export const metadata: Metadata = { title: "Kho kiến thức — Remi" };

const tabs: KnowledgeTab[] = ["items", "import", "history", "documents", "search"];

export default async function Page({ searchParams }: PageProps<"/knowledge">) {
  const { tab, review } = await searchParams;
  const initialTab = tabs.find((t) => t === tab) ?? "items";
  return <KnowledgePage initialTab={initialTab} initialReview={parseMedicalReviewFilter(review)} />;
}
