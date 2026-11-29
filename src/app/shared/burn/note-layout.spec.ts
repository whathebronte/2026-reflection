import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LINE_HEIGHT, cleanNote, layoutNote, readLines } from './note-layout';

describe('cleanNote', () => {
  it('turns new lines and runs of spaces into single spaces', () => {
    expect(cleanNote('one\ntwo   three\t four')).toBe('one two three four');
  });

  it('drops a leading space so the note starts at the first letter', () => {
    expect(cleanNote('  hello')).toBe('hello');
  });
});

/**
 * The test environment has no page layout, so this fakes a simple one: every character is
 * half a font size wide, and text wraps when a line is full. Real layout is checked in a browser.
 */
describe('layoutNote', () => {
  const WIDTH = 240;
  let box: HTMLElement;
  const originalRects = Range.prototype.getClientRects;

  const charsPerLine = (): number =>
    Math.max(1, Math.floor(WIDTH / (parseFloat(box.style.fontSize) * 0.5)));

  beforeEach(() => {
    box = document.createElement('div');
    document.body.appendChild(box);
    Object.defineProperty(box, 'scrollHeight', {
      configurable: true,
      get: () =>
        Math.ceil((box.textContent ?? '').length / charsPerLine()) *
        parseFloat(box.style.fontSize) *
        LINE_HEIGHT,
    });
    Range.prototype.getClientRects = function (this: Range) {
      const line = Math.floor(this.startOffset / charsPerLine());
      return [{ top: line * 20 }] as unknown as DOMRectList;
    };
  });

  afterEach(() => {
    box.remove();
    Range.prototype.getClientRects = originalRects;
  });

  it('never picks a size outside the allowed range', () => {
    const { fontPx } = layoutNote(box, 'hello', 200, 16, 54);
    expect(fontPx).toBeGreaterThanOrEqual(16);
    expect(fontPx).toBeLessThanOrEqual(54);
  });

  it('uses bigger writing for a short note than a long one', () => {
    const short = layoutNote(box, 'one short line', 200).fontPx;
    const long = layoutNote(
      box,
      'a much longer note that needs plenty of room to wrap across the paper '.repeat(2),
      200,
    ).fontPx;
    expect(long).toBeLessThan(short);
  });

  it('keeps the block of text inside the room it was given', () => {
    const { heightPx } = layoutNote(
      box,
      'saying yes to things I do not want to do just to avoid letting people down',
      180,
    );
    expect(heightPx).toBeLessThanOrEqual(181);
  });

  it('keeps every word of the note when it reads the lines back', () => {
    const text = 'saying yes to things I do not want to do';
    layoutNote(box, text, 400, 20, 20);
    const lines = readLines(box);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join('').replace(/\s/g, '')).toBe(text.replace(/\s/g, ''));
  });

  it('returns no lines for an empty note', () => {
    expect(layoutNote(box, '', 200).lines).toEqual([]);
  });
});
