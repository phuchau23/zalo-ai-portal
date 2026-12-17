import { describe, expect, it } from "vitest";
import {
  batchItemLabel,
  bulkResultText,
  callAttemptsText,
  callContext,
  callReasonOf,
  callResultText,
  countByState,
  countPhoneLines,
  etaText,
  groupSkipped,
  isActiveOutreach,
  lastActivity,
  longQueueWarning,
  originShort,
  outreachOrigins,
  outreachStateOf,
  outreachStates,
  skipReasonLabel,
  targetHref,
  targetName,
} from "./zalo-outreach";

describe("outreach state labels", () => {
  it("covers every state from the API", () => {
    const states = ["queued", "nozalo", "invited", "friend", "messaged", "replied", "converted", "cold", "declined", "expired", "noreply", "stopped", "failed", "archived"];
    expect(outreachStates.map((s) => s.value)).toEqual(states);
    expect(outreachStateOf("queued").label).toBe("Chờ tới lượt");
    expect(outreachStateOf("nozalo").label).toBe("Không có Zalo – gọi điện");
    expect(outreachStateOf("messaged").label).toBe("Đã nhắn, chờ trả lời");
    expect(outreachStateOf("replied").label).toBe("Đang tư vấn");
    expect(outreachStateOf("noreply").label).toBe("Cần gọi điện");
    expect(outreachStateOf("cold").label).toBe("Đã nguội – gọi điện");
    expect(outreachStateOf("converted").label).toBe("Đã thành khách");
    expect(outreachStateOf("weird").label).toBe("Không rõ");
  });

  it("knows which states can still be stopped", () => {
    expect(isActiveOutreach("messaged")).toBe(true);
    expect(isActiveOutreach("replied")).toBe(false);
  });
});

describe("paste box", () => {
  it("translates skip reasons", () => {
    expect(skipReasonLabel("invalid")).toBe("Sai định dạng số điện thoại");
    expect(skipReasonLabel("opted_out")).toBe("Khách đã từ chối nhận tin");
    expect(skipReasonLabel("already_chatting")).toContain("đang nhắn");
    expect(skipReasonLabel("already_queued")).toContain("Đang được chăm sóc");
    expect(skipReasonLabel("new_reason")).toBe("Bỏ qua");
  });

  it("groups skipped numbers by reason in a fixed order", () => {
    const groups = groupSkipped([
      { phone: "0912***678", reason: "already_queued" },
      { phone: "abc", reason: "invalid" },
      { phone: "0987***321", reason: "already_queued" },
    ]);
    expect(groups.map((g) => g.reason)).toEqual(["invalid", "already_queued"]);
    expect(groups[1].phones).toEqual(["0912***678", "0987***321"]);
  });

  it("counts non-empty lines", () => {
    expect(countPhoneLines("0912345678, chị Hoa\n\n  \r\n0987654321\r0901111222")).toBe(3);
    expect(countPhoneLines("")).toBe(0);
  });

  it("writes the ETA sentence", () => {
    expect(etaText(15)).toBe("Dự kiến xong trong khoảng 15 ngày (chạy dần để giữ nick an toàn)");
    expect(etaText(0)).toBe("Hàng đợi đã trống.");
  });

  it("labels origins", () => {
    expect(outreachOrigins.map((o) => o.label)).toEqual(["Khách giới thiệu người quen", "Đã hỏi, để lại thông tin", "Khách cũ đã dùng dịch vụ"]);
    expect(originShort("referral")).toBe("Khách giới thiệu");
    expect(originShort(null)).toBeNull();
  });
});

describe("tracking list", () => {
  const base = {
    id: "t1",
    contactId: "c1",
    name: null,
    phoneMasked: "0912***678",
    conversationId: null,
    repliedAt: null,
    firstMessageAt: null,
    friendRequestSentAt: null,
    updatedAt: "2026-11-10T00:00:00Z",
  };

  it("opens the inbox when there is a conversation, else the profile", () => {
    expect(targetHref(base)).toBe("/customers/c1");
    expect(targetHref({ ...base, conversationId: "v1" })).toBe("/inbox?c=v1");
  });

  it("falls back to the masked phone for the name", () => {
    expect(targetName(base)).toBe("0912***678");
    expect(targetName({ ...base, name: " Chị Hoa " })).toBe("Chị Hoa");
  });

  it("picks the latest activity", () => {
    expect(lastActivity(base)).toEqual({ at: "2026-11-10T00:00:00Z", label: "Cập nhật" });
    expect(lastActivity({ ...base, friendRequestSentAt: "2026-11-11T00:00:00Z", firstMessageAt: "2026-11-12T00:00:00Z" }).label).toBe("Đã nhắn");
    expect(lastActivity({ ...base, firstMessageAt: "2026-11-12T00:00:00Z", repliedAt: "2026-11-12T05:00:00Z" }).label).toBe("Khách trả lời");
  });

  it("labels a batch with time (Vietnam), source, referrer and accepted count", () => {
    const b = { createdAt: "2026-11-13T02:40:00Z", origin: "referral", referrerName: " chị Lan ", acceptedCount: 25 };
    expect(batchItemLabel(b)).toBe("13/11 09:40 · Khách giới thiệu (chị Lan) · 25 số");
    expect(batchItemLabel({ ...b, origin: "customer", referrerName: null })).toBe("13/11 09:40 · Khách cũ · 25 số");
    expect(batchItemLabel({ ...b, origin: "other" })).toBe("13/11 09:40 · Giới thiệu bởi chị Lan · 25 số");
    expect(batchItemLabel({ ...b, origin: "other", referrerName: null, acceptedCount: 0 })).toBe("13/11 09:40 · 0 số");
  });

  it("explains how many people a bulk action actually changed", () => {
    expect(bulkResultText({ kind: "assign", staffName: "Lan" }, 5, 5)).toBe("Đã giao 5 người cho Lan.");
    expect(bulkResultText({ kind: "assign", staffName: "Lan" }, 3, 5)).toBe("Đã giao 3 người cho Lan. 2 người đã do Lan phụ trách sẵn.");
    expect(bulkResultText({ kind: "assign", staffName: "Lan" }, 0, 4)).toContain("không cần đổi");
    expect(bulkResultText({ kind: "stop" }, 4, 4)).toBe("Đã dừng chăm sóc 4 người.");
    expect(bulkResultText({ kind: "stop" }, 2, 5)).toBe("Đã dừng chăm sóc 2 người. 3 người khác đã xong hoặc đã dừng trước đó.");
    expect(bulkResultText({ kind: "stop" }, 0, 2)).toContain("Không có ai cần dừng");
    expect(bulkResultText({ kind: "move", nickName: "Lan" }, 4, 4)).toBe("Đã chuyển 4 người sang nick Lan.");
    expect(bulkResultText({ kind: "move", nickName: "Lan" }, 1, 3)).toBe(
      "Đã chuyển 1 người sang nick Lan. 2 người còn lại đã được liên hệ (hoặc ở sẵn nick này) nên giữ nguyên.",
    );
    expect(bulkResultText({ kind: "move", nickName: "Lan" }, 0, 2)).toContain("Không ai được chuyển");
  });

  it("counts by state", () => {
    expect(countByState([{ state: "queued" }, { state: "queued" }, { state: "replied" }])).toEqual({ queued: 2, replied: 1 });
  });
});

describe("call list (2026-11-25)", () => {
  const base = { lastCustomerText: null, lastCustomerMessageAt: null, firstMessageAt: null, friendRequestSentAt: null };

  it("explains why each person needs a call", () => {
    expect(callContext({ ...base, reason: "cold", lastCustomerText: "gói cổ vai gáy bao nhiêu em", lastCustomerMessageAt: "2026-11-10T03:00:00Z" })).toBe(
      "Khách từng hỏi: “gói cổ vai gáy bao nhiêu em” · nhắn lần cuối 10/11",
    );
    expect(callContext({ ...base, reason: "noreply", firstMessageAt: "2026-11-23T02:00:00Z", friendRequestSentAt: "2026-11-23T02:05:00Z" })).toBe(
      "Đã nhắn chào 23/11 · đã mời kết bạn · khách chưa trả lời",
    );
    expect(callContext({ ...base, reason: "nozalo" })).toBe("Không tìm thấy Zalo theo số này — chỉ gọi điện được");
    expect(callReasonOf("cold").label).toBe("Từng tư vấn – đã nguội");
    expect(callReasonOf("weird").label).toBe("Cần gọi");
  });

  it("counts call attempts and words the result", () => {
    expect(callAttemptsText({ callAttempts: 0, lastCallAt: null })).toBeNull();
    expect(callAttemptsText({ callAttempts: 2, lastCallAt: "2026-11-26T02:30:00Z" })).toBe("Đã gọi 2 lần · lần cuối 26/11 09:30");
    expect(callResultText("Chị Lan", "interested")).toContain("Đang tư vấn");
    expect(callResultText("Chị Lan", "not_interested")).toContain("không nhắn chủ động");
    expect(callResultText("Chị Lan", "no_answer")).toContain("gọi lại");
  });

  it("warns when the queue is longer than two weeks", () => {
    expect(longQueueWarning(14)).toBeNull();
    expect(longQueueWarning(28)).toContain("28 ngày");
  });

  it("tells when a recently contacted number can be pasted again", () => {
    const groups = groupSkipped([
      { phone: "0912***678", reason: "contacted_recently", retryAfter: "2027-02-25T03:00:00Z" },
      { phone: "0987***321", reason: "contacted_recently", retryAfter: "2027-02-20T03:00:00Z" },
      { phone: "0901***111", reason: "contacted_twice" },
    ]);
    expect(groups.map((g) => g.reason)).toEqual(["contacted_recently", "contacted_twice"]);
    expect(groups[0].retryNote).toBe("dán lại được từ 20/02");
    expect(groups[1].retryNote).toBeNull();
    expect(groups[1].label).toContain("2 lần");
  });
});
