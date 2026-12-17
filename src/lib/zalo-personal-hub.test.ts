import { describe, expect, it } from "vitest";
import type { ChannelConnection } from "@/lib/api/client";
import {
  activityName,
  activityVerb,
  allocatedTotal,
  allocationRows,
  batchAssignment,
  canReceiveNumbers,
  defaultAssignMode,
  endedLine,
  etaPhrase,
  funnel,
  hubTabHref,
  hubNicks,
  hubTotals,
  latestActivity,
  mergeStateCounts,
  nickHubStatus,
  notReceivingReason,
  redistributeText,
  roundedPercents,
  timeAgo,
  todayUsage,
  toHubTab,
  type OutreachSummary,
} from "./zalo-personal-hub";

function nick(id: string, status = "active", listenerState = "connected", lastError: string | null = null): ChannelConnection {
  return {
    id,
    channel: "zalopersonal",
    externalId: `uid-${id}`,
    name: `Nick ${id}`,
    status,
    lastError,
    accessTokenExpiresAt: null,
    refreshTokenExpiresAt: null,
    createdAt: "2026-11-01T00:00:00Z",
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

function summary(id: string, patch: Partial<OutreachSummary> = {}): OutreachSummary {
  return {
    connectionId: id,
    nickName: `Nick ${id}`,
    limits: { invitesPerDay: 10, newContactsPerDay: 20, messagesPerDay: 200, messagesPerHour: 40, findUserPerDay: 60, newNickWeek: null },
    usage: { invites: 2, newContacts: 5, messages: 30, findUser: 6 },
    queued: 0,
    etaDays: 0,
    level: "normal",
    nextSendAt: null,
    stateCounts: {},
    booked: 0,
    recent: [],
    holdingForReplies: false,
    toCall: 0,
    ...patch,
  };
}

describe("funnel", () => {
  it("groups states into the four steps; caring excludes people who replied", () => {
    const f = funnel({ queued: 80, invited: 12, friend: 8, messaged: 18, replied: 10, nozalo: 5, noreply: 2 });
    expect(f.segments.map((s) => [s.key, s.value])).toEqual([
      ["queued", 80],
      ["reached", 20],
      ["messaged", 18],
      ["replied", 10],
    ]);
    expect(f.caring).toBe(118);
    expect(f.total).toBe(128);
    expect(f.segments.reduce((a, s) => a + s.percent, 0)).toBe(100);
    expect(f.ended).toEqual([
      { key: "nozalo", label: "không có Zalo", value: 5 },
      { key: "noreply", label: "cần gọi điện", value: 2 },
    ]);
    expect(endedLine(f)).toBe("Đã xong: 5 không có Zalo · 2 cần gọi điện");
    expect(f.summary).toContain("Chờ lượt: 80 người");
  });

  it("missing keys count as 0 and bad numbers are ignored", () => {
    const f = funnel({ queued: -3, messaged: Number.NaN });
    expect(f.caring).toBe(0);
    expect(f.total).toBe(0);
    expect(f.segments.every((s) => s.percent === 0)).toBe(true);
    expect(endedLine(f)).toBeNull();
    expect(f.summary).toBe("Chưa có ai trong phễu chăm sóc.");
    expect(funnel(null).segments).toHaveLength(4);
  });

  it("merges counts of several nicks", () => {
    expect(mergeStateCounts([{ stateCounts: { queued: 2, replied: 1 } }, { stateCounts: { queued: 3 } }, { stateCounts: null }])).toEqual({
      queued: 5,
      replied: 1,
    });
  });
});

describe("roundedPercents", () => {
  it("always sums to 100 when there is data", () => {
    expect(roundedPercents([1, 1, 1])).toEqual([34, 33, 33]);
    expect(roundedPercents([0, 0])).toEqual([0, 0]);
    expect(roundedPercents([3, 0, 1]).reduce((a, b) => a + b, 0)).toBe(100);
  });
});

describe("nickHubStatus", () => {
  const now = new Date("2026-11-15T16:30:00Z"); // 23:30 giờ Việt Nam

  it("running nick pulses and counts as running", () => {
    const s = nickHubStatus(nick("a"), summary("a"), now);
    expect(s).toMatchObject({ key: "running", label: "Đang chạy", tone: "success", live: true, connected: true, action: null });
  });

  it("outside send hours says when it starts again", () => {
    const s = nickHubStatus(nick("a"), summary("a", { nextSendAt: "2026-11-16T01:00:00Z" }), now);
    expect(s).toMatchObject({ key: "off_hours", label: "Ngoài giờ gửi", detail: "Bắt đầu lúc 08:00 mai", live: false, connected: true });
  });

  it("brake levels: paused beats off-hours, off-hours beats slow", () => {
    expect(nickHubStatus(nick("a"), summary("a", { level: "paused", nextSendAt: "2026-11-16T01:00:00Z" }), now)).toMatchObject({
      key: "paused",
      tone: "destructive",
      connected: false,
    });
    expect(nickHubStatus(nick("a"), summary("a", { level: "slow", nextSendAt: "2026-11-16T01:00:00Z" }), now).key).toBe("off_hours");
    expect(nickHubStatus(nick("a"), summary("a", { level: "slow" }), now)).toMatchObject({ key: "slow", label: "Phanh chậm", live: true, connected: true });
  });

  it("lost connection needs an action from the owner", () => {
    expect(nickHubStatus(nick("a", "needsreauth", "sessionexpired"), summary("a"), now)).toMatchObject({
      key: "rescan",
      label: "Mất kết nối – cần quét lại QR",
      action: "rescan",
      connected: false,
    });
    expect(nickHubStatus(nick("a", "disconnected", "stopped"), summary("a"), now)).toMatchObject({ key: "reconnect", action: "reconnect" });
    expect(nickHubStatus(nick("a", "active", "openedelsewhere", "zp:opened_elsewhere"), summary("a"), now).key).toBe("reconnect");
  });

  it("self-healing states are neither running nor an owner task; unknown connection is not guessed", () => {
    expect(nickHubStatus(nick("a", "active", "reconnecting"), summary("a"), now)).toMatchObject({ key: "connecting", busy: true, action: null, connected: false });
    expect(nickHubStatus(undefined, summary("a"), now)).toMatchObject({ key: "unknown", label: "Đang kiểm tra", connected: false });
  });

  it("falls back to the level on the connection when the summary is missing", () => {
    const c = nick("a");
    c.personal!.outreachLevel = "paused";
    c.personal!.outreachPausedUntil = "2026-11-16T03:00:00Z";
    const s = nickHubStatus(c, undefined, now);
    expect(s.key).toBe("paused");
    expect(s.detail).toContain("đến 16/11 10:00");
  });
});

describe("canReceiveNumbers", () => {
  it("matches the backend rule: active, not paused, still allowed new people today", () => {
    expect(canReceiveNumbers(nick("a"), summary("a"))).toBe(true);
    expect(canReceiveNumbers(nick("a", "active", "reconnecting"), summary("a"))).toBe(true);
    expect(canReceiveNumbers(nick("a", "needsreauth"), summary("a"))).toBe(false);
    expect(canReceiveNumbers(nick("a"), summary("a", { level: "paused" }))).toBe(false);
    expect(canReceiveNumbers(nick("a"), summary("a", { limits: { ...summary("a").limits, newContactsPerDay: 0 } }))).toBe(false);
    expect(canReceiveNumbers(undefined, summary("a"))).toBe(false);
  });

  it("explains why a nick does not receive numbers", () => {
    const now = new Date();
    expect(notReceivingReason(nickHubStatus(nick("a"), summary("a", { level: "paused" }), now), summary("a"))).toBe("Đang tạm dừng");
    expect(notReceivingReason(nickHubStatus(nick("a", "needsreauth"), summary("a"), now), summary("a"))).toBe("Cần quét lại QR");
    const zero = summary("a", { limits: { ...summary("a").limits, newContactsPerDay: 0 } });
    expect(notReceivingReason(nickHubStatus(nick("a"), zero, now), zero)).toBe("Hôm nay không nhắn người mới");
  });
});

describe("todayUsage", () => {
  it("two bars: new people and messages", () => {
    const rows = todayUsage(summary("a").limits, { invites: 0, newContacts: 20, messages: 50, findUser: 0 });
    expect(rows).toEqual([
      { key: "newContacts", label: "Người mới", used: 20, limit: 20, percent: 100, full: true },
      { key: "messages", label: "Tin", used: 50, limit: 200, percent: 25, full: false },
    ]);
  });
});

describe("activity", () => {
  it("human verb per state", () => {
    expect(activityVerb("messaged")).toBe("Đã nhắn chào");
    expect(activityVerb("invited")).toBe("Đã gửi lời mời");
    expect(activityVerb("replied")).toBe("Khách trả lời");
    expect(activityVerb("nozalo")).toBe("Không có Zalo");
    expect(activityVerb("friend")).toBe("Đã kết bạn");
    expect(activityVerb("noreply")).toBe("Im 24 giờ – cần gọi điện");
    expect(activityVerb("converted")).toBe("Đã thành khách");
    expect(activityVerb("declined")).toBe("Từ chối");
    expect(activityVerb("weird")).toBe("Cập nhật");
  });

  it("name falls back to the masked phone", () => {
    expect(activityName({ name: " Chị Hoa ", phoneMasked: "0912***678" })).toBe("Chị Hoa");
    expect(activityName({ name: null, phoneMasked: "0912***678" })).toBe("0912***678");
    expect(activityName({ name: "", phoneMasked: null })).toBe("Khách");
  });

  it("latest activity line", () => {
    const now = new Date("2026-11-15T10:00:00Z").getTime();
    const a = (at: string) => ({ targetId: "t", name: "Chị Hoa", phoneMasked: "0912***678", state: "messaged", at });
    expect(latestActivity([a("2026-11-15T09:58:00Z"), a("2026-11-15T08:00:00Z")], now)).toEqual({
      prefix: "Vừa xong",
      verb: "Đã nhắn chào",
      name: "Chị Hoa",
      ago: "2 phút trước",
    });
    expect(latestActivity([a("2026-11-15T07:00:00Z")], now)?.prefix).toBe("Gần nhất");
    expect(latestActivity([], now)).toBeNull();
  });

  it("relative time in Vietnamese", () => {
    const now = new Date("2026-11-15T10:00:00Z").getTime();
    expect(timeAgo("2026-11-15T09:59:40Z", now)).toBe("vừa xong");
    expect(timeAgo("2026-11-15T10:05:00Z", now)).toBe("vừa xong");
    expect(timeAgo("2026-11-15T09:58:00Z", now)).toBe("2 phút trước");
    expect(timeAgo("2026-11-15T07:00:00Z", now)).toBe("3 giờ trước");
    expect(timeAgo("2026-11-14T08:00:00Z", now)).toBe("hôm qua");
    expect(timeAgo("2026-11-11T08:00:00Z", now)).toBe("4 ngày trước");
    expect(timeAgo(null, now)).toBe("");
    expect(timeAgo("not a date", now)).toBe("");
  });
});

describe("assignment", () => {
  it("auto split is the default from two receiving nicks", () => {
    expect(defaultAssignMode(0)).toBe("single");
    expect(defaultAssignMode(1)).toBe("single");
    expect(defaultAssignMode(2)).toBe("auto");
  });

  it("builds the batch body: all picked → null list (backend takes every running nick)", () => {
    expect(batchAssignment("auto", ["a", "b"], ["a", "b"], null)).toEqual({ distribute: true, connectionIds: null, connectionId: null });
    expect(batchAssignment("auto", ["b", "x"], ["a", "b"], null)).toEqual({ distribute: true, connectionIds: ["b"], connectionId: null });
    expect(batchAssignment("single", ["a"], ["a", "b"], "c")).toEqual({ distribute: false, connectionIds: null, connectionId: "c" });
  });

  it("allocation bars and text", () => {
    const rows = allocationRows(
      [
        { connectionId: "a", nickName: "Lan", assigned: 60, queuedAfter: 60, etaDays: 3 },
        { connectionId: "b", nickName: null, assigned: 20, queuedAfter: 25, etaDays: 2 },
        { connectionId: "c", nickName: "", assigned: 0, queuedAfter: 0, etaDays: 0 },
      ],
      (id) => (id === "b" ? "Mai" : null),
    );
    expect(rows.map((r) => [r.name, r.percent, r.line])).toEqual([
      ["Lan", 75, "60 người · xong khoảng 3 ngày"],
      ["Mai", 25, "20 người · xong khoảng 2 ngày"],
      ["Nick Zalo", 0, "0 người · không còn ai chờ"],
    ]);
    expect(rows[0].label).toBe("Lan · 60 người · xong khoảng 3 ngày");
    expect(rows[0].eta).toBe("xong khoảng 3 ngày");
    expect(etaPhrase(0)).toBe("không còn ai chờ");
  });

  it("redistribute result", () => {
    expect(redistributeText([])).toContain("không có ai đang chờ");
    const allocations = [
      { connectionId: "a", nickName: "Lan", assigned: 7, queuedAfter: 20, etaDays: 1 },
      { connectionId: "b", nickName: "Mai", assigned: 3, queuedAfter: 9, etaDays: 1 },
    ];
    expect(allocatedTotal(allocations)).toBe(10);
    expect(redistributeText(allocations)).toBe("Đã chuyển 10 người đang chờ sang 2 nick khác. Người nick này đã liên hệ vẫn ở lại nick này.");
  });
});

describe("hubTotals", () => {
  it("counts running nicks, people in care, replies, bookings and messages today", () => {
    const now = new Date("2026-11-15T03:00:00Z");
    const t = hubTotals(
      [
        summary("a", { stateCounts: { queued: 10, invited: 2, messaged: 3, replied: 4 }, booked: 2, queued: 10 }),
        summary("b", { stateCounts: { friend: 1, replied: 1 }, booked: 1, usage: { invites: 0, newContacts: 0, messages: 12, findUser: 0 } }),
        summary("c", { level: "paused" }),
      ],
      [nick("a"), nick("b", "needsreauth", "sessionexpired"), nick("c"), { ...nick("oa"), channel: "zalo" }],
      now,
    );
    expect(t).toEqual({ nicks: 3, running: 1, attention: 1, caring: 16, replied: 5, booked: 3, messagesToday: 72, queued: 10 });
  });
});

describe("hubNicks", () => {
  it("keeps the /channels order, adds summary-only nicks, and says who receives numbers", () => {
    const list = hubNicks(
      [nick("b"), { ...nick("oa"), channel: "zalo" }, nick("a", "needsreauth", "sessionexpired")],
      [summary("a"), summary("b"), summary("z", { nickName: "Nick cũ" })],
      new Date("2026-11-15T03:00:00Z"),
    );
    expect(list.map((n) => [n.id, n.name, n.receiving, n.reason])).toEqual([
      ["b", "Nick b", true, null],
      ["a", "Nick a", false, "Cần quét lại QR"],
      ["z", "Nick cũ", false, "Chưa sẵn sàng"],
    ]);
    expect(list[2].status.key).toBe("unknown");
  });
});

describe("hub tabs", () => {
  it("reads ?tab= (old /zalo-care values still work) and builds links", () => {
    expect(toHubTab("add")).toBe("add");
    expect(toHubTab(["list"])).toBe("list");
    expect(toHubTab("reports")).toBe("reports");
    expect(toHubTab("overview")).toBe("overview");
    expect(toHubTab("nope")).toBe("overview");
    expect(toHubTab(undefined)).toBe("overview");
    expect(hubTabHref("overview")).toBe("/zalo-personal");
    expect(hubTabHref("list")).toBe("/zalo-personal?tab=list");
    expect(hubTabHref("reports")).toBe("/zalo-personal?tab=reports");
    expect(hubTabHref("add", "n-1")).toBe("/zalo-personal?tab=add&nick=n-1");
  });
});

describe("holding new people for replies (2026-11-25)", () => {
  it("keeps running but explains that new people wait until tomorrow", () => {
    const status = nickHubStatus(nick("a"), summary("a", { holdingForReplies: true }), new Date("2026-11-25T03:00:00Z"));
    expect(status.key).toBe("running");
    expect(status.detail).toContain("tạm ngưng nhắn người mới");
    expect(nickHubStatus(nick("a"), summary("a"), new Date("2026-11-25T03:00:00Z")).detail).toBeNull();
  });
});
