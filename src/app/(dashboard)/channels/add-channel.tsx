"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, CircleCheck, KeyRound, LoaderCircle, MessageCircleMore, Plug, Plus, ShieldCheck, Smartphone, type LucideIcon } from "lucide-react";
import { useEntrance } from "@/components/common/glass";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { IconTile } from "@/components/common/icon-tile";

type Point = { icon: LucideIcon; text: string };

const oaPoints: Point[] = [
  { icon: ShieldCheck, text: "Kết nối chính thức qua Zalo, đăng nhập bằng tài khoản quản trị OA" },
  { icon: KeyRound, text: "Không bao giờ hỏi mật khẩu Zalo" },
  { icon: CircleCheck, text: "Cần gói OA của Zalo có tính năng gửi tin thì bot mới trả lời được" },
];

/** Thẻ giới thiệu + nút kết nối Zalo OA (trang chưa có OA nào). */
export function OaConnectOption({ ready, connecting, onConnect }: { ready: boolean; connecting: boolean; onConnect: () => void }) {
  return (
    <section className="surface flex flex-col gap-4 rounded-2xl p-5" aria-labelledby="oa-option-title">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-zalo text-zalo-foreground" aria-hidden>
          <MessageCircleMore className="size-5" />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id="oa-option-title" className="text-base font-semibold tracking-tight">
              Zalo Official Account
            </h3>
            <Badge variant="success">Kênh chính thức</Badge>
          </div>
          <p className="text-sm text-pretty text-muted-foreground">Bot trả lời khách nhắn vào OA của tiệm 24/7. Mất khoảng một phút; xong bạn được đưa về lại trang này.</p>
        </div>
      </div>
      <ul className="flex flex-col gap-2 text-sm">
        {oaPoints.map((p) => (
          <li key={p.text} className="flex items-start gap-2">
            <p.icon className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            <span className="text-pretty">{p.text}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex flex-col items-start gap-2 pt-1">
        <Button variant="zalo" className="h-11 w-full sm:w-auto sm:px-5" disabled={!ready || connecting} onClick={onConnect}>
          {connecting ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <Plug aria-hidden />}
          {connecting ? "Đang chuyển sang Zalo..." : "Kết nối Zalo OA"}
        </Button>
        {!ready && <p className="text-xs text-pretty text-muted-foreground">Hệ thống chưa cấu hình ứng dụng Zalo. Liên hệ quản trị viên.</p>}
      </div>
    </section>
  );
}

/** Ô viền đứt cuối tường OA: kết nối thêm một OA (sang trang cấp quyền của Zalo). */
export function AddOaSlot({ connecting, onClick }: { connecting: boolean; onClick: () => void }) {
  const entrance = useEntrance();
  return (
    <motion.li variants={entrance} className="flex">
      <button
        type="button"
        onClick={onClick}
        disabled={connecting}
        className="group flex min-h-44 w-full cursor-pointer flex-col items-start justify-between gap-5 rounded-[26px] border border-dashed border-foreground/20 p-5 text-left transition-colors hover:border-foreground/40 hover:bg-card/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-wait disabled:opacity-70 sm:p-6"
      >
        <span className="flex size-11 items-center justify-center rounded-[14px] bg-card text-foreground shadow-card transition-colors group-hover:bg-foreground group-hover:text-background" aria-hidden>
          {connecting ? <LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" /> : <Plus className="size-5" />}
        </span>
        <span className="flex flex-col gap-1">
          <span className="font-display text-lg font-semibold tracking-tight">{connecting ? "Đang chuyển sang Zalo..." : "Kết nối thêm Zalo OA"}</span>
          <span className="max-w-sm text-sm text-pretty text-muted-foreground">Đăng nhập bằng tài khoản quản trị OA trên trang của Zalo. Không hỏi mật khẩu.</span>
        </span>
      </button>
    </motion.li>
  );
}

/** Biển chỉ đường: nick Zalo cá nhân đã có trang riêng. */
export function PersonalMovedCard({ nickCount }: { nickCount: number }) {
  return (
    <Link
      href="/zalo-personal"
      className="group surface flex items-center gap-3 rounded-2xl p-4 transition-colors hover:bg-card/70 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <IconTile icon={Smartphone} size="md" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold">Nick Zalo cá nhân đã chuyển sang trang Zalo cá nhân</span>
        <span className="text-sm text-pretty text-muted-foreground">
          {nickCount > 0
            ? `Tiệm đang có ${nickCount} nick. Xem nick nào đang chạy, đang chăm sóc bao nhiêu người, thêm số cho nick ở đó.`
            : "Kết nối nick bằng mã QR, dán số điện thoại để bot tự nhắn khách — ở trang Zalo cá nhân."}
        </span>
      </span>
      <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
    </Link>
  );
}
