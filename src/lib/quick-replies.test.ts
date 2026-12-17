import { describe, expect, it } from "vitest";
import { findSlashToken, insertQuickReply, matchQuickReplies, shortcutError, toShortcut, type QuickReply } from "./quick-replies";

function reply(shortcut: string, title: string, sortOrder = 0): QuickReply {
  return { id: shortcut, shortcut, title, content: `Nội dung ${shortcut}`, sortOrder, updatedAt: "2026-11-13T00:00:00Z" };
}

describe("shortcut rule", () => {
  it("accepts lowercase ascii, digits, dash and underscore", () => {
    expect(shortcutError("gia")).toBeNull();
    expect(shortcutError("dia-chi_2")).toBeNull();
  });

  it("rejects empty, spaces, uppercase, accents and long values", () => {
    expect(shortcutError("")).not.toBeNull();
    expect(shortcutError("dia chi")).not.toBeNull();
    expect(shortcutError("Gia")).not.toBeNull();
    expect(shortcutError("giá")).not.toBeNull();
    expect(shortcutError("a".repeat(31))).not.toBeNull();
  });

  it("suggests a shortcut from the title", () => {
    expect(toShortcut("Giờ mở cửa")).toBe("gio-mo-cua");
    expect(toShortcut("Địa chỉ  & bản đồ!")).toBe("dia-chi-ban-do");
    expect(toShortcut("x".repeat(40))).toHaveLength(30);
  });
});

describe("findSlashToken", () => {
  it("finds a slash command at the start or after a space", () => {
    expect(findSlashToken("/gi", 3)).toEqual({ start: 0, end: 3, query: "gi" });
    expect(findSlashToken("Chào chị /dia", 13)).toEqual({ start: 9, end: 13, query: "dia" });
    expect(findSlashToken("Dạ\n/", 4)).toEqual({ start: 3, end: 4, query: "" });
  });

  it("covers the rest of the word after the caret", () => {
    expect(findSlashToken("/giaxyz tiếp", 4)).toEqual({ start: 0, end: 7, query: "gia" });
  });

  it("ignores slashes inside words, links and paths", () => {
    expect(findSlashToken("1/2", 3)).toBeNull();
    expect(findSlashToken("http://abc", 10)).toBeNull();
    expect(findSlashToken("/a/b", 4)).toBeNull();
    expect(findSlashToken("/gia ", 5)).toBeNull();
    expect(findSlashToken("chào", 4)).toBeNull();
  });
});

describe("matchQuickReplies", () => {
  const items = [reply("dia-chi", "Địa chỉ tiệm", 2), reply("gia", "Bảng giá", 1), reply("gio", "Giờ mở cửa", 0), reply("chao", "Lời chào gia đình", 3)];

  it("returns all in owner order when the query is empty", () => {
    expect(matchQuickReplies(items, "").map((i) => i.shortcut)).toEqual(["gio", "gia", "dia-chi", "chao"]);
  });

  it("ranks shortcut prefix, then shortcut contains, then title", () => {
    expect(matchQuickReplies(items, "gi").map((i) => i.shortcut)).toEqual(["gio", "gia", "chao"]);
    expect(matchQuickReplies(items, "chi").map((i) => i.shortcut)).toEqual(["dia-chi"]);
    // "gia" khớp đầu phím tắt "gia" và tên "Lời chào gia đình" (bỏ dấu).
    expect(matchQuickReplies(items, "GIA").map((i) => i.shortcut)).toEqual(["gia", "chao"]);
    expect(matchQuickReplies(items, "địa").map((i) => i.shortcut)).toEqual(["dia-chi"]);
  });

  it("limits the number of results", () => {
    expect(matchQuickReplies(items, "", 2)).toHaveLength(2);
  });
});

describe("insertQuickReply", () => {
  it("replaces the slash word and puts the caret after the content", () => {
    const text = "Chào chị /gi nhé";
    const token = findSlashToken(text, 12)!;
    expect(insertQuickReply(text, token, "Tiệm mở 8h–20h")).toEqual({ text: "Chào chị Tiệm mở 8h–20h nhé", caret: 23 });
  });

  it("cuts the content to fit the max length", () => {
    const token = findSlashToken("ab /x", 5)!;
    expect(insertQuickReply("ab /x", token, "123456", 6)).toEqual({ text: "ab 123", caret: 6 });
  });
});
