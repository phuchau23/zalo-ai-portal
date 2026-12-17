import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { PackagesPage } from "./packages-page";

export const metadata: Metadata = { title: "Gói liệu trình — Remi" };

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={Layers}
        title="Gói liệu trình"
        description="Khách nào đang có gói, còn mấy buổi, hạn đến bao giờ, lần cuối đến khi nào. Mời khách sắp hết buổi mua tiếp, nhắc khách sắp hết hạn đến dùng nốt."
        help={
          <ul>
            <li>
              Gói hiện ở đây ngay khi khách <strong>trả tiền lần đầu</strong> cho hóa đơn bán gói — đặt cọc / trả góp cũng có gói và dùng buổi được ngay. Mỗi
              lần khách đến làm, hệ thống trừ 1 buổi.
            </li>
            <li>
              Gói khách chưa trả đủ ghi <strong>Còn nợ</strong> (đã thu bao nhiêu / tổng hóa đơn); bấm ô <strong>Còn nợ</strong> để xem hết, nút{" "}
              <strong>Thu tiếp</strong> mở thẳng hóa đơn để thu phần còn lại.
            </li>
            <li>
              Bấm các ô <strong>Sắp hết buổi</strong> (còn 2 buổi trở xuống) và <strong>Sắp hết hạn</strong> (trong 30 ngày tới) để xem khách nên liên hệ.
            </li>
            <li>
              Bấm một dòng để mở hồ sơ khách (gia hạn, bảo lưu, chuyển nhượng gói, xem từng buổi đã dùng); nút <strong>Đặt lịch</strong> mở sẵn hộp đặt lịch cho
              khách đó.
            </li>
          </ul>
        }
      />
      <PackagesPage />
    </div>
  );
}
