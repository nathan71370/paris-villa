// Logique metier PURE de paris-villa (aucun effet de bord, aucune dependance
// au store). On y concentre les 3 regles delicates :
//   1) le tirage des acteurs (priorise les soldes a 0),
//   2) le calcul des cotes (revelees seulement a la fin des paris),
//   3) la repartition du pot AU PRORATA des mises gagnantes.
// Tout est isole ici pour pouvoir etre teste/raisonne independamment.
import type { Bet } from "../../shared/types";

/** Sous-ensemble d'un joueur suffisant au tirage des acteurs. */
interface DrawablePlayer {
  id: string;
  balance: number;
  connected: boolean;
}

/** Tirage aleatoire de `n` elements dans un tableau (sans le muter). */
function sample<T>(arr: T[], n: number): T[] {
  const copy = [...arr];
  const out: T[] = [];
  while (out.length < n && copy.length > 0) {
    const i = Math.floor(Math.random() * copy.length);
    out.push(copy.splice(i, 1)[0]);
  }
  return out;
}

/** Tire `n` joueurs dans une liste en PRIORISANT les soldes a 0 (recave). */
function drawWithBrokePriority(list: DrawablePlayer[], n: number): DrawablePlayer[] {
  if (n <= 0) return [];
  const broke = list.filter((p) => p.balance <= 0);
  const others = list.filter((p) => p.balance > 0);
  if (broke.length >= n) return sample(broke, n);
  return [...broke, ...sample(others, n - broke.length)];
}

/**
 * Choisit les acteurs d'une manche.
 *
 * Regles :
 *  - On PRIORISE les joueurs a solde 0 (pour les recaver et les remettre en jeu).
 *  - Mode "rejouer" : on prefere des acteurs DIFFERENTS de la manche precedente
 *    (excludeIds). Mais s'il n'y a pas assez de joueurs "neufs" (ex: 3 joueurs et
 *    2 etaient acteurs), on COMPLETE en reutilisant d'anciens acteurs plutot que
 *    d'echouer — en gardant un maximum d'acteurs differents.
 */
export function pickActors(
  players: DrawablePlayer[],
  count: number,
  excludeIds: string[] = [],
): string[] {
  const exclude = new Set(excludeIds);
  const connected = players.filter((p) => p.connected);

  // Tier 1 : joueurs NON exclus (= differents de la manche precedente).
  const tier1 = connected.filter((p) => !exclude.has(p.id));
  const chosen = drawWithBrokePriority(tier1, count);

  // Tier 2 : pas assez de "neufs" -> on complete en reutilisant les exclus.
  if (chosen.length < count) {
    const chosenIds = new Set(chosen.map((p) => p.id));
    const tier2 = connected.filter((p) => exclude.has(p.id) && !chosenIds.has(p.id));
    chosen.push(...drawWithBrokePriority(tier2, count - chosen.length));
  }

  return chosen.map((p) => p.id);
}

export interface OddsResult {
  totalPot: number;
  totalByActor: Record<string, number>;
  odds: Record<string, number | null>;
}

/**
 * Calcule les cotes affichees a la REVELATION (jamais en direct).
 * Cote d'un acteur = pot total / total mise sur cet acteur.
 * (Plus on a mise sur lui, plus la cote est faible.)
 */
export function computeOdds(bets: Bet[], actorIds: string[]): OddsResult {
  const totalPot = bets.reduce((s, b) => s + b.amount, 0);
  const totalByActor: Record<string, number> = {};
  for (const id of actorIds) totalByActor[id] = 0;
  for (const b of bets) {
    totalByActor[b.targetId] = (totalByActor[b.targetId] || 0) + b.amount;
  }
  const odds: Record<string, number | null> = {};
  for (const id of actorIds) {
    const on = totalByActor[id];
    // Pas de mise sur cet acteur -> cote indefinie (affichee "—").
    odds[id] = on > 0 ? totalPot / on : null;
  }
  return { totalPot, totalByActor, odds };
}

export interface ResolveResult {
  deltas: Record<string, number>;
  pot: number;
}

/**
 * Resout une manche une fois le vainqueur designe.
 *
 * Systeme de pot : les mises des PERDANTS forment un pot reparti entre les
 * GAGNANTS au prorata de leur mise. Chaque gagnant recupere sa mise + sa part
 * du pot. Les acteurs ne touchent rien (ils jouent pour le spectacle).
 *
 * `deltas[playerId]` = variation de solde (positive ou negative).
 */
export function resolveRound(bets: Bet[], winnerId: string): ResolveResult {
  const winningBets = bets.filter((b) => b.targetId === winnerId);
  const losingBets = bets.filter((b) => b.targetId !== winnerId);

  // Le pot est constitue des mises perdantes.
  const pot = losingBets.reduce((s, b) => s + b.amount, 0);
  const totalWinnerStake = winningBets.reduce((s, b) => s + b.amount, 0);

  const deltas: Record<string, number> = {};

  // Perdants : ils perdent leur mise.
  for (const b of losingBets) {
    deltas[b.playerId] = (deltas[b.playerId] || 0) - b.amount;
  }

  // Gagnants : ils gardent leur mise (jamais debitee) + part du pot au prorata.
  for (const b of winningBets) {
    const share = totalWinnerStake > 0 ? (pot * b.amount) / totalWinnerStake : 0;
    // On arrondit a l'entier inferieur pour rester sur des montants entiers.
    deltas[b.playerId] = (deltas[b.playerId] || 0) + Math.floor(share);
  }

  return { deltas, pot };
}

export interface BetValidation {
  ok: boolean;
  amount?: number;
  forcedAllIn?: boolean;
  reason?: string;
}

/**
 * Determine la mise valide d'un joueur en respectant min/max + all-in force.
 *
 * Exception all-in : si le solde du joueur < minimum, on accepte quand meme,
 * mais la mise est FORCEE a son solde (champ verrouille cote client).
 */
export function validateBet(
  balance: number,
  requested: number,
  minBet: number,
  maxBet: number,
): BetValidation {
  if (balance <= 0) return { ok: false, reason: "Solde a 0, impossible de parier." };

  // Cas all-in force : solde sous le minimum -> on mise tout, non modifiable.
  if (balance < minBet) {
    return { ok: true, amount: balance, forcedAllIn: true };
  }

  const amount = Math.floor(requested);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, reason: "Montant invalide." };
  }
  if (amount < minBet) return { ok: false, reason: `Mise minimum : ${minBet}.` };
  // On ne peut jamais miser plus que son solde, ni plus que le max.
  const cap = Math.min(maxBet, balance);
  if (amount > cap) return { ok: false, reason: `Mise maximum : ${cap}.` };

  return { ok: true, amount };
}
