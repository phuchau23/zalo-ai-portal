import { describe, expect, it } from "vitest";
import { livePolicyFor, parseTopics } from "./topics";

describe("livePolicyFor", () => {
  it("chọn nhóm theo trang, trang con theo trang cha", () => {
    expect(livePolicyFor("/catalog").topics).toContain("catalog");
    expect(livePolicyFor("/customers/0191-abc").topics).toContain("customers");
    expect(livePolicyFor("/inventory").topics).toEqual(["inventory", "catalog", "settings"]);
  });

  it("Tổng quan chỉ khớp đúng '/', trang nặng có khoảng tối thiểu", () => {
    expect(livePolicyFor("/").topics).toContain("appointments");
    expect(livePolicyFor("/").minIntervalMs).toBe(5_000);
    expect(livePolicyFor("/reports").minIntervalMs).toBe(15_000);
  });

  it("form cài đặt không tự tải lại (không ghi đè chữ đang gõ), danh sách trong cài đặt thì có", () => {
    expect(livePolicyFor("/settings").topics).toEqual([]);
    expect(livePolicyFor("/settings/booking").topics).toEqual([]);
    expect(livePolicyFor("/settings/branches").topics).toEqual(["settings"]);
    expect(livePolicyFor("/settings/team").topics).toEqual(["staff"]);
    expect(livePolicyFor("/account").topics).toEqual([]);
  });

  it("không nhầm tiền tố: /salesman không phải /sales", () => {
    expect(livePolicyFor("/salesman").topics).toEqual([]);
    expect(livePolicyFor(null).topics).toEqual([]);
  });
});

describe("parseTopics", () => {
  it("đọc tín hiệu hợp lệ, bỏ qua tín hiệu hỏng", () => {
    expect(parseTopics('{"topics":["catalog","inventory"]}')).toEqual(["catalog", "inventory"]);
    expect(parseTopics('{"topics":["sales",1,null]}')).toEqual(["sales"]);
    expect(parseTopics("{}")).toEqual([]);
    expect(parseTopics("không phải json")).toEqual([]);
  });
});
