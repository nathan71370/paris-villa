// Retours sensoriels cote telephone : petits sons (synthetises en Web Audio,
// aucun fichier a charger) + vibration, declenches aux moments cles d'une manche.
//
// Contrainte navigateur : l'audio ne demarre qu'apres une interaction utilisateur
// -> on appelle initAudio() au join et au premier "pointerdown".
import { browser } from "$app/environment";
import { writable } from "svelte/store";

// --- Muet (persiste) ------------------------------------------------------

const MUTE_KEY = "pv_muted";
function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Etat "muet" reactif (le joueur peut couper le son/vibration). */
export const muted = writable<boolean>(browser ? loadMuted() : false);

let isMuted = false;
muted.subscribe((m) => (isMuted = m));

export function toggleMute(): void {
  muted.update((m) => {
    const next = !m;
    try {
      localStorage.setItem(MUTE_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
    return next;
  });
}

// --- Audio ----------------------------------------------------------------

let ctx: AudioContext | null = null;
let unlocked = false;

/**
 * Cree/reprend le contexte audio (a appeler suite a un GESTE utilisateur).
 * Sur iOS Safari, il faut en plus jouer un buffer silencieux dans le geste pour
 * "debloquer" l'audio -> c'est ce qu'on fait une fois.
 */
export function initAudio(): void {
  if (!browser) return;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") void ctx.resume();
    if (!unlocked) {
      // Buffer muet ultra-court -> debloque l'audio sur iOS.
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
      unlocked = true;
    }
  } catch {
    /* audio indisponible -> on continue sans */
  }
}

/** Joue une petite sequence de notes (frequence Hz, instant t en s). */
function playSeq(notes: { f: number; t: number }[], dur = 0.12, gain = 0.06): void {
  if (!ctx || isMuted) return;
  const t0 = ctx.currentTime;
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.value = n.f;
    g.gain.setValueAtTime(0.0001, t0 + n.t);
    g.gain.exponentialRampToValueAtTime(gain, t0 + n.t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t0 + n.t);
    osc.stop(t0 + n.t + dur + 0.03);
  }
}

/** Vibration (ignoree si non supportee ou muet). */
function buzz(pattern: number | number[]): void {
  if (!browser || isMuted) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* non supporte */
  }
}

export type Cue = "turn" | "go" | "win" | "lose" | "shot";

/** Declenche le retour (son + vibration) associe a un moment de jeu. */
export function cue(name: Cue): void {
  initAudio();
  switch (name) {
    case "turn": // c'est ton tour de parier
      playSeq([{ f: 660, t: 0 }, { f: 880, t: 0.1 }]);
      buzz(180);
      break;
    case "go": // c'est parti, lancez le jeu
      playSeq([{ f: 523, t: 0 }, { f: 659, t: 0.1 }, { f: 784, t: 0.2 }, { f: 1046, t: 0.32 }], 0.16);
      buzz([120, 50, 120]);
      break;
    case "win": // tu as gagne
      playSeq([{ f: 659, t: 0 }, { f: 784, t: 0.09 }, { f: 1046, t: 0.18 }, { f: 1318, t: 0.3 }], 0.16);
      buzz([80, 40, 80, 40, 160]);
      break;
    case "lose": // tu as perdu
      playSeq([{ f: 392, t: 0 }, { f: 311, t: 0.12 }, { f: 247, t: 0.26 }], 0.2);
      buzz(280);
      break;
    case "shot": // a sec -> bois un shot
      playSeq([{ f: 196, t: 0 }, { f: 175, t: 0.18 }], 0.22, 0.07);
      buzz([200, 90, 200]);
      break;
  }
}
