import { Routes } from '@angular/router';

/** One screen. Any other address goes back to the game. */
export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/game/game').then((m) => m.Game) },
  { path: '**', redirectTo: '' },
];
