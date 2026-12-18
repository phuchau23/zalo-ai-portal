/**
 * Bộ hẹn giờ tải lại cho realtime — chống giật/lag:
 * - Gom tín hiệu (debounce 400 ms, chờ tối đa 1,5 s): lưu 50 dòng liên tiếp → 1 lần tải lại, không phải 50.
 * - Mỗi phần tử nghe có `minIntervalMs`: trang nặng (Báo cáo) tối thiểu 15 s mới tải lại một lần; tín hiệu đến sớm hơn thì hẹn lại sau.
 * - Tab đang ẩn: không tải gì, chỉ nhớ "có đổi"; quay lại tab thì tải một lần.
 * Không phụ thuộc React để test được bằng đồng hồ giả.
 */

type Subscriber = {
  topics: ReadonlySet<string>;
  minIntervalMs: number;
  run: () => void;
  dirty: boolean;
  lastRun: number;
  timer: ReturnType<typeof setTimeout> | undefined;
};

export type SchedulerOptions = { debounceMs: number; maxWaitMs: number };

export const defaultSchedulerOptions: SchedulerOptions = { debounceMs: 400, maxWaitMs: 1_500 };

export class LiveScheduler {
  private readonly subscribers = new Set<Subscriber>();
  private hidden = false;
  private flushTimer: ReturnType<typeof setTimeout> | undefined;
  private firstPendingAt: number | undefined;

  constructor(private readonly options: SchedulerOptions = defaultSchedulerOptions) {}

  /** Nghe các nhóm; trả hàm hủy nghe. */
  subscribe(topics: readonly string[], minIntervalMs: number, run: () => void): () => void {
    const subscriber: Subscriber = { topics: new Set(topics), minIntervalMs, run, dirty: false, lastRun: 0, timer: undefined };
    this.subscribers.add(subscriber);
    return () => {
      clearTimeout(subscriber.timer);
      this.subscribers.delete(subscriber);
    };
  }

  /** Máy chủ báo các nhóm vừa đổi. */
  notify(topics: readonly string[]): void {
    let any = false;
    for (const subscriber of this.subscribers) {
      if (topics.some((t) => subscriber.topics.has(t))) {
        subscriber.dirty = true;
        any = true;
      }
    }
    if (any) this.schedule();
  }

  /** Có thể đã lỡ tín hiệu (mất kết nối, tab ẩn lâu): mọi phần tử nghe tải lại một lần. */
  notifyAll(): void {
    if (this.subscribers.size === 0) return;
    for (const subscriber of this.subscribers) subscriber.dirty = true;
    this.schedule();
  }

  setHidden(hidden: boolean): void {
    const wasHidden = this.hidden;
    this.hidden = hidden;
    if (wasHidden && !hidden) this.flush(); // quay lại tab: tải ngay phần đã đổi trong lúc ẩn
  }

  dispose(): void {
    clearTimeout(this.flushTimer);
    for (const subscriber of this.subscribers) clearTimeout(subscriber.timer);
    this.subscribers.clear();
  }

  private schedule(): void {
    const now = Date.now();
    this.firstPendingAt ??= now;
    const remaining = this.options.maxWaitMs - (now - this.firstPendingAt);
    clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => this.flush(), Math.max(0, Math.min(this.options.debounceMs, remaining)));
  }

  private flush(): void {
    clearTimeout(this.flushTimer);
    this.flushTimer = undefined;
    this.firstPendingAt = undefined;
    if (this.hidden) return; // giữ "dirty", chạy khi quay lại tab

    const now = Date.now();
    for (const subscriber of this.subscribers) {
      if (!subscriber.dirty || subscriber.timer !== undefined) continue;
      const wait = subscriber.lastRun + subscriber.minIntervalMs - now;
      if (wait <= 0) {
        this.run(subscriber);
      } else {
        subscriber.timer = setTimeout(() => {
          subscriber.timer = undefined;
          if (!subscriber.dirty) return;
          if (this.hidden) return; // chạy khi quay lại tab (setHidden → flush)
          this.run(subscriber);
        }, wait);
      }
    }
  }

  private run(subscriber: Subscriber): void {
    subscriber.dirty = false;
    subscriber.lastRun = Date.now();
    try {
      subscriber.run();
    } catch {
      // một phần tử lỗi không làm hỏng các phần tử khác
    }
  }
}
