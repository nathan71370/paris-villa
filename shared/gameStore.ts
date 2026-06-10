// Machine a etats d'une partie Paris Villa (etat EN MEMOIRE). Partage entre le
// backend (mode en ligne, via Socket.io) et le frontend (mode LOCAL, sans
// serveur) : la meme logique tourne des deux cotes -> aucune divergence.
//
// Delegue les 3 regles delicates a gameLogic.ts (tirage acteurs, cotes, pot).
import { DEFAULT_MINI_GAMES, DEFAULT_SETTINGS } from "./miniGames";
import { pickActors, computeOdds, resolveRound, validateBet } from "./gameLogic";
import type {
  Bet,
  GameState,
  HistoryEntry,
  MiniGame,
  PlayerStateName,
  PlayerView,
  RoundMode,
  RoundStatus,
  RoundView,
  Settings,
  StartRoundOpts,
  YouView,
} from "./types";

// --- Types internes (cote serveur uniquement) ----------------------------

interface Player {
  id: string;
  name: string;
  socketId: string;
  balance: number;
  connected: boolean;
}

interface RoundMeta {
  gameId: string | null;
  label: string;
  emoji: string;
  count: number;
}

interface Round {
  id: string;
  number: number;
  mode: RoundMode;
  gameId: string | null;
  label: string;
  emoji: string;
  requiredCount: number;
  actorIds: string[];
  status: RoundStatus;
  bets: Bet[];
  /** Ids des parieurs ayant passe leur tour (comptent comme "prets"). */
  skipped: string[];
  /** Horodatage de fermeture auto des paris (epoch ms), ou null si pas de timer. */
  bettingEndsAt: number | null;
  odds: Record<string, number | null> | null;
  totalByActor: Record<string, number> | null;
  totalPot: number;
  winnerId: string | null;
  pot?: number;
  reward?: number;
}

interface Game {
  code: string;
  hostSocketId: string | null;
  status: "lobby" | "running" | "ended";
  settings: Settings;
  miniGames: MiniGame[];
  players: Player[];
  round: Round | null;
  history: HistoryEntry[];
  lastActorIds: string[];
  lastRoundMeta: RoundMeta | null;
  roundCounter: number;
}

/** @type {Map<string, Game>} code de partie -> objet partie */
const games = new Map<string, Game>();

// --- Generation d'identifiants -------------------------------------------

// Code de partie : 4 lettres, sans caracteres ambigus (pas de O/0, I/1...).
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
function makeCode(): string {
  let code: string;
  do {
    code = Array.from({ length: 4 }, () =>
      CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)],
    ).join("");
  } while (games.has(code));
  return code;
}

let idCounter = 0;
function makeId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}`;
}

// --- Cycle de vie d'une partie -------------------------------------------

/** Cree une nouvelle partie et renvoie l'objet partie. */
export function createGame(hostSocketId: string): Game {
  const code = makeCode();
  const game: Game = {
    code,
    hostSocketId,
    status: "lobby",
    settings: { ...DEFAULT_SETTINGS },
    miniGames: DEFAULT_MINI_GAMES.map((g) => ({ ...g })),
    players: [],
    round: null,
    history: [],
    lastActorIds: [],
    lastRoundMeta: null,
    roundCounter: 0,
  };
  games.set(code, game);
  return game;
}

export function getGame(code: string): Game | undefined {
  return games.get((code || "").toUpperCase());
}

/** Met a jour les reglages (montant depart, min/max, recave). */
export function updateSettings(game: Game, partial: Partial<Settings>): Game {
  const s = game.settings;
  const num = (v: unknown, fallback: number): number => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };
  if (partial.startingAmount !== undefined) s.startingAmount = num(partial.startingAmount, s.startingAmount);
  if (partial.minBet !== undefined) s.minBet = num(partial.minBet, s.minBet);
  if (partial.maxBet !== undefined) s.maxBet = num(partial.maxBet, s.maxBet);
  if (partial.rebuyAmount !== undefined) s.rebuyAmount = num(partial.rebuyAmount, s.rebuyAmount);
  if (partial.bettingTimerSec !== undefined) s.bettingTimerSec = num(partial.bettingTimerSec, s.bettingTimerSec);
  if (partial.actorReward !== undefined) s.actorReward = num(partial.actorReward, s.actorReward);
  // Garde-fou : max >= min.
  if (s.maxBet < s.minBet) s.maxBet = s.minBet;
  return game;
}

/** Remplace la liste des mini-jeux (edition par l'hote). */
export function setMiniGames(game: Game, list: MiniGame[]): Game {
  if (!Array.isArray(list)) return game;
  game.miniGames = list
    .filter((g) => g && g.label)
    .map((g) => ({
      id: g.id || makeId("mg"),
      label: String(g.label).slice(0, 80),
      players: Math.max(2, Math.min(12, Math.floor(Number(g.players)) || 2)),
      emoji: g.emoji || "🎲",
      category: g.category === "question" ? "question" : "jeu",
    }));
  return game;
}

// --- Joueurs --------------------------------------------------------------

/**
 * Ajoute un joueur a une partie (logique commune en ligne / local).
 * @param socketId  identifiant de socket (en ligne) ou "local" (mode local).
 */
export function addPlayer(
  game: Game,
  name: string,
  socketId = "local",
): { error?: string; player?: Player } {
  if (game.status !== "lobby") return { error: "La partie a deja demarre." };
  const clean = String(name || "").trim().slice(0, 24);
  if (!clean) return { error: "Pseudo requis." };
  if (game.players.some((p) => p.name.toLowerCase() === clean.toLowerCase())) {
    return { error: "Ce pseudo est deja pris." };
  }
  const player: Player = {
    id: makeId("p"),
    name: clean,
    socketId,
    balance: game.settings.startingAmount, // montant de depart
    connected: true,
  };
  game.players.push(player);
  return { player };
}

/**
 * Un joueur rejoint via le code + pseudo (mode en ligne).
 * Impossible de rejoindre une partie deja demarree.
 */
export function joinGame(
  code: string,
  name: string,
  socketId: string,
): { error?: string; game?: Game; player?: Player } {
  const game = getGame(code);
  if (!game) return { error: "Partie introuvable." };
  const res = addPlayer(game, name, socketId);
  if (res.error) return { error: res.error };
  return { game, player: res.player };
}

/** Reconnexion d'un joueur (rafraichissement de page sur le tel). */
export function rejoinGame(
  code: string,
  playerId: string,
  socketId: string,
): { error?: string; game?: Game; player?: Player } {
  const game = getGame(code);
  if (!game) return { error: "Partie introuvable." };
  const player = game.players.find((p) => p.id === playerId);
  if (!player) return { error: "Joueur introuvable." };
  player.socketId = socketId;
  player.connected = true;
  return { game, player };
}

/** Exclut un joueur de la partie (action hote). */
export function kickPlayer(game: Game, playerId: string): { error?: string; name?: string } {
  const player = game.players.find((p) => p.id === playerId);
  if (!player) return { error: "Joueur introuvable." };
  const round = game.round;
  // On n'exclut pas un acteur d'une manche en cours (ca la casserait).
  if (round && round.status !== "resolved" && round.actorIds.includes(playerId)) {
    return { error: "Impossible d'exclure un acteur pendant sa manche." };
  }
  // Retire le joueur et ses traces dans la manche en cours.
  game.players = game.players.filter((p) => p.id !== playerId);
  if (round && round.status === "betting") {
    round.bets = round.bets.filter((b) => b.playerId !== playerId);
    round.skipped = round.skipped.filter((id) => id !== playerId);
    // Son depart peut completer les paris restants -> on re-evalue.
    maybeReveal(game);
  }
  return { name: player.name };
}

/** Marque un socket comme deconnecte (joueur ou hote). */
export function handleDisconnect(socketId: string): Game[] {
  const touched: Game[] = [];
  for (const game of games.values()) {
    const player = game.players.find((p) => p.socketId === socketId);
    if (player) {
      player.connected = false;
      touched.push(game);
    }
  }
  return touched;
}

// --- Etat derive d'un joueur ---------------------------------------------

/** Determine l'etat affichable d'un joueur dans le contexte de la manche. */
function playerState(game: Game, player: Player): PlayerStateName {
  const round = game.round;
  if (round && round.actorIds.includes(player.id)) return "actor";
  if (player.balance <= 0) return "broke"; // doit boire un shot
  if (round && (round.status === "betting" || round.status === "revealed")) {
    // "Pret" si le joueur a parie OU passe son tour.
    const done =
      round.bets.some((b) => b.playerId === player.id) || round.skipped.includes(player.id);
    return done ? "has_bet" : "must_bet";
  }
  return "waiting";
}

/** Liste des parieurs attendus pour la manche en cours (non-acteurs, solde>0). */
function activeBettors(game: Game): Player[] {
  const round = game.round;
  if (!round) return [];
  return game.players.filter(
    (p) => p.connected && p.balance > 0 && !round.actorIds.includes(p.id),
  );
}

// --- Manche ---------------------------------------------------------------

/** Demarre une manche. Modes : 'random' | 'replay' | 'custom'. */
export function startRound(
  game: Game,
  opts: StartRoundOpts,
): { error?: string; recaved?: { id: string; name: string; amount: number }[] } {
  if (game.round && game.round.status !== "resolved") {
    return { error: "Une manche est deja en cours." };
  }

  // Garde-fou : on ne demarre pas si des joueurs sont deconnectes (ils ne
  // pourraient ni parier ni suivre). L'hote doit les exclure ou attendre.
  const offline = game.players.filter((p) => !p.connected);
  if (offline.length > 0) {
    return {
      error: `Joueur(s) deconnecte(s) : ${offline.map((p) => p.name).join(", ")}. Exclus-les (icone poubelle) ou attends leur reconnexion.`,
    };
  }

  // Il faut au moins (acteurs + 1) joueurs connectes -> on borne le nombre
  // d'acteurs a (connectes - 1) pour TOUJOURS laisser au moins un parieur.
  const connectedCount = game.players.filter((p) => p.connected).length;
  const maxActors = connectedCount - 1; // >= 1 parieur garanti
  if (maxActors < 2) {
    return { error: `Il faut au moins 3 joueurs connectés pour lancer une manche (actuellement ${connectedCount}).` };
  }

  let meta: RoundMeta;
  let excludeIds: string[] = [];
  let explicitActors: string[] | null = null; // acteurs choisis a la main (custom)

  if (opts.mode === "random") {
    if (game.miniGames.length === 0) return { error: "Aucun mini-jeu enregistre." };
    // On ne tire que des mini-jeux JOUABLES avec le nombre de connectes
    // (acteurs requis <= connectes - 1, pour garder au moins un parieur).
    const playable = game.miniGames.filter((g) => g.players <= maxActors);
    if (playable.length === 0) {
      return { error: `Pas assez de joueurs (${connectedCount}) pour les mini-jeux enregistrés. Ajoute des joueurs ou crée un jeu à 2 acteurs.` };
    }
    const g = playable[Math.floor(Math.random() * playable.length)];
    meta = { gameId: g.id, label: g.label, emoji: g.emoji, count: g.players };
  } else if (opts.mode === "replay") {
    if (!game.lastRoundMeta) return { error: "Aucune manche precedente a rejouer." };
    meta = { ...game.lastRoundMeta };
    excludeIds = game.lastActorIds; // on prefere des acteurs differents
  } else if (opts.mode === "custom") {
    const label = String(opts.question || "").trim().slice(0, 120);
    const count = Math.max(2, Math.min(12, Math.floor(Number(opts.count)) || 2));
    if (!label) return { error: "Question requise." };
    meta = { gameId: null, label, emoji: "🎯", count };
    // Acteurs choisis explicitement par l'hote (sinon tirage au sort).
    if (Array.isArray(opts.actorIds) && opts.actorIds.length > 0) {
      const ids = [...new Set(opts.actorIds)].filter((id) =>
        game.players.some((p) => p.id === id && p.connected),
      );
      if (ids.length < 2) return { error: "Choisis au moins 2 acteurs connectés." };
      if (ids.length > maxActors) {
        return { error: `Trop d'acteurs : laisse au moins 1 parieur (max ${maxActors}).` };
      }
      explicitActors = ids;
      meta.count = ids.length;
    }
  } else {
    return { error: "Mode inconnu." };
  }

  let actorIds: string[];
  if (explicitActors) {
    // Acteurs imposes par l'hote.
    actorIds = explicitActors;
  } else {
    // Plafonne le nombre d'acteurs pour garantir au moins un parieur.
    meta.count = Math.max(2, Math.min(meta.count, maxActors));
    // Tirage des acteurs (priorise les soldes a 0 ; reutilise d'anciens acteurs
    // en dernier recours pour "rejouer" avec peu de joueurs).
    actorIds = pickActors(game.players, meta.count, excludeIds);
  }
  if (actorIds.length < 2) {
    return { error: "Pas assez de joueurs disponibles pour cette manche." };
  }

  // Garde-fou : il faut au moins un parieur (non-acteur, connecte, solde > 0),
  // sinon la manche sauterait directement a la selection du vainqueur.
  // (Calcule AVANT la recave pour ne rien muter en cas d'erreur.)
  const prospectiveBettors = game.players.filter(
    (p) => p.connected && p.balance > 0 && !actorIds.includes(p.id),
  );
  if (prospectiveBettors.length === 0) {
    return { error: "Aucun joueur ne peut parier (tous acteurs ou a sec)." };
  }

  // Recave automatique : tout acteur a 0 est re-credite du montant de recave.
  const recaved: { id: string; name: string; amount: number }[] = [];
  for (const id of actorIds) {
    const p = game.players.find((x) => x.id === id);
    if (p && p.balance <= 0) {
      p.balance = game.settings.rebuyAmount;
      recaved.push({ id: p.id, name: p.name, amount: game.settings.rebuyAmount });
    }
  }

  game.roundCounter += 1;
  game.round = {
    id: makeId("r"),
    number: game.roundCounter,
    mode: opts.mode,
    gameId: meta.gameId,
    label: meta.label,
    emoji: meta.emoji,
    requiredCount: meta.count,
    actorIds,
    status: "betting",
    bets: [],
    skipped: [],
    bettingEndsAt:
      game.settings.bettingTimerSec > 0
        ? Date.now() + game.settings.bettingTimerSec * 1000
        : null,
    odds: null,
    totalByActor: null,
    totalPot: 0,
    winnerId: null,
  };
  game.status = "running"; // une fois demarree, plus personne ne peut rejoindre

  return { recaved };
}

/**
 * Enregistre la mise d'un joueur. Resout (revele) automatiquement quand TOUS
 * les parieurs ont parie.
 */
export function placeBet(
  game: Game,
  playerId: string | undefined,
  requested: number,
  targetId: string,
): { error?: string; forcedAllIn?: boolean } {
  const round = game.round;
  if (!round || round.status !== "betting") return { error: "Aucun pari ouvert." };

  const player = game.players.find((p) => p.id === playerId);
  if (!player) return { error: "Joueur introuvable." };
  if (round.actorIds.includes(player.id)) return { error: "Un acteur ne parie pas." };
  if (!round.actorIds.includes(targetId)) return { error: "Cible invalide." };
  if (hasActed(round, player.id)) return { error: "Tu as deja agi sur cette manche." };

  const v = validateBet(player.balance, requested, game.settings.minBet, game.settings.maxBet);
  if (!v.ok || v.amount === undefined) return { error: v.reason };

  round.bets.push({ playerId: player.id, targetId, amount: v.amount });

  // Resolution declenchee quand TOUS les parieurs ont agi (parie ou passe).
  maybeReveal(game);

  return { forcedAllIn: v.forcedAllIn || false };
}

/**
 * Le joueur passe son tour : il compte comme "pret" (sans miser), ce qui permet
 * le demarrage auto quand tout le monde a parie OU passe.
 */
export function skipBet(game: Game, playerId: string | undefined): { error?: string } {
  const round = game.round;
  if (!round || round.status !== "betting") return { error: "Aucun pari ouvert." };
  const player = game.players.find((p) => p.id === playerId);
  if (!player) return { error: "Joueur introuvable." };
  if (round.actorIds.includes(player.id)) return { error: "Un acteur ne parie pas." };
  if (hasActed(round, player.id)) return { error: "Tu as deja agi sur cette manche." };

  round.skipped.push(player.id);
  maybeReveal(game);
  return {};
}

/** Un parieur a-t-il agi (parie ou passe) ? */
function hasActed(round: Round, playerId: string): boolean {
  return round.bets.some((b) => b.playerId === playerId) || round.skipped.includes(playerId);
}

/** Revele les cotes si tous les parieurs ont agi (parie ou passe). */
function maybeReveal(game: Game): boolean {
  const round = game.round;
  if (!round || round.status !== "betting") return false;
  const bettors = activeBettors(game);
  const allDone = bettors.every((p) => hasActed(round, p.id));
  if (bettors.length === 0 || allDone) {
    reveal(game);
    return true;
  }
  return false;
}

/** Force la revelation (action hote : utile si un parieur ne repond plus). */
export function forceReveal(game: Game): { error?: string } {
  const round = game.round;
  if (!round || round.status !== "betting") return { error: "Rien a reveler." };
  reveal(game);
  return {};
}

function reveal(game: Game): void {
  const round = game.round;
  if (!round) return;
  const { totalPot, totalByActor, odds } = computeOdds(round.bets, round.actorIds);
  round.totalPot = totalPot;
  round.totalByActor = totalByActor;
  round.odds = odds; // revelees seulement maintenant
  round.status = "revealed";
}

/** L'hote designe le vainqueur -> repartition du pot + ecriture de l'historique. */
export function pickWinner(game: Game, winnerId: string): { error?: string } {
  const round = game.round;
  if (!round) return { error: "Aucune manche." };
  if (round.status === "betting") reveal(game); // securite
  if (round.status === "resolved") return { error: "Manche deja resolue." };
  if (!round.actorIds.includes(winnerId)) return { error: "Le vainqueur doit etre un acteur." };

  const { deltas, pot } = resolveRound(round.bets, winnerId);

  // Application des variations de solde des parieurs.
  for (const [pid, delta] of Object.entries(deltas)) {
    const p = game.players.find((x) => x.id === pid);
    if (p) p.balance = Math.max(0, p.balance + delta);
  }

  // Recompense de l'ACTEUR gagnant (motivation) : "argent maison" credite.
  const reward = Math.max(0, Math.floor(game.settings.actorReward) || 0);
  const winnerPlayer = game.players.find((p) => p.id === winnerId);
  if (winnerPlayer && reward > 0) winnerPlayer.balance += reward;

  round.winnerId = winnerId;
  round.pot = pot;
  round.reward = reward;
  round.status = "resolved";

  // Memo pour le mode "rejouer".
  game.lastActorIds = [...round.actorIds];
  game.lastRoundMeta = {
    gameId: round.gameId,
    label: round.label,
    emoji: round.emoji,
    count: round.requiredCount,
  };

  // Ecriture de l'historique (qui a mise sur qui et combien, gains/pertes).
  const nameOf = (id: string): string => game.players.find((p) => p.id === id)?.name || "?";
  game.history.unshift({
    number: round.number,
    mode: round.mode,
    label: round.label,
    emoji: round.emoji,
    actors: round.actorIds.map(nameOf),
    winner: nameOf(winnerId),
    pot,
    reward,
    bets: round.bets.map((b) => ({
      player: nameOf(b.playerId),
      target: nameOf(b.targetId),
      amount: b.amount,
      delta: deltas[b.playerId] || 0,
    })),
  });

  return {};
}

// --- Serialisation pour le client ----------------------------------------

/**
 * Construit l'etat envoye au client. On personnalise par joueur :
 *  - les cotes sont CACHEES tant que la manche est en 'betting' (anti-biais),
 *  - chaque joueur recoit son propre pari (`you.bet`).
 *
 * @param viewerPlayerId  null = vue hote (PC)
 */
export function serialize(game: Game, viewerPlayerId: string | null = null): GameState {
  const round = game.round;
  const revealed = !!round && (round.status === "revealed" || round.status === "resolved");

  const players: PlayerView[] = game.players.map((p) => ({
    id: p.id,
    name: p.name,
    balance: p.balance,
    connected: p.connected,
    state: playerState(game, p),
  }));

  let roundView: RoundView | null = null;
  if (round) {
    const bettors = activeBettors(game);
    // "Prets" = parieurs ayant agi (parie ou passe).
    const doneCount = bettors.filter((p) => hasActed(round, p.id)).length;
    roundView = {
      id: round.id,
      number: round.number,
      mode: round.mode,
      label: round.label,
      emoji: round.emoji,
      requiredCount: round.requiredCount,
      status: round.status,
      actorIds: round.actorIds,
      bettorsTotal: bettors.length,
      bettorsPlaced: doneCount,
      // Liste "qui a agi / pas encore" (sans devoiler la cible).
      betStatus: bettors.map((p) => {
        const hasBet = round.bets.some((b) => b.playerId === p.id);
        const skipped = round.skipped.includes(p.id);
        return { id: p.id, name: p.name, hasBet, skipped, done: hasBet || skipped };
      }),
      bettingEndsAt: round.status === "betting" ? round.bettingEndsAt : null,
      // Cotes/totaux UNIQUEMENT a la revelation.
      odds: revealed ? round.odds : null,
      totalByActor: revealed ? round.totalByActor : null,
      totalPot: revealed ? round.totalPot : null,
      // Pot reellement redistribue (mises perdantes), connu a la resolution.
      pot: round.status === "resolved" ? round.pot ?? 0 : null,
      // Recompense de l'acteur gagnant, connue a la resolution.
      reward: round.status === "resolved" ? round.reward ?? 0 : null,
      winnerId: round.winnerId,
    };
  }

  let you: YouView | null = null;
  if (viewerPlayerId) {
    const p = game.players.find((x) => x.id === viewerPlayerId);
    if (p) {
      const myBet = round?.bets.find((b) => b.playerId === viewerPlayerId) || null;
      you = {
        id: p.id,
        name: p.name,
        balance: p.balance,
        state: playerState(game, p),
        bet: myBet ? { targetId: myBet.targetId, amount: myBet.amount } : null,
        skipped: !!round?.skipped.includes(viewerPlayerId),
      };
    }
  }

  return {
    code: game.code,
    status: game.status,
    settings: game.settings,
    miniGames: game.miniGames,
    players,
    round: roundView,
    history: game.history,
    isHost: viewerPlayerId === null,
    you,
  };
}

export type { Game };
