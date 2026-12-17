import { useCallback, useSyncExternalStore } from "react";

/**
 * Kiểu giao diện mỗi người tự chọn (trang Tài khoản hoặc menu tài khoản ở thanh bên):
 * - "glass": Kính trong — nền màu, thẻ kính mờ (design.md § Kính → Trang bằng kính). Mặc định.
 * - "classic": Cổ điển — thẻ trắng đặc trên nền xám sương như ban đầu (Remi Bento).
 * Lưu trên trình duyệt này (localStorage), không lưu lên máy chủ: là sở thích hiển thị, không phải dữ liệu doanh nghiệp.
 */
export type Appearance = "glass" | "classic";

export const defaultAppearance: Appearance = "glass";
const storageKey = "appearance:style";
const changeEvent = "remi:appearance";

/** Giá trị đọc từ bộ nhớ trình duyệt → kiểu hợp lệ (giá trị lạ / trống → mặc định). */
export function parseAppearance(value: string | null | undefined): Appearance {
  return value === "classic" || value === "glass" ? value : defaultAppearance;
}

// Lựa chọn trong phiên: dùng khi trình duyệt chặn localStorage (chế độ riêng tư...) để bấm chọn vẫn có tác dụng tới khi tải lại trang.
let current: Appearance | null = null;

function read(): Appearance {
  if (current) return current;
  try {
    current = parseAppearance(window.localStorage.getItem(storageKey));
  } catch {
    current = defaultAppearance;
  }
  return current;
}

function subscribe(onChange: () => void) {
  // Tab khác đổi lựa chọn → tab này đổi theo.
  function onStorage(event: StorageEvent) {
    if (event.key !== storageKey) return;
    current = parseAppearance(event.newValue);
    onChange();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changeEvent, onChange);
  };
}

/** Kiểu giao diện đang chọn + hàm đổi (đổi là áp dụng ngay cho cả app, mọi thành phần đang dùng hook này cùng cập nhật). */
export function useAppearance(): [Appearance, (next: Appearance) => void] {
  const appearance = useSyncExternalStore(subscribe, read, () => defaultAppearance);
  const setAppearance = useCallback((next: Appearance) => {
    current = next;
    try {
      window.localStorage.setItem(storageKey, next);
    } catch {
      // Không lưu được thì chỉ giữ trong phiên này.
    }
    window.dispatchEvent(new Event(changeEvent));
  }, []);
  return [appearance, setAppearance];
}
