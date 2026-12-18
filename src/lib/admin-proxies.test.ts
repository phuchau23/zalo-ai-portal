import { describe, expect, it } from "vitest";
import { adminNickStatus, isCooling, proxyChoices, proxyStatusOf, proxyTestText, type AdminProxy } from "./admin-proxies";

const now = Date.parse("2026-11-13T00:00:00Z");

function proxy(id: string, patch: Partial<AdminProxy> = {}): AdminProxy {
  return {
    id,
    label: id,
    endpoint: "vn1.example:8000",
    country: "VN",
    exitIp: null,
    status: "active",
    failCount: 0,
    lastCheckedAt: null,
    lastError: null,
    coolingUntil: null,
    connectionId: null,
    nickName: null,
    tenantName: null,
    ...patch,
  };
}

describe("proxy status", () => {
  it("labels active, cooling, failing and retired", () => {
    expect(proxyStatusOf(proxy("a"), now).label).toBe("Hoạt động");
    expect(proxyStatusOf(proxy("a", { coolingUntil: "2026-11-15T00:00:00Z" }), now).label).toBe("Đang nghỉ");
    expect(proxyStatusOf(proxy("a", { coolingUntil: "2026-11-01T00:00:00Z" }), now).label).toBe("Hoạt động");
    expect(proxyStatusOf(proxy("a", { status: "failing" }), now).tone).toBe("destructive");
    expect(proxyStatusOf(proxy("a", { status: "retired" }), now).label).toBe("Ngừng dùng");
    expect(isCooling({ coolingUntil: null }, now)).toBe(false);
  });

  it("writes the test result", () => {
    expect(proxyTestText({ ok: true, exitIp: "1.2.3.4", latencyMs: 320, error: null })).toBe("Hoạt động · IP ra 1.2.3.4 · 320 ms");
    expect(proxyTestText({ ok: false, exitIp: null, latencyMs: null, error: "timeout" })).toBe("Không dùng được: timeout");
    expect(proxyTestText({ ok: false, exitIp: null, latencyMs: null, error: null })).toContain("không kết nối được");
  });
});

describe("proxyChoices", () => {
  it("offers free active proxies first and explains the others", () => {
    const list = [
      proxy("used", { connectionId: "other", nickName: "Spa B" }),
      proxy("free"),
      proxy("broken", { status: "failing" }),
      proxy("resting", { coolingUntil: "2026-11-20T00:00:00Z" }),
      proxy("mine", { connectionId: "n1" }),
      proxy("old", { status: "retired" }),
    ];
    const choices = proxyChoices(list, { connectionId: "n1", proxyId: "mine" }, now);
    expect(choices.map((c) => [c.proxy.id, c.disabledReason])).toEqual([
      ["free", null],
      ["broken", "đang lỗi"],
      ["mine", "đang dùng"],
      ["resting", "đang nghỉ"],
      ["used", "của Spa B"],
    ]);
  });
});

describe("adminNickStatus", () => {
  it("maps connection + listener state", () => {
    expect(adminNickStatus({ status: "active", listenerState: "connected" }).label).toBe("Đang chạy");
    expect(adminNickStatus({ status: "active", listenerState: "proxyfailing" }).tone).toBe("destructive");
    expect(adminNickStatus({ status: "needsreauth", listenerState: "sessionexpired" }).label).toBe("Cần quét lại QR");
    expect(adminNickStatus({ status: "disconnected", listenerState: "stopped" }).label).toBe("Đã ngắt");
  });
});
