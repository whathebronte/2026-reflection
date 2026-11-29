import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { BurnRenderer } from '../../shared/burn/burn-renderer';

const FONT = "'Inter Variable', Inter, system-ui, sans-serif";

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
      <h2 id="burn-title">Leave it behind</h2>
      <p>
        Type one thing you want to let go of. It stays on this phone and is never saved or sent.
      </p>
      <div class="sheet" #sheet [class.hidden]="stage() === 'burning'">
        <textarea
          #words
          maxlength="160"
          aria-label="The thing you want to leave behind"
          placeholder="I'm leaving behind..."
          [value]="text()"
          (input)="text.set(words.value)"
          [disabled]="stage() === 'burning'"
        ></textarea>
      </div>
      <div class="buttons" [class.hidden]="stage() === 'burning'">
        <button
          type="button"
          class="primary"
          [disabled]="!text().trim() || stage() === 'burning'"
          (click)="burn()"
        >
          Burn it
        </button>
        <button type="button" class="ghost" [disabled]="stage() === 'burning'" (click)="close()">
          Back to the cards
        </button>
      </div>
      <p class="small" [class.hidden]="stage() === 'burning'">
        Burning real paper? Do it over a sink or a fire-safe bowl.
      </p>
    } @else {
      <div class="done">
        <h2 id="burn-title">It's gone.</h2>
        <p>Let it stay in 2026.</p>
        <div class="buttons">
          <button type="button" class="primary" (click)="again()">Burn another</button>
          <button type="button" class="ghost" (click)="close()">Back to the cards</button>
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
      width: min(86%, 360px);
      max-height: 330px;
      margin: 20px 0 18px;
      border-radius: 3px;
      background: #fbf6ec
        repeating-linear-gradient(transparent 0 31px, rgba(60, 90, 160, 0.18) 31px 32px);
      background-position: 0 6px;
      box-shadow: 0 18px 30px -14px rgba(0, 0, 0, 0.7);
    }
    .hidden {
      visibility: hidden;
    }
    textarea {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      padding: 6px 18px;
      border: 0;
      background: transparent;
      color: #23305e;
      font:
        500 18px/32px 'Inter Variable',
        Inter,
        sans-serif;
      resize: none;
      outline: none;
    }
    textarea::placeholder {
      color: rgba(35, 48, 94, 0.4);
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
    .small {
      margin-top: 14px;
      font-size: 12px;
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
  protected readonly stage = signal<'write' | 'burning' | 'done'>('write');
  protected readonly text = signal('');
  private readonly fire = viewChild.required<ElementRef<HTMLCanvasElement>>('fire');
  private readonly glFire = viewChild.required<ElementRef<HTMLCanvasElement>>('glfire');
  private readonly sheet = viewChild<ElementRef<HTMLElement>>('sheet');
  private readonly words = viewChild<ElementRef<HTMLTextAreaElement>>('words');
  private readonly host: HTMLElement = inject(ElementRef<HTMLElement>).nativeElement;
  private readonly renderer = new BurnRenderer();

  constructor() {
    afterNextRender(() => this.words()?.nativeElement.focus());
    inject(DestroyRef).onDestroy(() => this.renderer.cancel());
  }

  protected async burn(): Promise<void> {
    const words = this.text().trim();
    const sheet = this.sheet()?.nativeElement;
    if (!words || !sheet) return;
    const area = this.host.getBoundingClientRect();
    const paper = sheet.getBoundingClientRect();
    this.stage.set('burning');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await new Promise((r) => setTimeout(r, 400));
    } else {
      await document.fonts?.load(`500 18px ${FONT}`).catch(() => undefined);
      await this.renderer.burn(
        this.fire().nativeElement,
        area,
        paper,
        words,
        FONT,
        this.glFire().nativeElement,
      );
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
    if (this.stage() === 'burning') return;
    this.renderer.cancel();
    this.text.set('');
    this.closed.emit();
  }
}

/** Focus after Angular has drawn the textarea again. */
function afterNextRenderFocus(fn: () => void): void {
  setTimeout(fn, 0);
}
