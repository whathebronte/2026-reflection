import { Component, input, output } from '@angular/core';
import { CardView } from '../../models/game';

/** Draws one card: small label at the top, the main text in the middle, the deck name at the bottom. */
@Component({
  selector: 'app-card-face',
  template: `
    <div class="head">
      <span>{{ view().headLeft }}</span><span>{{ view().headRight }}</span>
    </div>
    <div class="body">
      @switch (view().layout) {
        @case ('title') {
          <p class="title">
            {{ view().main }}<br /><span>{{ view().sub }}</span>
          </p>
        }
        @case ('question') {
          <p class="question">{{ view().main }}</p>
          @if (view().sub) {
            <p class="desc">{{ view().sub }}</p>
          }
          @if (view().offerBurn) {
            <button class="burn" type="button" (click)="burn.emit()">Burn it on screen</button>
          }
        }
        @case ('lead') {
          <p class="lead">{{ view().main }}</p>
          @if (view().sub) {
            <p class="desc">{{ view().sub }}</p>
          }
        }
        @case ('level') {
          <p class="kicker">{{ view().kicker }}</p>
          <p class="name">{{ view().main }}</p>
          <p class="desc">{{ view().sub }}</p>
          <span class="cta">{{ view().cta }}</span>
        }
        @default {
          <p class="name">{{ view().main }}</p>
          <p class="desc">{{ view().sub }}</p>
        }
      }
    </div>
    <div class="foot">{{ view().footer }}</div>
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      display: grid;
      grid-template-rows: auto 1fr auto;
      padding: 22px 24px 20px;
    }
    .head {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      min-height: 16px;
      font-size: 12px;
      font-weight: 600;
      opacity: 0.78;
    }
    .body {
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      gap: 14px;
      text-align: center;
    }
    .foot {
      text-align: center;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      opacity: 0.55;
    }
    p {
      margin: 0;
      text-wrap: balance;
    }
    .title {
      font-size: clamp(34px, 11cqw, 44px);
      font-weight: 800;
      line-height: 1.04;
      letter-spacing: -0.012em;
    }
    .title span {
      font-weight: 400;
      opacity: 0.72;
    }
    .question {
      max-width: 16ch;
      font-size: clamp(21px, 6.6cqw, 28px);
      font-weight: 700;
      line-height: 1.25;
      letter-spacing: -0.018em;
    }
    .lead {
      max-width: 17ch;
      font-size: clamp(19px, 5.8cqw, 23px);
      font-weight: 700;
      line-height: 1.3;
      letter-spacing: -0.015em;
    }
    .name {
      font-size: clamp(30px, 10cqw, 40px);
      font-weight: 800;
      line-height: 1.02;
      letter-spacing: -0.03em;
    }
    .kicker {
      margin-bottom: -6px;
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      opacity: 0.8;
    }
    .cta {
      margin-top: 18px;
      padding: 9px 18px;
      border: 1.5px solid rgba(255, 255, 255, 0.7);
      border-radius: 999px;
      font-size: 14px;
      font-weight: 600;
    }
    .desc {
      max-width: 22ch;
      font-size: 15px;
      line-height: 1.45;
      opacity: 0.88;
    }
    .burn {
      border: 0;
      border-radius: 999px;
      padding: 10px 18px;
      background: var(--red);
      color: #fff;
      font: inherit;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .burn:focus-visible {
      outline: 2px solid var(--red);
      outline-offset: 3px;
    }
  `,
})
export class CardFace {
  readonly view = input.required<CardView>();
  readonly burn = output<void>();
}
