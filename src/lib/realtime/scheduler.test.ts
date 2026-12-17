import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveScheduler } from "./scheduler";

describe("LiveScheduler", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("gom nhiều tín hiệu liên tiếp thành một lần tải lại", () => {
    const scheduler = new LiveScheduler();
    const run = vi.fn();
    scheduler.subscribe(["catalog"], 0, run);

    for (let i = 0; i < 50; i++) scheduler.notify(["catalog"]);
    vi.advanceTimersByTime(399);
    expect(run).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("chỉ chạy phần tử nghe đúng nhóm", () => {
    const scheduler = new LiveScheduler();
    const catalog = vi.fn();
    const sales = vi.fn();
    scheduler.subscribe(["catalog", "inventory"], 0, catalog);
    scheduler.subscribe(["sales"], 0, sales);

    scheduler.notify(["inventory"]);
    vi.advanceTimersByTime(500);
    expect(catalog).toHaveBeenCalledTimes(1);
    expect(sales).not.toHaveBeenCalled();
  });

  it("tín hiệu dồn dập liên tục vẫn tải lại sau tối đa 1,5 giây", () => {
    const scheduler = new LiveScheduler();
    const run = vi.fn();
    scheduler.subscribe(["inbox"], 0, run);

    for (let i = 0; i < 10; i++) {
      scheduler.notify(["inbox"]);
      vi.advanceTimersByTime(200); // luôn sớm hơn 400 ms → debounce không bao giờ tự hết
    }
    expect(run).toHaveBeenCalledTimes(1); // nhờ chờ tối đa 1,5 s
  });

  it("trang nặng tải lại tối đa một lần mỗi khoảng tối thiểu, tín hiệu cuối không bị mất", () => {
    const scheduler = new LiveScheduler();
    const run = vi.fn();
    scheduler.subscribe(["sales"], 15_000, run);

    scheduler.notify(["sales"]);
    vi.advanceTimersByTime(400);
    expect(run).toHaveBeenCalledTimes(1);

    scheduler.notify(["sales"]);
    vi.advanceTimersByTime(5_000);
    scheduler.notify(["sales"]);
    vi.advanceTimersByTime(5_000);
    expect(run).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(5_000); // đủ 15 s kể từ lần trước
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("tab ẩn không tải, quay lại tab thì tải đúng một lần", () => {
    const scheduler = new LiveScheduler();
    const run = vi.fn();
    scheduler.subscribe(["appointments"], 0, run);

    scheduler.setHidden(true);
    scheduler.notify(["appointments"]);
    scheduler.notify(["appointments"]);
    vi.advanceTimersByTime(10_000);
    expect(run).not.toHaveBeenCalled();

    scheduler.setHidden(false);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("nối lại sau khi mất kết nối: mọi phần tử tải lại; hủy nghe thì thôi", () => {
    const scheduler = new LiveScheduler();
    const a = vi.fn();
    const b = vi.fn();
    scheduler.subscribe(["catalog"], 0, a);
    const unsubscribe = scheduler.subscribe(["sales"], 0, b);
    unsubscribe();

    scheduler.notifyAll();
    vi.advanceTimersByTime(500);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).not.toHaveBeenCalled();
  });

  it("một phần tử lỗi không chặn phần tử khác", () => {
    const scheduler = new LiveScheduler();
    const ok = vi.fn();
    scheduler.subscribe(["catalog"], 0, () => {
      throw new Error("hỏng");
    });
    scheduler.subscribe(["catalog"], 0, ok);

    scheduler.notify(["catalog"]);
    vi.advanceTimersByTime(500);
    expect(ok).toHaveBeenCalledTimes(1);
  });
});
