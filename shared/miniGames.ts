// Mini-jeux pre-enregistres seedes dans chaque nouvelle partie.
//
// Contrainte : peu de preparation + vainqueur OBJECTIF (pas de jury, pas de
// concours de chant). `players` = nombre d'acteurs necessaires pour ce jeu.
// L'hote peut editer/ajouter/supprimer cette liste depuis l'ecran admin.
import type { MiniGame, Settings } from "./types";

export const DEFAULT_MINI_GAMES: MiniGame[] = [
  // --- Defis physiques / manuels (vainqueur objectif, peu de prepa) ---------
  { id: "bras-de-fer", label: "Bras de fer", players: 2, emoji: "💪", category: "jeu" },
  { id: "shifumi", label: "Shifumi (pierre-feuille-ciseaux)", players: 2, emoji: "✊", category: "jeu" },
  { id: "sprint", label: "Sprint / course (50 m)", players: 4, emoji: "🏃", category: "jeu" },
  { id: "bataille-pouces", label: "Bataille de pouces", players: 2, emoji: "👍", category: "jeu" },
  { id: "apnee", label: "Apnée la plus longue", players: 4, emoji: "🫁", category: "jeu" },
  { id: "chaise", label: "Chaise au mur la plus longue", players: 4, emoji: "🪑", category: "jeu" },
  { id: "pile-ou-face", label: "Pile ou face deviné", players: 2, emoji: "🪙", category: "jeu" },
  { id: "saut", label: "Saut le plus haut (mur)", players: 4, emoji: "🦘", category: "jeu" },
  { id: "equilibre", label: "Équilibre sur un pied le plus longtemps", players: 4, emoji: "🦩", category: "jeu" },
  { id: "gainage", label: "Planche / gainage le plus longtemps", players: 4, emoji: "🧘", category: "jeu" },
  { id: "pompes", label: "Le plus de pompes en 30 s", players: 2, emoji: "🤸", category: "jeu" },
  { id: "squats", label: "Le plus de squats en 30 s", players: 4, emoji: "🦵", category: "jeu" },
  { id: "verre-rapide", label: "Boire un verre d'eau le plus vite", players: 2, emoji: "🥤", category: "jeu" },
  { id: "pas-rire", label: "Tenir le plus longtemps sans rire", players: 2, emoji: "😐", category: "jeu" },
  { id: "bouchon", label: "Lancer un bouchon dans un verre (1er réussi)", players: 4, emoji: "🍾", category: "jeu" },
  { id: "pieces", label: "Empiler le plus de pièces en 30 s", players: 4, emoji: "🪙", category: "jeu" },
  { id: "cligner", label: "Ne pas cligner des yeux le plus longtemps", players: 2, emoji: "👁️", category: "jeu" },
  { id: "cloche-pied", label: "Tenir en équilibre objet sur la tête", players: 4, emoji: "🤹", category: "jeu" },
  { id: "jonglage", label: "Jonglage / coups de pied au ballon", players: 2, emoji: "⚽", category: "jeu" },
  { id: "objet-rouge", label: "1er à rapporter un objet rouge", players: 4, emoji: "🔴", category: "jeu" },

  // --- Questions / quiz / defis a base de question (l'hote tranche) ----------
  { id: "q-pays", label: "Citer le plus de pays en 30 s", players: 2, emoji: "🌍", category: "question" },
  { id: "q-voitures", label: "Citer le plus de marques de voiture en 30 s", players: 2, emoji: "🚗", category: "question" },
  { id: "q-capitales", label: "Citer le plus de capitales en 30 s", players: 2, emoji: "🏛️", category: "question" },
  { id: "q-prenoms", label: "Citer le plus de prénoms en 20 s", players: 2, emoji: "📛", category: "question" },
  { id: "q-films", label: "Citer 5 films d'un même acteur (1er)", players: 2, emoji: "🎬", category: "question" },
  { id: "q-logos", label: "Deviner le plus de logos de marque", players: 4, emoji: "🏷️", category: "question" },
  { id: "q-proche", label: "Estimer un nombre — le plus proche gagne", players: 4, emoji: "🔢", category: "question" },
  { id: "q-drapeaux", label: "Reconnaître le plus de drapeaux", players: 2, emoji: "🚩", category: "question" },
  { id: "q-anagramme", label: "1er à résoudre une anagramme", players: 4, emoji: "🔤", category: "question" },
  { id: "q-calcul", label: "1er à donner le bon résultat d'un calcul", players: 4, emoji: "➗", category: "question" },
  { id: "q-couleur", label: "Citer le plus d'objets d'une couleur (30 s)", players: 2, emoji: "🎨", category: "question" },
  { id: "q-chanson", label: "Compléter le plus de paroles de chansons", players: 2, emoji: "🎤", category: "question" },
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
