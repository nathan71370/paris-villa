// Stores Svelte temps reel : reflet de l'etat de partie recu du serveur, plus
// une file de "toasts" (notifications ponctuelles : recave, all-in...).
//
// Toutes les actions (host:* / player:*) sont exposees ici sous forme de petites
// fonctions, pour que les composants n'aient jamais a manipuler le socket brut.
import { writable } from "svelte/store";
import { getSocket } from "../clientSocket";
import type { GameState, StartRoundOpts, ToastPayload, Settings, MiniGame } from "$shared/types";

/** Dernier etat de partie recu du serveur (null tant qu'on n'a rien). */
export const gameState = writable<GameState | null>(null);

interface Toast extends ToastPayload {
  id: number;
}

/** File de toasts a afficher. */
export const toasts = writable<Toast[]>([]);

let wired = false;
let toastId = 0;

// Identite courante de CE client (hote ou joueur). On la garde en memoire pour
// pouvoir se RE-AUTHENTIFIER automatiquement a chaque reconnexion socket :
// sans ca, apres une coupure reseau / une mise en veille du telephone, le
// serveur garde le joueur en "deconnecte" (fantome), ce qui peut faire reveler
// une manche sans lui et provoquer l'erreur "Aucun pari ouvert".
type Identity =
  | { role: "host"; code: string }
  | { role: "player"; code: string; playerId: string };
let identity: Identity | null = null;

function pushToast(t: ToastPayload): void {
  const id = ++toastId;
  toasts.update((list) => [...list, { id, ...t }]);
  // Auto-disparition au bout de 4 s.
  setTimeout(() => {
    toasts.update((list) => list.filter((x) => x.id !== id));
  }, 4000);
}

/** Branche les listeners une seule fois. */
function ensureWired(): void {
  if (wired) return;
  const socket = getSocket();
  if (!socket) return;
  wired = true;

  socket.on("state:update", (state) => gameState.set(state));
  socket.on("toast", (t) => pushToast(t));
  socket.on("error", (e) => pushToast({ type: "error", message: e.message }));

  // A CHAQUE (re)connexion, on rejoue l'identite connue (le 1er connect n'a pas
  // encore d'identite -> no-op). C'est ce qui rend la reconnexion transparente.
  socket.on("connect", () => {
    if (!identity) return;
    if (identity.role === "host") {
      socket.emit("host:reclaim", { code: identity.code });
    } else {
      socket.emit("player:rejoin", { code: identity.code, playerId: identity.playerId });
    }
  });
}

// --- Identite locale persistee (reconnexion telephone/PC) -----------------

const HOST_KEY = "pv_host_code";
const PLAYER_KEY = "pv_player";

interface SavedPlayer {
  code: string;
  playerId: string;
  name: string;
}

function saveHost(code: string): void {
  try { localStorage.setItem(HOST_KEY, code); } catch { /* ignore */ }
}
function savePlayer(code: string, playerId: string, name: string): void {
  try { localStorage.setItem(PLAYER_KEY, JSON.stringify({ code, playerId, name })); } catch { /* ignore */ }
}
export function loadHostCode(): string | null {
  try { return localStorage.getItem(HOST_KEY); } catch { return null; }
}
export function loadPlayer(): SavedPlayer | null {
  try { return JSON.parse(localStorage.getItem(PLAYER_KEY) || "null"); } catch { return null; }
}
export function clearPlayer(): void {
  try { localStorage.removeItem(PLAYER_KEY); } catch { /* ignore */ }
}

// --- Actions HOTE ---------------------------------------------------------

export function createGame(): Promise<string> {
  const socket = getSocket();
  ensureWired();
  return new Promise((resolve) => {
    if (!socket) return;
    socket.once("created", ({ code }) => {
      saveHost(code);
      identity = { role: "host", code }; // pour la ré-authentification auto
      resolve(code);
    });
    socket.emit("host:create");
  });
}

/** Reprend la main sur une partie existante (reconnexion ecran PC). */
export function reclaimHost(code: string): void {
  const socket = getSocket();
  ensureWired();
  saveHost(code);
  identity = { role: "host", code }; // pour la ré-authentification auto
  socket?.emit("host:reclaim", { code });
}

export function updateSettings(code: string, settings: Partial<Settings>): void {
  getSocket()?.emit("host:updateSettings", { code, settings });
}
export function setMiniGames(code: string, miniGames: MiniGame[]): void {
  getSocket()?.emit("host:setMiniGames", { code, miniGames });
}
export function startRound(code: string, opts: StartRoundOpts): void {
  getSocket()?.emit("host:startRound", { code, ...opts });
}
export function forceReveal(code: string): void {
  getSocket()?.emit("host:forceReveal", { code });
}
export function pickWinner(code: string, winnerId: string): void {
  getSocket()?.emit("host:pickWinner", { code, winnerId });
}
export function kickPlayer(code: string, playerId: string): void {
  getSocket()?.emit("host:kickPlayer", { code, playerId });
}

// --- Actions JOUEUR -------------------------------------------------------

export function joinGame(code: string, name: string): Promise<SavedPlayer> {
  const socket = getSocket();
  ensureWired();
  return new Promise((resolve, reject) => {
    if (!socket) return reject(new Error("Pas de connexion."));
    const onJoined = (info: { code: string; playerId: string; name: string }) => {
      socket.off("error", onError);
      savePlayer(info.code, info.playerId, info.name);
      identity = { role: "player", code: info.code, playerId: info.playerId };
      resolve(info);
    };
    const onError = (e: { message: string }) => {
      socket.off("joined", onJoined);
      reject(new Error(e.message));
    };
    socket.once("joined", onJoined);
    socket.once("error", onError);
    socket.emit("player:join", { code: code.toUpperCase(), name });
  });
}

export function rejoinGame(code: string, playerId: string): void {
  const socket = getSocket();
  ensureWired();
  identity = { role: "player", code, playerId }; // pour la ré-authentification auto
  socket?.emit("player:rejoin", { code, playerId });
}

export function placeBet(code: string, amount: number, targetId: string): void {
  getSocket()?.emit("player:placeBet", { code, amount, targetId });
}
export function skipBet(code: string): void {
  getSocket()?.emit("player:skip", { code });
}
