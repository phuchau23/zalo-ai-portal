/**
 * So sánh hai đoạn chữ theo TỪ (như "word diff" của GitHub) để trang duyệt nhập tô đúng phần bị bớt / được thêm thay vì gạch cả câu.
 * Thuật toán: dãy con chung dài nhất (LCS) trên các từ + khoảng trắng. Đoạn quá dài (tích số từ > 200.000) thì coi cả đoạn là đổi
 * — tránh tốn bộ nhớ trên điện thoại.
 */
export type DiffSegment = { text: string; changed: boolean };

const MaxCells = 200_000;

function tokenize(text: string): string[] {
  return text.split(/(\s+)/).filter((t) => t !== "");
}

function push(list: DiffSegment[], text: string, changed: boolean) {
  const last = list[list.length - 1];
  if (last && last.changed === changed) last.text += text;
  else list.push({ text, changed });
}

/** Phần chung giữ nguyên, phần chỉ có ở `before` = bị bớt, chỉ có ở `after` = được thêm. Chuỗi rỗng → mảng rỗng. */
export function diffWords(before: string, after: string): { before: DiffSegment[]; after: DiffSegment[] } {
  const a = tokenize(before);
  const b = tokenize(after);
  if (a.length * b.length > MaxCells) {
    return { before: before ? [{ text: before, changed: true }] : [], after: after ? [{ text: after, changed: true }] : [] };
  }

  const n = a.length;
  const m = b.length;
  const lcs = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }

  const left: DiffSegment[] = [];
  const right: DiffSegment[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      push(left, a[i], false);
      push(right, b[j], false);
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      push(left, a[i++], true);
    } else {
      push(right, b[j++], true);
    }
  }

  while (i < n) push(left, a[i++], true);
  while (j < m) push(right, b[j++], true);
  return { before: left, after: right };
}

/** Giá trị ngắn một dòng (giá, thời lượng, mã) → hiện gọn "cũ → mới" trên một hàng thay vì hai khung. */
export function isShortValue(...values: string[]): boolean {
  return values.every((v) => v.length <= 40 && !v.includes("\n"));
}
