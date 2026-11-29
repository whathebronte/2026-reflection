import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Gesture, Move } from '../models/game';
import { GameService } from './game';

/** Runs a move the way the screen would: apply the change if the card moves. */
function play(move: Move): Move {
  if (move.kind === 'move') move.apply();
  return move;
}

describe('GameService', () => {
  let game: GameService;
  const gesture = (g: Gesture) => play(game.resolve(g));

  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    game = TestBed.inject(GameService);
  });

  function reachDeck(): void {
    play(game.chooseMode('group'));
    gesture('tap');
    play(game.skipPractice());
  }

  it('starts on the welcome card and will not move until someone picks who is playing', () => {
    expect(game.screen()).toBe('welcome');
    expect(game.resolve('next').kind).toBe('shake');
    play(game.chooseMode('partner'));
    expect(game.screen()).toBe('howto');
    expect(game.mode()).toBe('partner');
  });

  it('shows practice cards before the real deck the first time', () => {
    play(game.chooseMode('group'));
    gesture('tap');
    expect(game.screen()).toBe('practice');
    expect(game.view().look).toBe('practice');
  });

  it('accepts either a tap or a swipe left on the first practice card', () => {
    play(game.chooseMode('group'));
    gesture('tap');
    gesture('next');
    expect(game.practiceStep()).toBe(2);
  });

  it('only moves past a practice card when the right gesture is used', () => {
    play(game.chooseMode('group'));
    gesture('tap');
    expect(gesture('skip').kind).toBe('shake');
    gesture('tap');
    expect(game.practiceStep()).toBe(2);
    expect(gesture('next').kind).toBe('shake');
    gesture('back');
    gesture('skip');
    expect(game.practiceStep()).toBe(4);
    gesture('tap');
    expect(game.screen()).toBe('deck');
    expect(game.position()).toBe(0);
  });

  it('skips practice on later games once it has been done', () => {
    reachDeck();
    play(game.restart());
    play(game.chooseMode('solo'));
    gesture('tap');
    expect(game.screen()).toBe('deck');
  });

  it('flips a level card, moves on, and brings a card back with undo', () => {
    reachDeck();
    expect(game.currentStep().kind).toBe('level');
    gesture('tap');
    expect(game.currentStep().kind).toBe('card');
    const first = game.view().main;
    gesture('next');
    expect(game.view().main).not.toBe(first);
    gesture('back');
    expect(game.view().main).toBe(first);
  });

  it('refuses undo when there is nothing to bring back', () => {
    reachDeck();
    expect(game.canUndo()).toBe(false);
    expect(gesture('back').kind).toBe('shake');
  });

  it('skips to the next level, then through the burn card to the closing card', () => {
    reachDeck();
    gesture('tap');
    gesture('skip');
    expect(game.currentLevel()).toBe(2);
    expect(game.currentStep().kind).toBe('level');
    gesture('skip');
    gesture('skip');
    expect(game.currentStep().kind).toBe('card');
    gesture('skip');
    expect(game.currentStep().kind).toBe('end');
    expect(gesture('skip').kind).toBe('shake');
    expect(game.footer().kind).toBe('end');
  });

  it('lands on the burn card before the end when skipping through Level 3', () => {
    reachDeck();
    play(game.jumpToLevel(3));
    gesture('skip');
    const step = game.currentStep();
    expect(step.kind === 'card' && step.card.id).toBe('l3-wild-burn');
    gesture('skip');
    expect(game.currentStep().kind).toBe('end');
  });

  it('jumps to the final card from the menu and undo comes back', () => {
    reachDeck();
    gesture('tap');
    const where = game.position();
    play(game.jumpToFinalCard());
    const step = game.currentStep();
    expect(step.kind === 'card' && step.card.id).toBe('l3-wild-burn');
    gesture('back');
    expect(game.position()).toBe(where);
  });

  it('jumps to any level from the menu and can undo the jump', () => {
    reachDeck();
    play(game.jumpToLevel(3));
    expect(game.currentLevel()).toBe(3);
    gesture('back');
    expect(game.position()).toBe(0);
  });

  it('returns to the same card after replaying the practice from the menu', () => {
    reachDeck();
    gesture('tap');
    gesture('next');
    const where = game.position();
    play(game.replayPractice());
    expect(game.screen()).toBe('practice');
    play(game.skipPractice());
    expect(game.position()).toBe(where);
  });

  it('rewords wildcards when the players change', () => {
    reachDeck();
    const index = game.sequence().findIndex((s) => s.kind === 'card' && s.card.kind === 'wildcard');
    game.position.set(index);
    const group = game.view().main;
    game.setMode('solo');
    expect(game.view().main).not.toBe(group);
    expect(game.view().headRight).toBe('');
  });

  it('reopens on the same card after the tab is closed', () => {
    reachDeck();
    gesture('tap');
    gesture('next');
    gesture('next');
    const card = game.view().main;
    const where = game.position();
    TestBed.resetTestingModule();
    const reopened = TestBed.inject(GameService);
    expect(reopened.screen()).toBe('deck');
    expect(reopened.position()).toBe(where);
    expect(reopened.view().main).toBe(card);
    expect(reopened.canUndo()).toBe(true);
  });

  it('forgets the saved game after a restart', () => {
    reachDeck();
    gesture('tap');
    play(game.restart());
    TestBed.resetTestingModule();
    expect(TestBed.inject(GameService).screen()).toBe('welcome');
  });

  it('tracks progress within the current level', () => {
    reachDeck();
    gesture('tap');
    const footer = game.footer();
    expect(footer.kind).toBe('progress');
    if (footer.kind === 'progress') {
      expect(footer.label).toBe('1 of 11');
      expect(footer.fills[1]).toBe(0);
    }
  });
});
