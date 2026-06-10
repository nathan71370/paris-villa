// Types PARTAGES entre le backend (Node + Socket.io) et le frontend (SvelteKit).
//
// Ce fichier est la "source de verite" du contrat client/serveur : la forme de
// l'etat diffuse (`GameState`) et la signature de chaque event Socket.io. Si le
// backend change un champ, le front ne compile plus tant qu'il n'est pas aligne.

// --- Reglages & mini-jeux -------------------------------------------------

export interface Settings {
  /** Montant de depart credite a chaque joueur qui rejoint. */
  startingAmount: number;
  /** Mise minimum autorisee. */
  minBet: number;
  /** Mise maximum autorisee. */
  maxBet: number;
  /** Montant re-credite a un joueur a 0 qui devient acteur (recave auto). */
  rebuyAmount: number;
  /** Duree (s) du timer de paris. 0 = pas de timer (attente manuelle). */
  bettingTimerSec: number;
  /** Recompense versee a l'ACTEUR qui remporte la manche (motivation). */
  actorReward: number;
}

/** "jeu" = defi physique/manuel ; "question" = quiz/defi a base de question. */
export type MiniGameCategory = "jeu" | "question";

export interface MiniGame {
  id: string;
  label: string;
  /** Nombre d'acteurs necessaires (ex : bras de fer = 2). */
  players: number;
  emoji: string;
  category: MiniGameCategory;
}

// --- Manche ---------------------------------------------------------------

export type RoundMode = "random" | "replay" | "custom";
export type RoundStatus = "betting" | "revealed" | "resolved";

/** Etat affichable d'un joueur dans le contexte de la manche. */
export type PlayerStateName = "waiting" | "actor" | "must_bet" | "has_bet" | "broke";

export interface Bet {
  playerId: string;
  targetId: string;
  amount: number;
}

// --- Vues serialisees envoyees au client ----------------------------------

export interface PlayerView {
  id: string;
  name: string;
  balance: number;
  connected: boolean;
  state: PlayerStateName;
}

export interface BetStatus {
  id: string;
  name: string;
  hasBet: boolean;
  skipped: boolean;
  /** A agi (a parie OU passe son tour) -> "pret". */
  done: boolean;
}

export interface RoundView {
  id: string;
  number: number;
  mode: RoundMode;
  label: string;
  emoji: string;
  requiredCount: number;
  status: RoundStatus;
  actorIds: string[];
  bettorsTotal: number;
  /** Nombre de parieurs ayant agi (parie ou passe). */
  bettorsPlaced: number;
  betStatus: BetStatus[];
  /** Horodatage (epoch ms) de fermeture auto des paris, ou null si pas de timer. */
  bettingEndsAt: number | null;
  /** Cotes par acteur — `null` tant que la manche est en `betting` (anti-biais). */
  odds: Record<string, number | null> | null;
  totalByActor: Record<string, number> | null;
  /** Total MISE (toutes les mises) — sert au calcul/affichage des cotes. */
  totalPot: number | null;
  /** Pot REDISTRIBUE (mises perdantes) — non nul seulement une fois resolu. */
  pot: number | null;
  /** Recompense touchee par l'acteur gagnant — non nul seulement une fois resolu. */
  reward: number | null;
  winnerId: string | null;
}

export interface HistoryBet {
  player: string;
  target: string;
  amount: number;
  delta: number;
}

export interface HistoryEntry {
  number: number;
  mode: RoundMode;
  label: string;
  emoji: string;
  actors: string[];
  winner: string;
  pot: number;
  /** Recompense versee a l'acteur gagnant. */
  reward: number;
  bets: HistoryBet[];
}

/** Vue personnelle du joueur destinataire (son solde + son propre pari). */
export interface YouView {
  id: string;
  name: string;
  balance: number;
  state: PlayerStateName;
  bet: { targetId: string; amount: number } | null;
  /** A passe son tour sur la manche en cours. */
  skipped: boolean;
}

export interface GameState {
  code: string;
  status: "lobby" | "running" | "ended";
  settings: Settings;
  miniGames: MiniGame[];
  players: PlayerView[];
  round: RoundView | null;
  history: HistoryEntry[];
  isHost: boolean;
  /** `null` pour la vue hote (PC). */
  you: YouView | null;
}

// --- Payloads & maps d'events Socket.io -----------------------------------

export interface StartRoundOpts {
  mode: RoundMode;
  question?: string;
  count?: number;
  /** Mode custom : acteurs choisis explicitement (sinon tirage au sort). */
  actorIds?: string[];
}

export interface ToastPayload {
  type: "error" | "rebuy" | "allin" | "info";
  message: string;
}

/** Events emis par le SERVEUR vers le client. */
export interface ServerToClientEvents {
  "state:update": (state: GameState) => void;
  created: (p: { code: string }) => void;
  joined: (p: { code: string; playerId: string; name: string }) => void;
  toast: (t: ToastPayload) => void;
  error: (e: { message: string }) => void;
}

/** Events emis par le CLIENT vers le serveur. */
export interface ClientToServerEvents {
  "host:create": () => void;
  "host:reclaim": (p: { code: string }) => void;
  "host:updateSettings": (p: { code: string; settings: Partial<Settings> }) => void;
  "host:setMiniGames": (p: { code: string; miniGames: MiniGame[] }) => void;
  "host:startRound": (p: { code: string } & StartRoundOpts) => void;
  "host:forceReveal": (p: { code: string }) => void;
  "host:pickWinner": (p: { code: string; winnerId: string }) => void;
  "host:kickPlayer": (p: { code: string; playerId: string }) => void;
  "player:join": (p: { code: string; name: string }) => void;
  "player:rejoin": (p: { code: string; playerId: string }) => void;
  "player:placeBet": (p: { code: string; amount: number; targetId: string }) => void;
  "player:skip": (p: { code: string }) => void;
}

/** Donnees attachees a chaque socket cote serveur (socket.data). */
export interface SocketData {
  role?: "host" | "player";
  code?: string;
  playerId?: string;
}
