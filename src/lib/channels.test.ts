import { describe, expect, it } from "vitest";
import { channelLabel, clockTime, conversationChannelText, deliveryFailureText, isBotPaused } from "./channels";

describe("channelLabel", () => {
  it("names every channel without leaking raw codes", () => {
    expect(channelLabel("zalo")).toBe("Zalo OA");
    expect(channelLabel("zalopersonal")).toBe("Zalo cá nhân");
    expect(channelLabel("webchat")).toBe("Web");
    expect(channelLabel("phone")).toBe("Chỉ có SĐT");
    expect(channelLabel("messenger")).toBe("Kênh khác");
  });

  it("adds the connection name for Zalo channels only", () => {
    expect(channelLabel("zalopersonal", "Spa Hoa")).toBe("Zalo cá nhân · Spa Hoa");
    expect(channelLabel("zalo", " Nha khoa An ")).toBe("Zalo OA · Nha khoa An");
    expect(channelLabel("zalopersonal", "  ")).toBe("Zalo cá nhân");
    expect(channelLabel("webchat", "x")).toBe("Web");
  });
});

describe("conversationChannelText", () => {
  it("describes where the customer wrote from", () => {
    expect(conversationChannelText({ channel: "zalopersonal", isTest: false, connectionName: "Spa Hoa" })).toBe("Khách nhắn qua Zalo cá nhân · Spa Hoa");
    expect(conversationChannelText({ channel: "zalo", isTest: false })).toBe("Khách nhắn qua Zalo OA");
    expect(conversationChannelText({ channel: "webchat", isTest: false })).toBe("Khách nhắn qua web");
    expect(conversationChannelText({ channel: "phone", isTest: false })).toBe("Khách chỉ có số điện thoại");
    expect(conversationChannelText({ channel: "zalopersonal", isTest: true })).toBe("Khách chat thử");
    expect(conversationChannelText({ channel: "other", isTest: false })).toBe("Khách nhắn qua kênh khác");
  });
});

describe("deliveryFailureText", () => {
  it("explains personal Zalo send errors in plain words", () => {
    expect(deliveryFailureText("zp:disconnected")).toContain("Nick Zalo cá nhân đang mất kết nối");
    expect(deliveryFailureText("zp:rejected")).toContain("Zalo từ chối tin");
    expect(deliveryFailureText("zp:send_limit")).toBe("Không gửi được · Đã đủ số tin hôm nay");
    expect(deliveryFailureText("zp:blocked_stranger")).toContain("Zalo từ chối tin");
  });

  it("keeps other codes as before", () => {
    expect(deliveryFailureText("zalo:-213")).toBe("Không gửi được (zalo:-213)");
    expect(deliveryFailureText(null)).toBe("Không gửi được");
  });
});

describe("isBotPaused", () => {
  const now = Date.parse("2026-11-12T08:00:00Z");

  it("is true only while the pause is in the future", () => {
    expect(isBotPaused("2026-11-12T08:30:00Z", now)).toBe(true);
    expect(isBotPaused("2026-11-12T07:59:00Z", now)).toBe(false);
    expect(isBotPaused(null, now)).toBe(false);
    expect(isBotPaused("garbage", now)).toBe(false);
  });
});

describe("clockTime", () => {
  it("formats in Vietnam time", () => {
    expect(clockTime("2026-11-12T08:05:00Z")).toBe("15:05");
  });
});
