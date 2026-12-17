import { describe, expect, it } from "vitest";
import type { ChannelConnection } from "@/lib/api/client";
import { oaConnections, oaStatus, wallSummary, wallSummaryLine } from "./channel-wall";

function oa(status: string, lastError: string | null = null, customersDaily: number[] | null = null): ChannelConnection {
  return {
    id: crypto.randomUUID(),
    channel: "zalo",
    externalId: "oa-1",
    name: "OA",
    status,
    lastError,
    accessTokenExpiresAt: null,
    refreshTokenExpiresAt: null,
    createdAt: "2026-11-01T00:00:00Z",
    customersDaily,
  };
}

function nick(listenerState: string, status = "active", lastError: string | null = null, customersDaily: number[] | null = null): ChannelConnection {
  return {
    ...oa(status, lastError, customersDaily),
    channel: "zalopersonal",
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

describe("oaStatus", () => {
  it("running, blocked by Zalo (still connected), or broken", () => {
    expect(oaStatus(oa("active")).key).toBe("running");
    const blocked = oaStatus(oa("active", "zalo:-224"));
    expect(blocked).toMatchObject({ key: "blocked", tone: "warning" });
    expect(blocked.errorLabel).toContain("gói");
    expect(oaStatus(oa("needsreauth", "zalo:-220"))).toMatchObject({ key: "broken", tabLabel: "Cần kết nối lại" });
  });
});

describe("wallSummary", () => {
  it("counts only Zalo OAs (personal nicks live on their own page)", () => {
    const connections = [
      oa("active", null, [0, 0, 0, 0, 0, 2, 7]),
      oa("active", "zalo:-224"),
      oa("needsreauth", "zalo:-220", [0, 0, 0, 0, 0, 0, 1]),
      nick("connected", "active", null, [1, 1, 1, 1, 1, 1, 3]),
      nick("sessionexpired", "needsreauth"),
    ];
    expect(oaConnections(connections)).toHaveLength(3);
    const s = wallSummary(connections);
    expect(s).toEqual({ total: 3, running: 1, attention: 2, customersToday: 8 });
    expect(wallSummaryLine(s)).toBe("1/3 OA đang chạy · 2 cần xử lý · 8 khách hôm nay");
  });

  it("empty wall", () => {
    const s = wallSummary([]);
    expect(s).toEqual({ total: 0, running: 0, attention: 0, customersToday: 0 });
    expect(wallSummaryLine(s)).not.toContain("cần xử lý");
  });
});
