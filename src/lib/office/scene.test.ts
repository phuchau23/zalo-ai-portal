import { describe, expect, it } from "vitest";
import type { HubNick, OutreachSummary } from "@/lib/zalo-personal-hub";
import type { OutreachTarget } from "@/lib/zalo-outreach";
import { DOOR, REST_SPOTS, WAIT_SPOTS } from "./routes";
import {
  MAX_ON_STAGE,
  aggregate,
  badgeText,
  buildOfficeScene,
  diffPeople,
  endedText,
  journey,
  nickLight,
  nickLineText,
  personStatusOf,
  shortWhen,
  stationCount,
  teamFunnel,
  tickerItems,
  tickerText,
  toOfficeNick,
  toOfficePerson,
  vnTime,
  zoneStats,
  type OfficeNick,
  type OfficePerson,
  type PersonStatus,
} from "./scene";

const NOW = Date.parse("2026-12-23T03:42:00Z"); // 10:42 giờ Việt Nam

function nick(id: string, over: Partial<OfficeNick> = {}): OfficeNick {
  return {
    id,
    name: `Nick ${id}`,
    index: 0,
    status: "working",
    offHours: false,
    resume: null,
    label: "Đang chạy",
    detail: null,
    fix: null,
    used: { msg: 30, inv: 4, new: 10, search: 12 },
    limits: { msg: 60, inv: 10, new: 20, search: 30 },
    people: { waiting: 18, invited: 4, greeted: 9, friend: 2, replied: 5, noZalo: 2, silent: 3, cold: 1, rejected: 1 },
    upcoming: 2,
    customers: 1,
    toCall: 6,
    queueDays: 2,
    holdingForReplies: false,
    stateCounts: { queued: 18, invited: 4, messaged: 9, friend: 2, replied: 5, nozalo: 2, noreply: 3, cold: 1, declined: 1, converted: 1 },
    recent: [],
    ...over,
  };
}

let seq = 0;
function person(nickId: string, status: PersonStatus, minutesAgo: number, over: Partial<OfficePerson> = {}): OfficePerson {
  seq += 1;
  return {
    id: `p${String(seq).padStart(3, "0")}`,
    contactId: `c${seq}`,
    name: `Khách ${seq}`,
    phone: "0912***678",
    nickId,
    status,
    state: "queued",
    at: new Date(NOW - minutesAgo * 60_000).toISOString(),
    conversationId: null,
    assignedUserId: null,
    origin: null,
    leadStatus: "new",
    nextAppointmentAt: null,
    friendRequestSentAt: null,
    firstMessageAt: null,
    repliedAt: null,
    nextActionAt: null,
    lastError: null,
    batchId: "b1",
    ...over,
  };
}

describe("personStatusOf", () => {
  it("gộp trạng thái BE thành bước trên sân khấu", () => {
    expect(personStatusOf("queued")).toBe("waiting");
    expect(personStatusOf("messaged")).toBe("greeted");
    expect(personStatusOf("replied")).toBe("replied");
    expect(personStatusOf("replied", "2026-12-24T08:00:00Z")).toBe("booked");
    expect(personStatusOf("converted", "2026-12-24T08:00:00Z")).toBe("booked");
    expect(personStatusOf("converted")).toBe("customer");
    expect(personStatusOf("nozalo")).toBe("noZalo");
    expect(personStatusOf("noreply")).toBe("silent");
    expect(personStatusOf("cold")).toBe("cold");
  });

  it("người đã kết thúc không thành không lên sân khấu", () => {
    for (const s of ["declined", "expired", "stopped", "failed", "archived", "lạ"]) expect(personStatusOf(s)).toBeNull();
  });
});

describe("toOfficePerson", () => {
  const target: OutreachTarget = {
    id: "t1",
    contactId: "c1",
    name: "  ",
    phoneMasked: "0912***678",
    state: "messaged",
    connectionId: "n1",
    assignedUserId: null,
    leadStatus: "new",
    origin: "customer",
    conversationId: "v1",
    nextAppointmentAt: null,
    friendRequestSentAt: null,
    firstMessageAt: "2026-12-23T03:00:00Z",
    repliedAt: null,
    nextActionAt: null,
    lastError: null,
    batchId: "b1",
    updatedAt: "2026-12-23T03:00:00Z",
  };

  it("không có tên → dùng SĐT đã che", () => {
    expect(toOfficePerson(target)).toMatchObject({ id: "t1", name: "0912***678", status: "greeted", nickId: "n1", at: target.updatedAt });
  });

  it("chưa gắn nick hoặc đã kết thúc → không vẽ", () => {
    expect(toOfficePerson({ ...target, connectionId: null })).toBeNull();
    expect(toOfficePerson({ ...target, state: "declined" })).toBeNull();
  });
});

describe("toOfficeNick", () => {
  const summary: OutreachSummary = {
    connectionId: "n1",
    nickName: "Lan Anh",
    limits: { invitesPerDay: 10, newContactsPerDay: 20, messagesPerDay: 60, messagesPerHour: 12, findUserPerDay: 30, newNickWeek: null },
    usage: { invites: 5, newContacts: 12, messages: 34, findUser: 14 },
    queued: 18,
    etaDays: 2,
    level: "normal",
    nextSendAt: null,
    stateCounts: { queued: 18, messaged: 9, nozalo: 2, noreply: 3, cold: 1, converted: 1, declined: 1 },
    booked: 2,
    recent: [{ targetId: "t1", name: null, phoneMasked: "0912***678", state: "replied", at: "2026-12-23T03:41:00Z" }],
    holdingForReplies: true,
    toCall: 6,
  };
  const hub: HubNick = {
    id: "n1",
    name: "Lan Anh",
    connection: undefined,
    summary,
    status: { key: "running", label: "Đang chạy", detail: null, tone: "success", live: true, busy: false, connected: true, action: null },
    receiving: true,
    reason: null,
  };

  it("lấy hạn mức thật của nick từ API (không cài cứng 60/10/20/30)", () => {
    const n = toOfficeNick(hub, 1, new Date(NOW));
    expect(n.limits).toEqual({ msg: 60, inv: 10, new: 20, search: 30 });
    expect(n.used).toEqual({ msg: 34, inv: 5, new: 12, search: 14 });
    expect(n.people).toMatchObject({ waiting: 18, greeted: 9, noZalo: 2, silent: 3, cold: 1, rejected: 1 });
    expect(n).toMatchObject({ index: 1, status: "working", offHours: false, upcoming: 2, customers: 1, toCall: 6, queueDays: 2, holdingForReplies: true });
    expect(n.recent[0]).toMatchObject({ id: "t1", name: "0912***678", state: "replied" });
  });

  it("trạng thái trang → đèn điện thoại", () => {
    const off = toOfficeNick({ ...hub, status: { ...hub.status, key: "off_hours" }, summary: { ...summary, nextSendAt: "2026-12-24T00:00:00Z" } }, 0, new Date(NOW));
    expect(off).toMatchObject({ status: "working", offHours: true, resume: "Bắt đầu lúc 07:00 mai" });
    expect(nickLight(off)).toBe("off");
    const lost = toOfficeNick({ ...hub, status: { ...hub.status, key: "rescan", action: "rescan" } }, 0);
    expect(lost).toMatchObject({ status: "disconnected", fix: "rescan" });
    expect(nickLight(lost)).toBe("disconnected");
    expect(toOfficeNick({ ...hub, status: { ...hub.status, key: "paused" } }, 0).status).toBe("paused");
    expect(toOfficeNick({ ...hub, status: { ...hub.status, key: "slow" } }, 0).status).toBe("slow");
    expect(toOfficeNick({ ...hub, status: { ...hub.status, key: "connecting" } }, 0).status).toBe("connecting");
  });
});

describe("aggregate", () => {
  it("cộng số và hạn mức của nhiều nick", () => {
    const a = aggregate([nick("a"), nick("b", { limits: { msg: 40, inv: 5, new: 10, search: 20 } })]);
    expect(a.waiting).toBe(36);
    expect(a.toCall).toBe(12);
    expect(a.msgUsed).toBe(60);
    expect(a.msgLimit).toBe(100);
    expect(a.invLimit).toBe(15);
    expect(a.searchLimit).toBe(50);
  });

  it("không có nick → toàn 0", () => {
    expect(aggregate([])).toMatchObject({ waiting: 0, msgLimit: 0, upcoming: 0 });
  });

  it("số trên quầy và huy hiệu", () => {
    const a = aggregate([nick("a")]);
    expect(stationCount("gate", a)).toBe(18);
    expect(stationCount("call", a)).toBe(6);
    expect(badgeText("booking", a)).toBe("2 lịch · 1 khách");
    expect(zoneStats("greet", a)[2]).toEqual({ label: "Tin đã gửi hôm nay", v: 30, max: 60 });
    expect(zoneStats("call", a).map((r) => r.v)).toEqual([6, 2, 3, 1]);
  });
});

describe("buildOfficeScene", () => {
  it("chưa có nick → noNick, không robot", () => {
    const s = buildOfficeScene([], [person("a", "waiting", 1)], { now: NOW });
    expect(s.noNick).toBe(true);
    expect(s.waitNick).toBe(false);
    expect(s.robots).toEqual([]);
    expect(nickLineText(s.nickLine)).toBe("Chưa kết nối nick nào");
  });

  it("robot đứng ở quầy theo bước, tối đa 8 người đổi bước gần nhất", () => {
    const people = Array.from({ length: 12 }, (_, i) => person("a", "greeted", i));
    const s = buildOfficeScene([nick("a")], people, { now: NOW });
    expect(s.robots).toHaveLength(MAX_ON_STAGE);
    expect(new Set(s.robots.map((r) => r.person.id))).toEqual(new Set(people.slice(0, MAX_ON_STAGE).map((p) => p.id)));
    expect(s.robots.every((r) => r.station === "greet" && r.state === "working" && r.place === "greet")).toBe(true);
    // Không hai robot chung một chỗ đứng.
    expect(new Set(s.robots.map((r) => r.spot.join(","))).size).toBe(MAX_ON_STAGE);
  });

  it("nick mất kết nối không tính khi không lọc; lọc đúng nick đó → robot đứng chờ", () => {
    const nicks = [nick("a"), nick("b", { status: "disconnected", fix: "rescan", index: 1 })];
    const people = [person("a", "replied", 1), person("b", "waiting", 2)];
    const all = buildOfficeScene(nicks, people, { now: NOW });
    expect(all.scopeNicks.map((n) => n.id)).toEqual(["a"]);
    expect(all.robots.map((r) => r.person.nickId)).toEqual(["a"]);
    expect(all.agg.waiting).toBe(18);
    expect(nickLineText(all.nickLine)).toBe("1/2 nick đang chạy · 1 cần quét lại mã QR");

    const onlyB = buildOfficeScene(nicks, people, { filter: "b", now: NOW });
    expect(onlyB.waitNick).toBe(true);
    expect(onlyB.robots).toHaveLength(1);
    expect(onlyB.robots[0]).toMatchObject({ state: "wait", place: "wait" });
    expect(WAIT_SPOTS).toContainEqual(onlyB.robots[0].spot);
  });

  it("ngoài giờ: robot ngủ ở phòng nghỉ, người đang trò chuyện trực đêm ở bàn tư vấn", () => {
    const n = nick("a", { offHours: true, resume: "Bắt đầu lúc 07:00 mai" });
    const s = buildOfficeScene([n], [person("a", "greeted", 1), person("a", "replied", 2)], { now: NOW });
    expect(s.offHours).toBe(true);
    const sleep = s.robots.find((r) => r.person.status === "greeted")!;
    expect(sleep).toMatchObject({ state: "sleep", place: "rest" });
    expect(REST_SPOTS).toContainEqual(sleep.spot);
    expect(sleep.sentence).toBe("Ngoài giờ nhắn — bắt đầu lúc 07:00 mai");
    expect(s.robots.find((r) => r.person.status === "replied")).toMatchObject({ state: "night", place: "consult" });
    expect(nickLineText(s.nickLine)).toBe("1 nick · ngoài giờ nhắn");
  });

  it("người đã xong chỉ đứng lại nếu vừa xong trong 24 giờ; người đang ra cửa đứng ở cửa", () => {
    const old = person("a", "noZalo", 60 * 30);
    const fresh = person("a", "silent", 30);
    const leaving = person("a", "customer", 5, { leaving: true });
    const done = person("a", "customer", 1, { done: true });
    const s = buildOfficeScene([nick("a")], [old, fresh, leaving, done], { now: NOW });
    expect(s.robots.map((r) => r.person.id).sort()).toEqual([fresh.id, leaving.id].sort());
    expect(s.robots.find((r) => r.leaving)?.spot).toEqual(DOOR);
  });

  it("nick đi chậm → robot đi chậm", () => {
    const s = buildOfficeScene([nick("a", { status: "slow" })], [person("a", "invited", 1)], { now: NOW });
    expect(s.robots[0].state).toBe("slow");
    expect(s.robots[0].sentence).toContain("giảm nhịp");
  });

  it("phễu đội và dòng đã xong", () => {
    const s = buildOfficeScene([nick("a")], [], { now: NOW });
    expect(s.funnel).toEqual(teamFunnel(nick("a").stateCounts));
    expect(s.funnel.received).toBe(46);
    expect(s.funnel.replied).toBe(7);
    expect(s.funnel.booked).toBe(1);
    expect(endedText(s.stateCounts)).toBe("Đã xong: 2 không có Zalo · 3 nhắn rồi im lặng · 1 từ chối");
  });
});

describe("journey", () => {
  it("dựng từ các mốc, mới nhất trước, thêm bước hiện tại nếu chưa có", () => {
    const p = person("a", "silent", 0, { firstMessageAt: "2026-12-22T02:00:00Z", friendRequestSentAt: "2026-12-22T02:05:00Z" });
    expect(journey(p).map((s) => s.label)).toEqual(["Im lặng → cần gọi", "Đã mời kết bạn", "Đã nhắn chào"]);
    const r = person("a", "replied", 0, { firstMessageAt: "2026-12-22T02:00:00Z", repliedAt: "2026-12-22T03:00:00Z" });
    expect(journey(r).map((s) => [s.label, s.where])).toEqual([
      ["Khách trả lời", "Bàn tư vấn"],
      ["Đã nhắn chào", "Bàn gửi lời chào"],
    ]);
  });

  it("giờ ngắn: cùng ngày → giờ, khác ngày → ngày/tháng", () => {
    expect(shortWhen("2026-12-23T01:05:00Z", NOW)).toBe("08:05");
    expect(shortWhen("2026-12-20T01:05:00Z", NOW)).toBe("20/12");
  });
});

describe("dòng việc vừa xong", () => {
  it("giờ Việt Nam + câu chuyển khu", () => {
    expect(vnTime(NOW)).toBe("10:42");
    expect(tickerText({ at: "2026-12-23T03:41:00Z", state: "replied", name: "chị Hoa", phone: "0912***678" }, "Lan Anh")).toBe(
      "10:41 · chị Hoa 0912***678 trả lời, sang Bàn tư vấn (nick Lan Anh)",
    );
    expect(tickerText({ at: "2026-12-23T03:41:00Z", state: "nozalo", name: "0912***678", phone: "0912***678" }, "Lan Anh")).toBe(
      "10:41 · 0912***678 không có Zalo, sang Góc gọi điện (nick Lan Anh)",
    );
  });

  it("gộp các nick, mới nhất trước", () => {
    const a = nick("a", { recent: [{ id: "1", at: "2026-12-23T03:10:00Z", state: "queued", name: "A", phone: null }] });
    const b = nick("b", { index: 1, recent: [{ id: "2", at: "2026-12-23T03:20:00Z", state: "messaged", name: "B", phone: null }] });
    expect(tickerItems([a, b]).map((t) => [t.nickIndex, t.text])).toEqual([
      [1, "10:20 · B được chào, sang Bàn gửi lời chào (nick Nick b)"],
      [0, "10:10 · A được dán số, vào Cổng nhận số (nick Nick a)"],
    ]);
  });
});

describe("diffPeople", () => {
  it("lần tải đầu không đánh dấu gì", () => {
    expect(diffPeople(null, [person("a", "waiting", 0)])).toEqual({ fresh: [], finished: [], revived: [] });
  });

  it("người mới ở bước chờ lượt đi vào từ cửa; người vừa tới bước cuối ra cửa", () => {
    const keep = person("a", "replied", 1);
    const newcomer = person("a", "waiting", 0);
    const finishing = person("a", "silent", 0);
    const prev = new Map<string, PersonStatus>([
      [keep.id, "replied"],
      [finishing.id, "greeted"],
    ]);
    expect(diffPeople(prev, [keep, newcomer, finishing])).toEqual({ fresh: [newcomer.id], finished: [finishing.id], revived: [] });
  });

  it("khách trả lời muộn → vẽ lại người đã ra cửa", () => {
    const p = person("a", "replied", 0);
    expect(diffPeople(new Map([[p.id, "silent" as PersonStatus]]), [p])).toEqual({ fresh: [], finished: [], revived: [p.id] });
  });

  it("đổi giữa hai bước cuối không ra cửa lần nữa", () => {
    const p = person("a", "cold", 0);
    expect(diffPeople(new Map([[p.id, "silent" as PersonStatus]]), [p])).toEqual({ fresh: [], finished: [], revived: [] });
  });
});
