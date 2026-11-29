import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { BurnRenderer } from '../../shared/burn/burn-renderer';
import { BurnSound } from '../../shared/burn/burn-sound';
import { SoundSettings } from '../../services/sound-settings';
import { tick } from '../../shared/haptics';
import { LINE_HEIGHT, NoteLayout, cleanNote, layoutNote } from '../../shared/burn/note-layout';

/** Sizes of the paper's padding, in CSS pixels. */
const PAD_X = 26;
const PAD_Y = 22;

/** How long the button flares and the paper warms before it catches fire. */
const IGNITE_MS = 650;

/** Shown faintly on the empty paper. */
const PROMPT = 'type here';

/**
 * "Leave it behind": type something on a sheet of paper and watch it burn.
 * The words live only on this screen. They are never saved or sent, and are cleared after burning.
 */
@Component({
  selector: 'app-burn-ritual',
  host: {
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'burn-title',
    '(keydown.escape)': 'close()',
  },
  template: `
    <canvas #glfire class="fire" aria-hidden="true"></canvas>
    <canvas #fire class="fire" aria-hidden="true"></canvas>
    @if (stage() !== 'done') {
      <h2 id="burn-title">I'm leaving behind…</h2>
      <div
        class="sheet"
        #sheet
        [class.hidden]="stage() === 'burning'"
        [class.warming]="stage() === 'igniting'"
      >
        <div class="mirror" #mirror aria-hidden="true"></div>
        <textarea
          #words
          rows="1"
          maxlength="160"
          aria-label="The thing you want to leave behind"
          [placeholder]="prompt"
          [value]="text()"
          [style.font-size.px]="fontPx()"
          [style.height.px]="boxHeight()"
          (input)="onInput(words.value)"
          (keydown.enter)="$event.preventDefault()"
          [disabled]="stage() !== 'write'"
        ></textarea>
      </div>
      <p
        class="privacy"
        [class.hidden]="stage() === 'burning'"
        [class.fading]="stage() === 'igniting'"
      >
        100% private. nothing is saved or sent.
      </p>
      <div
        class="buttons"
        [class.hidden]="stage() === 'burning'"
        [class.fading]="stage() === 'igniting'"
      >
        <button
          type="button"
          class="primary"
          [class.lit]="stage() === 'igniting'"
          [disabled]="!text().trim() || stage() !== 'write'"
          (click)="burn()"
        >
          Burn it
        </button>
        <button type="button" class="ghost" [disabled]="stage() !== 'write'" (click)="close()">
          Back
        </button>
      </div>
    } @else {
      <div class="done">
        <h2 id="burn-title">It's gone.</h2>
        <p>Let it stay in 2026.</p>
        <div class="buttons">
          <button type="button" class="primary" (click)="again()">Burn another</button>
          <button type="button" class="ghost" (click)="close()">Back</button>
        </div>
      </div>
    }
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 30;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: calc(64px + env(safe-area-inset-top, 0px)) 22px
        calc(26px + env(safe-area-inset-bottom, 0px));
      background: #140f0d;
      color: #f4ede4;
      text-align: center;
    }
    h2 {
      margin: 0;
      font-size: 28px;
      font-weight: 800;
      line-height: 1.1;
      letter-spacing: -0.02em;
    }
    p {
      max-width: 290px;
      margin: 8px 0 0;
      font-size: 14px;
      color: #bdb0a3;
    }
    .privacy {
      margin: -4px 0 16px;
      font-size: 13px;
      letter-spacing: 0.01em;
    }
    .fire {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }
    .sheet {
      position: relative;
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      width: min(86%, 360px);
      max-height: 330px;
      margin: 20px 0 18px;
      padding: 22px 26px;
      border-radius: 3px;
      background: #fbf6ec;
      box-shadow: 0 18px 30px -14px rgba(0, 0, 0, 0.7);
    }
    .hidden {
      visibility: hidden;
    }
    .fading {
      opacity: 0;
      transition: opacity 0.35s ease-out;
    }
    /* Pressing "Burn it": the paper warms from its bottom edge and gives a small shiver. */
    .sheet.warming {
      animation: shiver 0.65s ease-in both;
    }
    .sheet.warming::after {
      content: '';
      position: absolute;
      inset: 0;
      border-radius: inherit;
      pointer-events: none;
      background: linear-gradient(
        to top,
        rgba(255, 120, 30, 0.7),
        rgba(255, 170, 70, 0.18) 42%,
        transparent 70%
      );
      animation: warm 0.65s ease-in both;
    }
    @keyframes warm {
      from {
        opacity: 0;
      }
      to {
        opacity: 1;
      }
    }
    @keyframes shiver {
      0% {
        transform: none;
        box-shadow: 0 18px 30px -14px rgba(0, 0, 0, 0.7);
      }
      30% {
        transform: translate(-1px, 0) rotate(-0.25deg);
      }
      55% {
        transform: translate(1.5px, -1px) rotate(0.3deg);
      }
      80% {
        transform: translate(-1.5px, 0) rotate(-0.35deg);
        box-shadow: 0 10px 46px -6px rgba(255, 110, 30, 0.75);
      }
      100% {
        transform: scale(1.012);
        box-shadow: 0 6px 60px 0 rgba(255, 120, 30, 0.9);
      }
    }
    /* The pressed button flares like a struck match, and a ring of heat spreads from it. */
    .primary.lit:disabled {
      opacity: 1;
    }
    .primary.lit {
      animation: flare 0.65s ease-out both;
    }
    @keyframes flare {
      0% {
        background: #ff6a2b;
        box-shadow: 0 0 0 0 rgba(255, 150, 60, 0.85);
      }
      60% {
        background: #ff3d1a;
        box-shadow: 0 0 0 22px rgba(255, 150, 60, 0);
      }
      100% {
        background: #ff3d1a;
        box-shadow: 0 0 0 30px rgba(255, 150, 60, 0);
      }
    }
    /* The note's handwriting. Set once here so the typing box, the measuring copy and the
       burning paper all use the same font. */
    .sheet {
      --note-font: 'Reenie Beanie', 'Inter Variable', Inter, system-ui, sans-serif;
      /* Handwriting with tall loops needs more room between lines. */
      --note-line: 1.16;
    }
    textarea,
    .mirror {
      width: 100%;
      padding: 0;
      border: 0;
      font-family: var(--note-font);
      font-weight: 400;
      line-height: var(--note-line);
      text-align: center;
      overflow-wrap: anywhere;
    }
    textarea {
      display: block;
      background: transparent;
      color: #23305e;
      caret-color: #23305e;
      resize: none;
      outline: none;
      overflow: hidden;
    }
    textarea::placeholder {
      color: rgba(35, 48, 94, 0.4);
    }
    .mirror {
      position: absolute;
      left: 26px;
      right: 26px;
      top: 0;
      visibility: hidden;
      pointer-events: none;
      white-space: pre-wrap;
    }
    .buttons {
      position: relative;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 10px;
    }
    button {
      padding: 11px 20px;
      border: 0;
      border-radius: 999px;
      font: inherit;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.4;
      cursor: default;
    }
    button:focus-visible {
      outline: 2px solid #f4ede4;
      outline-offset: 2px;
    }
    .primary {
      background: var(--red);
      color: #fff;
    }
    .ghost {
      border: 1px solid rgba(244, 237, 228, 0.3);
      background: transparent;
      color: #f4ede4;
    }
    .done {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      animation: fade-in 1.2s ease-out both;
    }
    @keyframes fade-in {
      from {
        opacity: 0;
        transform: translateY(6px);
      }
    }
    .done .buttons {
      margin-top: 18px;
    }
  `,
})
export class BurnRitual {
  readonly closed = output<void>();
  protected readonly stage = signal<'write' | 'igniting' | 'burning' | 'done'>('write');
  protected readonly text = signal('');
  protected readonly prompt = PROMPT;
  private readonly fire = viewChild.required<ElementRef<HTMLCanvasElement>>('fire');
  private readonly glFire = viewChild.required<ElementRef<HTMLCanvasElement>>('glfire');
  private readonly sheet = viewChild<ElementRef<HTMLElement>>('sheet');
  private readonly words = viewChild<ElementRef<HTMLTextAreaElement>>('words');
  private readonly host: HTMLElement = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly mirror = viewChild<ElementRef<HTMLElement>>('mirror');
  private readonly renderer = new BurnRenderer();
  private readonly sound = new BurnSound();
  private readonly soundSettings = inject(SoundSettings);
  /** Size of the handwriting, which shrinks as the note gets longer. */
  protected readonly fontPx = signal(40);
  protected readonly boxHeight = signal(Math.round(40 * LINE_HEIGHT));
  private layout: NoteLayout | null = null;

  constructor() {
    afterNextRender(() => this.words()?.nativeElement.focus());
    inject(DestroyRef).onDestroy(() => {
      this.renderer.cancel();
      this.sound.dispose();
    });
    // Turning the sound off in the menu silences a burn that is already playing.
    effect(() => {
      this.sound.muted = !this.soundSettings.on();
    });
    // Re-fit whenever the words change, and once more when the handwriting font has loaded.
    effect(() => {
      this.text();
      this.fit();
    });
    afterNextRender(() => {
      document.fonts?.ready.then(() => this.fit()).catch(() => undefined);
    });
  }

  protected onInput(value: string): void {
    const cleaned = cleanNote(value);
    if (cleaned !== value && this.words()) this.words()!.nativeElement.value = cleaned;
    this.text.set(cleaned);
  }

  /** Sizes the handwriting so the whole note fits the paper, and centres it. */
  private fit(): void {
    const mirror = this.mirror()?.nativeElement;
    const sheet = this.sheet()?.nativeElement;
    if (!mirror || !sheet) return;
    mirror.style.width = `${sheet.clientWidth - PAD_X * 2}px`;
    const room = sheet.clientHeight - PAD_Y * 2;
    const spacing =
      parseFloat(getComputedStyle(sheet).getPropertyValue('--note-line')) || LINE_HEIGHT;
    mirror.style.fontFamily = 'var(--note-font)';
    // While the paper is empty, fit the prompt instead, so all of it shows.
    const shown = this.text() || PROMPT;
    // The empty prompt stays modest in size; real notes can use the full range.
    this.layout = layoutNote(mirror, shown, room, undefined, this.text() ? undefined : 34, spacing);
    if (!this.text()) this.layout = { ...this.layout, lines: [] };
    this.fontPx.set(this.layout.fontPx);
    this.boxHeight.set(Math.round(this.layout.heightPx));
  }

  protected async burn(): Promise<void> {
    // Browsers only allow sound that starts inside the tap itself, so wake audio up first,
    // before anything waits.
    this.sound.prime();
    const words = this.text().trim();
    const sheet = this.sheet()?.nativeElement;
    if (!words || !sheet) return;
    this.fit();
    const note = this.layout;
    const font = getComputedStyle(this.words()!.nativeElement).fontFamily;
    const area = this.host.getBoundingClientRect();
    const paper = sheet.getBoundingClientRect();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The press lights the paper: the button flares, the paper warms and shivers, the
    // other controls fade. Then the fire takes hold.
    this.stage.set('igniting');
    tick(30);
    // The match strike lines up with the button's flare. Sound plays even with reduced
    // motion, because that setting is about movement on screen.
    this.sound.play();
    if (!reduced) await new Promise((r) => setTimeout(r, IGNITE_MS));
    this.stage.set('burning');
    if (reduced) {
      await new Promise((r) => setTimeout(r, 400));
    } else {
      await document.fonts?.load(`${note?.fontPx ?? 32}px ${font}`, words).catch(() => undefined);
      if (note) {
        await this.renderer.burn(
          this.fire().nativeElement,
          area,
          paper,
          note,
          font,
          this.glFire().nativeElement,
        );
      }
    }
    this.text.set('');
    this.stage.set('done');
  }

  protected again(): void {
    this.text.set('');
    this.stage.set('write');
    afterNextRenderFocus(() => this.words()?.nativeElement.focus());
  }

  protected close(): void {
    if (this.stage() === 'burning' || this.stage() === 'igniting') return;
    this.renderer.cancel();
    this.text.set('');
    this.closed.emit();
  }
}

/** Focus after Angular has drawn the textarea again. */
function afterNextRenderFocus(fn: () => void): void {
  setTimeout(fn, 0);
}
