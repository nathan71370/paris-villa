// Mini-jeux pre-enregistres seedes dans chaque nouvelle partie.
//
// Contrainte : peu de preparation + vainqueur OBJECTIF (pas de jury, pas de
// concours de chant). `players` = nombre d'acteurs necessaires pour ce jeu.
// L'hote peut editer/ajouter/supprimer cette liste depuis l'ecran admin.
import type { MiniGame, Settings } from "./types";

export const DEFAULT_MINI_GAMES: MiniGame[] = [
  { id: "bras-de-fer", label: "Bras de fer", players: 2, emoji: "💪" },
  { id: "shifumi", label: "Shifumi (pierre-feuille-ciseaux)", players: 2, emoji: "✊" },
  { id: "sprint", label: "Sprint / course (50 m)", players: 4, emoji: "🏃" },
  { id: "bataille-pouces", label: "Bataille de pouces", players: 2, emoji: "👍" },
  { id: "apnee", label: "Apnée la plus longue", players: 4, emoji: "🫁" },
  { id: "chaise", label: "Chaise au mur la plus longue", players: 4, emoji: "🪑" },
  { id: "pile-ou-face", label: "Pile ou face deviné", players: 2, emoji: "🪙" },
  { id: "saut", label: "Saut le plus haut (mur)", players: 4, emoji: "🦘" },
];

// Reglages par defaut d'une partie (pre-remplis dans l'ecran admin).
export const DEFAULT_SETTINGS: Settings = {
  startingAmount: 100, // montant de depart par joueur
  minBet: 5, // mise minimum
  maxBet: 50, // mise maximum
  rebuyAmount: 100, // montant de recave (defaut = montant de depart)
  bettingTimerSec: 60, // timer de paris (0 = desactive)
  actorReward: 50, // recompense de l'acteur gagnant (motivation)
};
