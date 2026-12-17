"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MotionConfig, motion } from "motion/react";
import { ArrowLeft, House, LoaderCircle, Lock, LogOut } from "lucide-react";
import { Brand, initials, roleLabel } from "@/components/shell/shell-parts";
import { Button } from "@/components/ui/button";
import { forbiddenCopy } from "@/lib/access";
import { call } from "@/lib/api/call";
import { api } from "@/lib/api/client";
import { fadeUp, stagger } from "@/lib/motion";
import { useApiData } from "@/lib/use-api-data";

/**
 * Bento 403 (design.md § Remi Bento): khối mực có mã lỗi thật lớn (số 0 là ổ khóa trên nền chanh — khối chanh duy nhất của màn),
 * thẻ trắng nói vì sao + việc tiếp theo, ô pastel cho biết đang đăng nhập bằng tài khoản nào để đổi tài khoản nếu cần.
 */
export function ForbiddenView({ from }: { from: string }) {
  const router = useRouter();
  const me = useApiData(() => call(() => api.GET("/auth/me")));
  const [leaving, setLeaving] = useState(false);

  function goBack() {
    // Mở thẳng bằng thanh địa chỉ ở tab mới (không có trang trước) → về Tổng quan thay vì rời khỏi Remi.
    if (window.history.length > 1) router.back();
    else router.push("/");
  }

  async function switchAccount() {
    setLeaving(true);
    await call(() => api.POST("/auth/logout"));
    router.replace(from ? `/login?next=${encodeURIComponent(from)}` : "/login");
  }

  const user = me.data;
  const tenant = user?.currentTenant?.name;
  const copy = forbiddenCopy(from);

  return (
    <MotionConfig reducedMotion="user">
      <main className="flex flex-1 flex-col bg-canvas">
        <header className="px-4 py-5 sm:px-8">
          <Brand compact className="w-fit" />
        </header>

        <div className="flex flex-1 items-center justify-center px-4 pb-12 sm:px-8">
          <motion.div
            variants={stagger}
            initial="hidden"
            animate="show"
            className="grid w-full max-w-5xl gap-3 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
          >
            <motion.section
              variants={fadeUp}
              className="flex min-h-60 flex-col justify-between gap-8 rounded-[26px] bg-ink p-6 text-ink-foreground sm:p-8 md:min-h-[26rem]"
            >
              <span className="inline-flex w-fit items-center gap-2 rounded-full bg-ink-foreground/10 px-3 py-1.5 text-[11px] font-semibold tracking-[0.08em] uppercase">
                <span aria-hidden className="size-2 rounded-full bg-destructive" />
                Mã lỗi 403
              </span>
              <p aria-hidden className="num-display flex items-center gap-[0.05em] text-[112px] sm:text-[148px]">
                <span>4</span>
                <span className="inline-flex size-[0.7em] items-center justify-center rounded-full bg-lime text-lime-foreground">
                  <Lock className="size-[0.32em]" strokeWidth={2.25} />
                </span>
                <span>3</span>
              </p>
              <p className="max-w-xs text-sm leading-relaxed text-ink-muted">
                Đã khóa với tài khoản đang đăng nhập. Không có dữ liệu nào được mở ra hay thay đổi.
              </p>
            </motion.section>

            <div className="flex min-w-0 flex-col gap-3">
              <motion.section variants={fadeUp} className="surface flex flex-1 flex-col gap-6 p-6 sm:p-8">
                <div className="flex flex-col gap-3">
                  <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Không có quyền truy cập</p>
                  <h1 className="font-display text-[28px] leading-tight font-semibold tracking-[-0.02em] text-balance sm:text-[32px]">
                    Bạn không có quyền vào trang này
                  </h1>
                  <p className="max-w-prose text-[15px] leading-relaxed text-muted-foreground">
                    {copy.area ? (
                      <>
                        Phần <strong className="font-semibold text-foreground">{copy.area}</strong> {copy.rest}
                      </>
                    ) : (
                      copy.rest
                    )}
                  </p>
                </div>

                {from && (
                  <dl className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    <dt className="text-muted-foreground">Trang bạn vừa mở:</dt>
                    <dd>
                      <code className="rounded-md bg-muted px-2 py-1 font-mono text-[13px] [overflow-wrap:anywhere]">{from}</code>
                    </dd>
                  </dl>
                )}

                <div className="mt-auto flex flex-col gap-2 sm:flex-row">
                  <Button asChild size="lg" className="h-11 px-5">
                    <Link href="/">
                      <House aria-hidden />
                      Về Tổng quan
                    </Link>
                  </Button>
                  <Button variant="outline" size="lg" className="h-11 px-5" onClick={goBack}>
                    <ArrowLeft aria-hidden />
                    Quay lại trang trước
                  </Button>
                </div>
              </motion.section>

              <motion.section
                variants={fadeUp}
                aria-labelledby="forbidden-account"
                aria-busy={me.loading}
                className="flex flex-col gap-4 rounded-2xl bg-tint-sky p-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-semibold text-ink-foreground">
                    {user ? initials(user.name) : <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />}
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <p id="forbidden-account" className="text-xs text-foreground/70">
                      Bạn đang đăng nhập
                    </p>
                    {user ? (
                      <>
                        <p className="font-semibold [overflow-wrap:anywhere]">{user.name}</p>
                        <p className="text-sm text-foreground/75 [overflow-wrap:anywhere]">{user.email}</p>
                        <p className="text-sm text-foreground/75">{[roleLabel(user), tenant].filter(Boolean).join(" · ")}</p>
                      </>
                    ) : (
                      <p className="text-sm text-foreground/75">{me.loading ? "Đang tải..." : "Không đọc được tài khoản. Hãy đăng nhập lại."}</p>
                    )}
                  </div>
                </div>
                <Button variant="outline" className="h-11 px-4 sm:w-fit" onClick={() => void switchAccount()} disabled={leaving}>
                  {leaving ? <LoaderCircle className="animate-spin motion-reduce:animate-none" aria-hidden /> : <LogOut aria-hidden />}
                  Đăng nhập tài khoản khác
                </Button>
              </motion.section>
            </div>
          </motion.div>
        </div>
      </main>
    </MotionConfig>
  );
}
