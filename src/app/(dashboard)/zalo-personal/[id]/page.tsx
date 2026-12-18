import type { Metadata } from "next";
import { NickDetail } from "./nick-detail";

export const metadata: Metadata = { title: "Nick Zalo cá nhân — Remi" };

export default async function Page({ params }: PageProps<"/zalo-personal/[id]">) {
  const { id } = await params;
  return <NickDetail connectionId={id} />;
}
