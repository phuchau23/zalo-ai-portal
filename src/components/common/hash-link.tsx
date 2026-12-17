"use client";

import type { AnchorHTMLAttributes, MouseEvent } from "react";

/** Có nên trượt mượt không: tôn trọng cài đặt "giảm chuyển động" của máy. */
export function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
}

/**
 * Link tới một mục trong CÙNG trang (`href="#id"`): trượt mượt tới mục thay vì nhảy giật, URL vẫn đổi theo #id.
 * Không bật `scroll-behavior: smooth` cho cả trang vì vùng cuộn là <main>: mọi lần đổi trang, tự cuộn (khung chat
 * xuống cuối...) cũng sẽ trượt theo, thấy ì. Giữ Ctrl/Cmd/Shift (mở tab mới...) → để trình duyệt tự xử lý.
 */
export function HashLink({ href, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  function handleClick(e: MouseEvent<HTMLAnchorElement>) {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!href.startsWith("#")) return;
    const target = document.getElementById(decodeURIComponent(href.slice(1)));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
    // replaceState (không thêm lịch sử): bấm "Quay lại" về trang trước chứ không lùi qua từng mục.
    window.history.replaceState(window.history.state, "", href);
  }

  return <a href={href} onClick={handleClick} {...props} />;
}
