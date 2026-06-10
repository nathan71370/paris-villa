// Mode LOCAL (un seul appareil, hors-ligne) : on fait tourner la MEME machine a
// etats que le serveur (shared/gameStore) directement dans le navigateur. Aucun
// code, aucun socket. L'etat est un objet en memoire, expose via un store Svelte.
import { writable } from "svelte/store";
import {
  createGame,
  addPlayer,
  kickPlayer,
  updateSettings as gsUpdateSettings,
  setMiniGames as gsSetMiniGames,
  startRound as gsStartRound,
  placeBet as gsPlaceBet,
  skipBet as gsSkipBet,
  forceReveal as gsForceReveal,
  pickWinner as gsPickWinner,
  serialize,
  type Game,
} from "$shared/gameStore";
import type { GameState, MiniGame, Settings, StartRoundOpts } from "$shared/types";

let game: Game | null = null;

/** Etat de la partie locale (vue "hote", car un seul appareil pilote tout). */
export const localState = writable<GameState | null>(null);

function refresh(): void {
  localState.set(game ? serialize(game, null) : null);
}

export function hasGame(): boolean {
  return !!game;
}

/** Cree une nouvelle partie locale (timer desactive : progression manuelle). */
export function newGame(): void {
  game = createGame("local");
  gsUpdateSettings(game, { bettingTimerSec: 0 });
  refresh();
}

export function addLocalPlayer(name: string): string | null {
  if (!game) return "Aucune partie.";
  const r = addPlayer(game, name);
  refresh();
  return r.error ?? null;
}

export function removeLocalPlayer(id: string): void {
  if (!game) return;
  kickPlayer(game, id);
  refresh();
}

export function updateLocalSettings(s: Partial<Settings>): void {
  if (!game) return;
  gsUpdateSettings(game, s);
  refresh();
}

export function setLocalMiniGames(list: MiniGame[]): void {
  if (!game) return;
  gsSetMiniGames(game, list);
  refresh();
}

export function startLocalRound(opts: StartRoundOpts): string | null {
  if (!game) return "Aucune partie.";
  const r = gsStartRound(game, opts);
  refresh();
  return r.error ?? null;
}

export function localPlaceBet(playerId: string, amount: number, targetId: string): string | null {
  if (!game) return "Aucune partie.";
  const r = gsPlaceBet(game, playerId, amount, targetId);
  refresh();
  return r.error ?? null;
}

export function localSkip(playerId: string): string | null {
  if (!game) return null;
  const r = gsSkipBet(game, playerId);
  refresh();
  return r.error ?? null;
}

export function localForceReveal(): void {
  if (!game) return;
  gsForceReveal(game);
  refresh();
}

export function localPickWinner(winnerId: string): string | null {
  if (!game) return null;
  const r = gsPickWinner(game, winnerId);
  refresh();
  return r.error ?? null;
}
