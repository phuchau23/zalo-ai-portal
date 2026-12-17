import { describe, expect, it } from "vitest";
import { noTenantNotice, remiZalo } from "./support";

describe("remiZalo", () => {
  it("opens a Zalo chat with the same number it shows", () => {
    expect(remiZalo.url).toBe(`https://zalo.me/${remiZalo.phone}`);
    expect(remiZalo.display.replaceAll(" ", "")).toBe(remiZalo.phone);
  });
});

describe("noTenantNotice", () => {
  it("explains an account with no business at all", () => {
    const notice = noTenantNotice([]);
    expect(notice.kind).toBe("none");
    expect(notice.title).toBe("Chưa có doanh nghiệp đang hoạt động");
  });

  it("names the locked business and tells the owner to message Remi to renew", () => {
    const notice = noTenantNotice([{ name: "Spa Hoa", role: "owner", isActive: false }]);
    expect(notice.kind).toBe("locked");
    expect(notice.title).toBe("Doanh nghiệp đang tạm khóa");
    expect(notice.description).toContain("Doanh nghiệp “Spa Hoa” đang tạm khóa nên bot đã ngừng trả lời khách");
    expect(notice.description).toContain("Nhắn Zalo cho Remi để gia hạn");
  });

  it("sends staff to their owner first", () => {
    const notice = noTenantNotice([{ name: "Spa Hoa", role: "staff", isActive: false }]);
    expect(notice.description).toBe("Doanh nghiệp “Spa Hoa” đang tạm khóa. Báo chủ doanh nghiệp để gia hạn, hoặc nhắn Zalo cho Remi.");
  });

  it("counts several locked businesses instead of naming one", () => {
    const notice = noTenantNotice([
      { name: "Spa Hoa", role: "staff", isActive: false },
      { name: "Nha khoa Mai", role: "owner", isActive: false },
    ]);
    expect(notice.description).toMatch(/^2 doanh nghiệp của bạn đang tạm khóa nên bot/);
  });
});
