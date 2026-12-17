"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookOpenText, FileStack, FileUp, History, Search, Table2, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSession } from "@/components/session/session-provider";
import { knowledgeHref, type MedicalReviewFilter } from "@/lib/medical-review";
import { DocumentsTab } from "./documents-tab";
import { DownloadButtons } from "./download-buttons";
import { HistoryTab } from "./history-tab";
import { ImportTab } from "./import-tab";
import { ItemsTab } from "./items-tab";
import { MedicalReviewBanner } from "./medical-review";
import { SearchTab } from "./search-tab";
import { StatusBar, useKnowledgeStatus } from "./status-bar";

export type KnowledgeTab = "items" | "import" | "history" | "documents" | "search";

const tabs: Record<KnowledgeTab, { label: string; icon: LucideIcon }> = {
  items: { label: "Dữ liệu", icon: Table2 },
  import: { label: "Nhập file", icon: FileUp },
  history: { label: "Lịch sử nhập", icon: History },
  documents: { label: "Tài liệu tham khảo", icon: FileStack },
  search: { label: "Thử tìm kiếm", icon: Search },
};

export function KnowledgePage({ initialTab, initialReview }: { initialTab: KnowledgeTab; initialReview: MedicalReviewFilter }) {
  const router = useRouter();
  const { me } = useSession();
  const canEdit = me.currentTenant?.role === "owner";
  const [tab, setTab] = useState<KnowledgeTab>(initialTab);
  // Bộ lọc duyệt chuyên môn của tab Dữ liệu nằm ở đây (không trong ItemsTab) để thông báo đầu trang đặt được, và giữ trên đường dẫn.
  const [review, setReview] = useState<MedicalReviewFilter>(initialReview);
  const status = useKnowledgeStatus();
  const medical = status.data?.medicalReview;
  // undefined = đang tải trạng thái: chưa hiện phần duyệt chuyên môn, nhưng vẫn giữ bộ lọc lấy từ đường dẫn.
  const reviewEnabled = medical?.enabled;

  function go(nextTab: KnowledgeTab, nextReview: MedicalReviewFilter) {
    setTab(nextTab);
    setReview(nextReview);
    router.replace(knowledgeHref(nextTab, nextReview), { scroll: false });
  }

  function changeTab(value: string) {
    go(value as KnowledgeTab, review);
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={BookOpenText}
        tone="ai"
        title="Kho kiến thức"
        description="Dữ liệu bot dùng để trả lời khách: bảng giá, dịch vụ, câu hỏi thường gặp, chính sách. Bot chỉ trả lời theo dữ liệu ở đây."
        help={
          <ol>
            <li>
              Tải <strong>file mẫu Excel</strong>, điền dịch vụ, gói, câu hỏi thường gặp (mỗi dòng có Mã riêng).
            </li>
            <li>
              Bấm <strong>Nhập file</strong>: hệ thống so sánh với dữ liệu đang có, bạn xem từng thay đổi rồi mới <strong>Áp dụng</strong>.
            </li>
            <li>
              Tài liệu tự do (PDF, Word) nạp ở tab <strong>Tài liệu</strong>; dùng tab <strong>Thử tìm kiếm</strong> để xem bot tìm ra đoạn nào.
            </li>
            {reviewEnabled && (
              <li>
                Thông tin sức khỏe chỉ được bot dùng khi mục đã bật <strong>Đã duyệt chuyên môn</strong>. Đổi nội dung sức khỏe thì cần duyệt lại.
              </li>
            )}
          </ol>
        }
        actions={
          <>
            <DownloadButtons showTemplate={false} />
            {canEdit && tab !== "import" && (
              <Button onClick={() => changeTab("import")}>
                <FileUp aria-hidden />
                Nhập file
              </Button>
            )}
          </>
        }
      />

      {tab !== "import" && (
        <MedicalReviewBanner
          summary={medical}
          onOpen={(target) => go(target, target === "items" ? "stale" : review)}
          hidden={tab === "items" && review === "stale" ? ["items"] : tab === "documents" ? ["documents"] : []}
        />
      )}

      <StatusBar data={status.data} />

      <Tabs value={tab} onValueChange={changeTab} className="gap-0">
        <div className="-mx-1 overflow-x-auto px-1 pt-1 pb-2 [scrollbar-width:none]">
          <TabsList variant="pill">
            {(Object.keys(tabs) as KnowledgeTab[]).map((key) => {
              const Icon = tabs[key].icon;
              return (
                <TabsTrigger key={key} value={key}>
                  <Icon aria-hidden />
                  {tabs[key].label}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>
        <TabsContent value="items" className="pt-3">
          <ItemsTab
            canEdit={canEdit}
            onImport={() => changeTab("import")}
            reviewEnabled={reviewEnabled}
            review={review}
            onReviewChange={(value) => go("items", value)}
            onReviewChanged={status.reload}
          />
        </TabsContent>
        <TabsContent value="import" className="pt-3">
          <ImportTab canEdit={canEdit} />
        </TabsContent>
        <TabsContent value="history" className="pt-3">
          <HistoryTab />
        </TabsContent>
        <TabsContent value="documents" className="pt-3">
          <DocumentsTab canEdit={canEdit} reviewEnabled={reviewEnabled} onReviewChanged={status.reload} />
        </TabsContent>
        <TabsContent value="search" className="pt-3">
          <SearchTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
