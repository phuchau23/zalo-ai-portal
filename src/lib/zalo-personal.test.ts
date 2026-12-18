import { describe, expect, it } from "vitest";
import type { ChannelConnection } from "@/lib/api/client";
import {
  customerDays,
  isTerminalLogin,
  loginCopy,
  loginStateFromPoll,
  nickInitials,
  nickStatus,
  parsePauseMinutes,
  peerActions,
  peerDecisionText,
  peerName,
  personalSlots,
  qrImageSrc,
  toLoginState,
} from "./zalo-personal";

function nick(status: string, listenerState: string, lastError: string | null = null): ChannelConnection {
  return {
    id: crypto.randomUUID(),
    channel: "zalopersonal",
    externalId: "uid-1",
    name: "Spa Hoa",
    status,
    lastError,
    accessTokenExpiresAt: null,
    refreshTokenExpiresAt: null,
    createdAt: "2026-11-12T08:00:00Z",
    personal: {
      listenerState,
      lastStateCode: null,
      listenerStateChangedAt: null,
      lastSeenAt: null,
      treatFriendsAsCustomers: false,
      staffPauseMinutes: 30,
      pendingPeers: 0,
      pacingMode: "safe",
      autoBrake: true,
      outreachLevel: "normal",
      proxy: "none",
    },
  };
}

function oa(status = "active"): ChannelConnection {
  return { ...nick(status, "connected"), channel: "zalo", personal: null };
}

describe("nickStatus", () => {
  it("is running only when active and the listener is connected", () => {
    const s = nickStatus(nick("active", "connected"));
    expect(s.key).toBe("running");
    expect(s.settled).toBe(true);
    expect(s.action).toBeNull();
  });

  it("shows transient states without asking the owner to act", () => {
    expect(nickStatus(nick("active", "starting")).key).toBe("starting");
    expect(nickStatus(nick("active", "reconnecting")).key).toBe("reconnecting");
    expect(nickStatus(nick("active", "stale"))).toMatchObject({ key: "stale", action: null });
    expect(nickStatus(nick("active", "stale")).hint).toContain("không cần làm gì");
    expect(nickStatus(nick("active", "stopped")).key).toBe("stopped");
    expect(nickStatus(nick("active", "weird")).key).toBe("starting");
  });

  it("explains Zalo Web opened elsewhere and offers reconnect", () => {
    const s = nickStatus(nick("disconnected", "openedelsewhere", "zp:opened_elsewhere"));
    expect(s.key).toBe("opened_elsewhere");
    expect(s.action).toBe("reconnect");
    expect(s.hint).toContain("đóng Zalo Web");
    expect(nickStatus(nick("disconnected", "stopped", "zp:opened_elsewhere")).key).toBe("opened_elsewhere");
  });

  it("asks for a new QR scan when the session expired", () => {
    expect(nickStatus(nick("needsreauth", "sessionexpired", "zp:session_expired"))).toMatchObject({ key: "session_expired", action: "rescan" });
    expect(nickStatus(nick("needsreauth", "stopped")).action).toBe("rescan");
  });

  it("reports proxy failures as Remi's side", () => {
    const s = nickStatus(nick("disconnected", "proxyfailing", "zp:proxy_failing"));
    expect(s.key).toBe("proxy_failing");
    expect(s.hint).toContain("Remi đang xử lý");
  });

  it("falls back to a plain disconnected state", () => {
    expect(nickStatus(nick("disconnected", "stopped"))).toMatchObject({ key: "disconnected", action: "reconnect" });
  });

  it("treats a missing personal block as still starting", () => {
    expect(nickStatus({ ...nick("active", "connected"), personal: null }).key).toBe("starting");
  });
});

describe("personalSlots", () => {
  it("counts personal nicks against the limit", () => {
    expect(personalSlots({ connections: [nick("active", "connected"), oa()], personalMaxAccounts: 2 })).toEqual({ used: 1, max: 2, full: false });
    expect(personalSlots({ connections: [nick("active", "connected")], personalMaxAccounts: 1 }).full).toBe(true);
    expect(personalSlots({ connections: [], personalMaxAccounts: 0 }).full).toBe(true);
  });
});

describe("login session", () => {
  it("normalizes states and detects terminal ones", () => {
    expect(toLoginState("qr")).toBe("qr");
    expect(toLoginState("something_new")).toBe("error");
    expect(isTerminalLogin("scanned")).toBe(false);
    expect(isTerminalLogin("starting")).toBe(false);
    for (const s of ["success", "expired", "declined", "error"] as const) expect(isTerminalLogin(s)).toBe(true);
  });

  it("maps poll results: 404 means the session is gone, other errors keep polling", () => {
    expect(loginStateFromPoll({ ok: true, state: "scanned" })).toBe("scanned");
    expect(loginStateFromPoll({ ok: false, status: 404 })).toBe("expired");
    expect(loginStateFromPoll({ ok: false, status: 0 })).toBeNull();
    expect(loginStateFromPoll({ ok: false, status: 503 })).toBeNull();
  });

  it("builds a safe image source for the QR", () => {
    expect(qrImageSrc("iVBORw0KGgo=")).toBe("data:image/png;base64,iVBORw0KGgo=");
    expect(qrImageSrc("iVBO\nRw0K")).toBe("data:image/png;base64,iVBORw0K");
    expect(qrImageSrc("javascript:alert(1)")).toBeNull();
    expect(qrImageSrc(null)).toBeNull();
    expect(qrImageSrc("")).toBeNull();
  });

  it("shows the server error text when there is one", () => {
    expect(loginCopy("error", "Nick Zalo này đang kết nối với một doanh nghiệp khác.").text).toContain("doanh nghiệp khác");
    expect(loginCopy("error", null).text).toContain("thử lại");
    expect(loginCopy("scanned").title).toContain("xác nhận trên điện thoại");
    expect(loginCopy("expired").title).toBe("Mã đã hết hạn");
  });
});

describe("parsePauseMinutes", () => {
  it("accepts whole minutes from 0 to 1440", () => {
    expect(parsePauseMinutes("30")).toEqual({ ok: true, value: 30 });
    expect(parsePauseMinutes(" 0 ")).toEqual({ ok: true, value: 0 });
    expect(parsePauseMinutes("1440")).toEqual({ ok: true, value: 1440 });
  });

  it("rejects empty, non-integer and too large values", () => {
    expect(parsePauseMinutes("").ok).toBe(false);
    expect(parsePauseMinutes("2.5").ok).toBe(false);
    expect(parsePauseMinutes("-1").ok).toBe(false);
    expect(parsePauseMinutes("1441")).toEqual({ ok: false, error: "Tối đa 1440 phút (1 ngày)." });
  });
});

describe("peers", () => {
  it("offers the right actions per tab", () => {
    expect(peerActions("pending")).toEqual(["customer", "private"]);
    expect(peerActions("customer")).toEqual(["private"]);
    expect(peerActions("private")).toEqual(["customer"]);
  });

  it("falls back to the Zalo uid when there is no name", () => {
    expect(peerName({ displayName: " Lan ", externalUserId: "u1" })).toBe("Lan");
    expect(peerName({ displayName: null, externalUserId: "u1" })).toBe("u1");
  });

  it("confirms decisions in plain words", () => {
    expect(peerDecisionText("Lan", "customer")).toContain("là khách");
    expect(peerDecisionText("Lan", "private")).toContain("riêng tư");
  });
});

describe("customerDays (thẻ nick)", () => {
  // Thứ Sáu 13/11/2026.
  const friday = new Date(2026, 10, 13, 14, 0);

  it("today is the last value, bars scale to the busiest day, weekday labels count back from today", () => {
    const d = customerDays([0, 1, 0, 3, 0, 6, 2], friday);
    expect(d.today).toBe(2);
    expect(d.peak).toBe(6);
    expect(d.bars.map((b) => b.label)).toEqual(["T7", "CN", "T2", "T3", "T4", "T5", "Hôm nay"]);
    expect(d.bars[5].percent).toBe(100);
    expect(d.bars[6]).toMatchObject({ value: 2, percent: 33, isToday: true });
    expect(d.bars[0].percent).toBe(6); // 0 khách vẫn có vạch thấp
    expect(d.summary).toContain("Hôm nay 2");
  });

  it("missing or malformed data still draws 7 empty bars", () => {
    for (const daily of [null, undefined, [], [1, 2]]) {
      const d = customerDays(daily, friday);
      expect(d.today).toBe(0);
      expect(d.bars).toHaveLength(7);
      expect(d.bars.every((b) => b.value === 0 && b.percent === 6)).toBe(true);
    }
    expect(customerDays([-1, Number.NaN, 0, 0, 0, 0, 1.6], friday).bars.map((b) => b.value)).toEqual([0, 0, 0, 0, 0, 0, 2]);
  });
});

describe("nickInitials", () => {
  it("first + last word, upper case", () => {
    expect(nickInitials("Remi Hau")).toBe("RH");
    expect(nickInitials("  lan  ")).toBe("L");
    expect(nickInitials("Nguyễn Thị Ánh")).toBe("NÁ");
    expect(nickInitials("")).toBe("Z");
  });
});
