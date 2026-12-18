import type { Metadata } from "next";
import { PageHeader } from "@/components/common/page-header";
import { ChannelsPage } from "./channels-page";

export const metadata: Metadata = { title: "Zalo OA — Remi" };

export default async function Page({ searchParams }: PageProps<"/channels">) {
  const { connected, error } = await searchParams;
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Zalo OA"
        description="Zalo Official Account của tiệm: bot trả lời khách nhắn vào OA 24/7. Nick Zalo cá nhân nằm ở trang Zalo cá nhân."
        help={
          <ol>
            <li>Mỗi thẻ là một Zalo OA đã kết nối. Góc trên bên phải là trạng thái; nút xanh chanh là việc nên làm tiếp theo.</li>
            <li>
              Bấm <strong>Kết nối Zalo OA</strong> rồi đăng nhập bằng tài khoản quản trị OA trên trang của Zalo. Hệ thống không bao giờ hỏi mật khẩu
              Zalo.
            </li>
            <li>
              Nút <strong>⋯</strong> trên thẻ: ngắt kết nối. Ngắt rồi, tin cũ vẫn còn trong Hộp thư.
            </li>
            <li>&quot;Khách hôm nay&quot; là số khách có tin qua lại với OA đó trong ngày; các cột nhỏ là 7 ngày gần nhất.</li>
            <li>
              Nick Zalo cá nhân (quét mã QR, bot tự nhắn khách theo số điện thoại) có trang riêng: menu <strong>Kênh Zalo → Zalo cá nhân</strong>.
            </li>
          </ol>
        }
      />
      <ChannelsPage connected={typeof connected === "string" ? connected : undefined} error={typeof error === "string" ? error : undefined} />
    </div>
  );
}
