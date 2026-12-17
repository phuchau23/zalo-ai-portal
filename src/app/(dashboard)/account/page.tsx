import type { Metadata } from "next";
import { UserRound } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { AppearancePicker } from "./appearance-picker";
import { ChangePasswordForm } from "./change-password-form";

export const metadata: Metadata = { title: "Tài khoản — Remi" };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={UserRound}
        title="Tài khoản của bạn"
        description="Đổi mật khẩu đăng nhập và chọn kiểu giao diện cho riêng bạn. Đổi mật khẩu xong, các máy khác đang đăng nhập tài khoản này sẽ bị đăng xuất."
      />
      <ChangePasswordForm />
      <AppearancePicker />
    </div>
  );
}
