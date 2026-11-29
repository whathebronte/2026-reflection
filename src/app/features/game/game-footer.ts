import { Component, input, output } from '@angular/core';
import { PlayMode } from '../../models/card';
import { FooterView } from '../../models/game';
import { CREDIT } from '../../data/copy';

/** The one quiet line under the card: who's playing, a tip, or progress. */
@Component({
  selector: 'app-game-footer',
  template: `
    @switch (view().kind) {
      @case ('modes') {
        <p class="ask" id="who">Who's playing?</p>
        <div class="modes" role="group" aria-labelledby="who">
          @for (o of modeOptions(); track o.mode) {
            <button type="button" class="mode" (click)="chooseMode.emit(o.mode)">
              {{ o.label }}<small>{{ o.hint }}</small>
            </button>
          }
        </div>
      }
      @case ('tip') {
        <p class="tip">{{ tipText() }}</p>
        @if (canSkip()) {
          <button type="button" class="link" (click)="skipPractice.emit()">Skip practice</button>
        }
      }
      @case ('progress') {
        <div class="bars" aria-hidden="true">
          @for (f of fills(); track $index) {
            <i><b [style.width.%]="f * 100"></b></i>
          }
        </div>
        <span class="label">{{ progressLabel() }}</span>
      }
      @case ('end') {
        <div class="end-actions">
          <button type="button" class="mode again" (click)="playAgain.emit()">Play again</button>
          <button type="button" class="mode share" (click)="share.emit()">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 11v8a2 2 0 002 2h10a2 2 0 002-2v-8"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            {{ copied() ? 'Copied' : 'Share' }}
          </button>
        </div>
        <p class="credit">
          by
          <a
            [href]="credit.instagram"
            target="_blank"
            rel="noopener"
            aria-label="@whathebronte on Instagram (opens in a new tab)"
            >{{ credit.handle }}</a
          >
        </p>
      }
    }
  `,
  styles: `
    .credit {
      font-size: 14px;
      font-weight: 400;
      color: var(--muted);
    }
    .credit a {
      color: var(--ink);
      font-weight: 400;
      text-decoration: none;
    }
    .credit a:hover,
    .credit a:focus-visible {
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      min-height: 128px;
      padding: 6px 24px 30px;
      text-align: center;
    }
    p {
      margin: 0;
    }
    .ask {
      font-size: 14px;
      font-weight: 500;
      color: var(--muted);
    }
    .modes {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      width: 100%;
      max-width: 330px;
    }
    .mode {
      padding: 12px 6px;
      border: 1px solid var(--line);
      border-radius: 14px;
      background: var(--panel);
      color: var(--ink);
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition:
        border-color 0.2s,
        transform 0.2s;
    }
    .mode:hover {
      border-color: var(--red);
    }
    .mode:active {
      transform: scale(0.97);
    }
    .mode:focus-visible,
    .link:focus-visible {
      outline: 2px solid var(--red);
      outline-offset: 2px;
    }
    .mode small {
      display: block;
      margin-top: 2px;
      font-size: 12px;
      font-weight: 500;
      color: var(--muted);
    }
    .end-actions {
      display: flex;
      gap: 10px;
    }
    .again,
    .share {
      padding: 12px 22px;
    }
    .share {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      border-color: var(--red);
      background: var(--red);
      color: #fff;
    }
    .share:hover {
      border-color: var(--red);
    }
    .share svg {
      width: 17px;
      height: 17px;
    }
    .tip {
      max-width: 28ch;
      font-size: 15px;
      font-weight: 500;
    }
    .link {
      border: 0;
      background: none;
      padding: 2px;
      color: var(--muted);
      font: inherit;
      font-size: 13px;
      text-decoration: underline;
      text-underline-offset: 3px;
      cursor: pointer;
    }
    .bars {
      display: grid;
      grid-template-columns: repeat(3, 44px);
      gap: 6px;
    }
    .bars i {
      position: relative;
      height: 4px;
      overflow: hidden;
      border-radius: 2px;
      background: var(--line);
    }
    .bars b {
      position: absolute;
      inset: 0 auto 0 0;
      border-radius: 2px;
      background: var(--red);
      transition: width 0.3s;
    }
    .label {
      font-size: 13px;
      color: var(--muted);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class GameFooter {
  readonly view = input.required<FooterView>();
  readonly chooseMode = output<PlayMode>();
  readonly skipPractice = output<void>();
  readonly playAgain = output<void>();
  readonly share = output<void>();
  /** Shows "Copied" on the Share button briefly after the link has been copied. */
  readonly copied = input(false);
  protected readonly credit = CREDIT;

  protected modeOptions() {
    const v = this.view();
    return v.kind === 'modes' ? v.options : [];
  }
  protected tipText() {
    const v = this.view();
    return v.kind === 'tip' ? v.text : '';
  }
  protected canSkip() {
    const v = this.view();
    return v.kind === 'tip' && v.canSkipPractice;
  }
  protected fills() {
    const v = this.view();
    return v.kind === 'progress' ? v.fills : [];
  }
  protected progressLabel() {
    const v = this.view();
    return v.kind === 'progress' ? v.label : '';
  }
}
