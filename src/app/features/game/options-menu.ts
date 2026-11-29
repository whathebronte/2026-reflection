import { Component, input, output } from '@angular/core';
import { CREDIT, MODE_OPTIONS } from '../../data/copy';
import { LEVELS, LEVEL_IDS } from '../../data/levels';
import { LevelId, PlayMode } from '../../models/card';

/** The ⋯ menu: everything you might need that isn't a gesture. */
@Component({
  selector: 'app-options-menu',
  template: `
    <button type="button" class="item" [disabled]="!canUndo()" (click)="undo.emit()">Undo</button>
    <div class="sep"></div>
    <p class="label" id="lv">Jump to level</p>
    <div class="chips" role="group" aria-labelledby="lv">
      @for (id of levelIds; track id) {
        <button
          type="button"
          class="chip"
          [class.on]="id === level()"
          [attr.aria-pressed]="id === level()"
          (click)="jump.emit(id)"
        >
          {{ id }}. {{ shortName(id) }}
        </button>
      }
    </div>
    <p class="label" id="md">Who's playing</p>
    <div class="chips" role="group" aria-labelledby="md">
      @for (o of modes; track o.mode) {
        <button
          type="button"
          class="chip"
          [class.on]="o.mode === mode()"
          [attr.aria-pressed]="o.mode === mode()"
          (click)="changeMode.emit(o.mode)"
        >
          {{ o.label }}
        </button>
      }
    </div>
    <div class="sep"></div>
    <button type="button" class="item" (click)="finalCard.emit()">Final card</button>
    <button type="button" class="item" (click)="practice.emit()">Tutorial</button>
    <button type="button" class="item" (click)="restart.emit()">Restart</button>
    <button type="button" class="item" (click)="share.emit()">Share</button>
    <button
      type="button"
      class="item"
      role="switch"
      [attr.aria-checked]="soundOn()"
      (click)="toggleSound.emit()"
    >
      Sound {{ soundOn() ? 'on' : 'off' }}
    </button>
    <div class="sep"></div>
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
  `,
  styles: `
    .credit {
      margin: 0;
      padding: 8px 10px 4px;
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
      color: var(--ink);
      text-decoration: underline;
      text-underline-offset: 3px;
    }
    :host {
      position: absolute;
      top: 56px;
      right: 16px;
      z-index: 20;
      width: 272px;
      padding: 8px;
      border: 1px solid var(--line);
      border-radius: 18px;
      background: var(--panel);
      color: var(--ink);
      box-shadow: 0 24px 48px -20px rgba(0, 0, 0, 0.4);
      font-size: 14px;
      animation: menu-in 0.16s ease-out;
    }
    .item {
      display: block;
      width: 100%;
      padding: 9px 10px;
      border: 0;
      border-radius: 10px;
      background: none;
      color: inherit;
      font: inherit;
      text-align: left;
      cursor: pointer;
    }
    .item:hover:not(:disabled) {
      background: var(--bg);
    }
    .item:disabled {
      opacity: 0.4;
      cursor: default;
    }
    .label {
      margin: 6px 10px 4px;
      font-size: 12px;
      color: var(--muted);
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      padding: 0 8px 6px;
    }
    .chip {
      padding: 4px 10px;
      border: 1px solid var(--line);
      border-radius: 999px;
      background: none;
      color: inherit;
      font: inherit;
      font-size: 13px;
      cursor: pointer;
    }
    .chip.on {
      border-color: var(--red);
      background: var(--red);
      color: #fff;
    }
    .item:focus-visible,
    .chip:focus-visible {
      outline: 2px solid var(--red);
      outline-offset: 1px;
    }
    .sep {
      height: 1px;
      margin: 4px 6px;
      background: var(--line);
    }
    @keyframes menu-in {
      from {
        opacity: 0;
        transform: translateY(-4px);
      }
    }
  `,
})
export class OptionsMenu {
  readonly level = input<LevelId | null>(null);
  readonly mode = input.required<PlayMode>();
  readonly canUndo = input(false);
  readonly soundOn = input(true);
  readonly undo = output<void>();
  readonly jump = output<LevelId>();
  readonly changeMode = output<PlayMode>();
  readonly finalCard = output<void>();
  readonly practice = output<void>();
  readonly restart = output<void>();
  readonly share = output<void>();
  readonly toggleSound = output<void>();

  protected readonly levelIds = LEVEL_IDS;
  protected readonly modes = MODE_OPTIONS;
  protected readonly credit = CREDIT;
  protected shortName(id: LevelId): string {
    return LEVELS[id].name.replace(/^The /, '');
  }
}
