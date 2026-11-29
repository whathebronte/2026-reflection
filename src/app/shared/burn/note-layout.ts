/**
 * Works out how a typed note sits on the paper: how big the writing is, and where each line
 * breaks. The typing box and the burning animation both use this, so the words are in exactly
 * the same place when the fire starts.
 *
 * It measures with a hidden copy of the text styled like the real box, so line breaks match
 * what the browser draws. No words are stored anywhere.
 */

export interface NoteLayout {
  /** Font size in CSS pixels. */
  fontPx: number;
  /** Height of each line in CSS pixels. */
  lineHeightPx: number;
  /** The text of each line as it wraps. */
  lines: string[];
  /** Total height of the block of text in CSS pixels. */
  heightPx: number;
}

/** Line spacing used when the font doesn't ask for its own. */
export const LINE_HEIGHT = 1.16;
export const MIN_FONT_PX = 16;
export const MAX_FONT_PX = 54;

/** Replaces anything that isn't a plain space (new lines, tabs) so the app does the formatting. */
export function cleanNote(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/^ /, '');
}

/** Groups characters into lines by where they sit vertically in a hidden copy of the text. */
export function readLines(mirror: HTMLElement): string[] {
  const node = mirror.firstChild;
  const text = node?.textContent ?? '';
  if (!node || !text) return [];
  const range = document.createRange();
  const lines: string[] = [];
  let top = Number.NaN;
  let current = '';
  for (let i = 0; i < text.length; i++) {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const rect = range.getClientRects()[0];
    const y = rect ? Math.round(rect.top) : top;
    if (Number.isNaN(top)) top = y;
    if (y !== top && current.trim()) {
      lines.push(current.trim());
      current = '';
      top = y;
    }
    current += text[i];
  }
  if (current.trim()) lines.push(current.trim());
  return lines;
}

/**
 * Finds the biggest font size at which the note fits the box, then reads its lines.
 * `mirror` must be a hidden element with the same font, width and wrapping as the typing box.
 */
export function layoutNote(
  mirror: HTMLElement,
  text: string,
  maxHeightPx: number,
  minPx = MIN_FONT_PX,
  maxPx = MAX_FONT_PX,
  lineHeight = LINE_HEIGHT,
): NoteLayout {
  mirror.textContent = text || ' ';
  const fits = (px: number): boolean => {
    mirror.style.fontSize = `${px}px`;
    mirror.style.lineHeight = String(lineHeight);
    return mirror.scrollHeight <= maxHeightPx + 0.5;
  };
  let lo = minPx;
  let hi = maxPx;
  if (fits(hi)) lo = hi;
  else {
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
  }
  const fontPx = Math.floor(lo * 2) / 2;
  mirror.style.fontSize = `${fontPx}px`;
  const lines = text ? readLines(mirror) : [];
  return {
    fontPx,
    lineHeightPx: fontPx * lineHeight,
    lines,
    heightPx: mirror.scrollHeight,
  };
}
