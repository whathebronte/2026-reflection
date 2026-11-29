/**
 * The handwriting font used on the "I'm leaving behind" paper.
 *
 * Browsers only download a font when something first uses it, so without help the paper would
 * show its first words in a fallback font and then jump to the handwriting once it arrived.
 * Two things prevent that: the game starts the download early (while people are still on the
 * first cards), and the paper stays blank until the font is ready.
 */
const NOTE_FONT = "'Reenie Beanie'";
/** Characters used to ask the browser to fetch the right part of the font file. */
const SAMPLE = "type here I'm leaving behind abcdefghijklmnopqrstuvwxyz";

let inFlight: Promise<void> | null = null;

function fontSet(): FontFaceSet | undefined {
  return typeof document === 'undefined' ? undefined : document.fonts;
}

/** True when the handwriting is ready to draw, or when this browser has no font loading to wait for. */
export function isNoteFontReady(): boolean {
  const fonts = fontSet();
  if (!fonts) return true;
  try {
    return fonts.check(`40px ${NOTE_FONT}`, SAMPLE);
  } catch {
    return true;
  }
}

/**
 * Starts loading the handwriting and resolves once it is ready. If it takes longer than
 * `timeoutMs` (a very slow connection) it resolves anyway, so the paper is never left blank.
 */
export function loadNoteFont(timeoutMs = 2500): Promise<void> {
  const fonts = fontSet();
  if (!fonts || isNoteFontReady()) return Promise.resolve();
  if (!inFlight) {
    const load = fonts.load(`40px ${NOTE_FONT}`, SAMPLE).then(
      () => undefined,
      () => undefined,
    );
    const giveUp = new Promise<void>((resolve) => setTimeout(resolve, timeoutMs));
    inFlight = Promise.race([load, giveUp]).finally(() => {
      inFlight = null;
    });
  }
  return inFlight;
}
