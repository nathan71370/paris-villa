<!-- Panneau lateral des reglages, partage par l'ecran admin (en ligne) et le
     mode local. Gere ses propres brouillons et remonte les changements via des
     callbacks (onUpdateSettings / onSetMiniGames). -->
<script lang="ts">
  import { fly, fade } from "svelte/transition";
  import { SlidersHorizontal, X, Dices, Plus, Trash2, HelpCircle } from "lucide-svelte";
  import type { Settings, MiniGame } from "$shared/types";

  export let open = false;
  export let settings: Settings;
  export let miniGames: MiniGame[];
  /** true une fois la partie demarree (note sur le montant de depart). */
  export let running = false;
  export let onUpdateSettings: (s: Partial<Settings>) => void = () => {};
  export let onSetMiniGames: (list: MiniGame[]) => void = () => {};

  // Brouillons locaux. On les (re)initialise depuis les props a l'ouverture, et
  // on les remet a null a la fermeture pour resynchroniser au prochain ouvrage.
  let draft: Settings | null = null;
  let miniDraft: MiniGame[] = [];
  $: if (open && !draft) {
    draft = { ...settings };
    miniDraft = miniGames.map((g) => ({ ...g }));
  }
  $: if (!open && draft) {
    draft = null;
  }

  function saveSettings() {
    if (draft) onUpdateSettings({ ...draft });
  }
  function addMini(category: "jeu" | "question") {
    const isQ = category === "question";
    miniDraft = [
      ...miniDraft,
      { id: "", label: isQ ? "Nouvelle question" : "Nouveau jeu", players: 2, emoji: isQ ? "❓" : "🎲", category },
    ];
  }
  // Affichage groupe : jeux puis questions (indices reels conserves).
  $: indexedMini = miniDraft.map((g, i) => ({ g, i }));
  $: jeux = indexedMini.filter((x) => x.g.category !== "question");
  $: questions = indexedMini.filter((x) => x.g.category === "question");
  function removeMini(i: number) {
    miniDraft = miniDraft.filter((_, idx) => idx !== i);
  }
  function saveMiniGames() {
    onSetMiniGames(miniDraft);
  }
</script>

{#if open && draft}
  <button class="fixed inset-0 z-40 bg-ink/40" transition:fade={{ duration: 150 }}
    on:click={() => (open = false)} aria-label="Fermer les réglages"></button>

  <aside class="fixed top-0 right-0 z-50 h-full w-full max-w-lg bg-cream shadow-card-lg overflow-y-auto"
    transition:fly={{ x: 440, duration: 220 }}>
    <div class="p-6">
      <div class="flex items-center justify-between mb-6">
        <h2 class="font-display text-3xl flex items-center gap-3"><SlidersHorizontal size={22} /> Réglages</h2>
        <button class="p-2 rounded-full hover:bg-cream-deep transition-colors"
          on:click={() => (open = false)} aria-label="Fermer"><X size={20} /></button>
      </div>

      <div class="grid grid-cols-2 gap-3 text-sm">
        <label class="block">
          <span class="text-ink-mute text-xs">Montant de départ</span>
          <input type="number" class="w-full mt-1 px-3 py-2 rounded-card bg-cream-deep outline-none focus:ring-2 focus:ring-accent/30"
            bind:value={draft.startingAmount} on:change={saveSettings} />
        </label>
        <label class="block">
          <span class="text-ink-mute text-xs">Recave</span>
          <input type="number" class="w-full mt-1 px-3 py-2 rounded-card bg-cream-deep outline-none focus:ring-2 focus:ring-accent/30"
            bind:value={draft.rebuyAmount} on:change={saveSettings} />
        </label>
        <label class="block">
          <span class="text-ink-mute text-xs">Mise min</span>
          <input type="number" class="w-full mt-1 px-3 py-2 rounded-card bg-cream-deep outline-none focus:ring-2 focus:ring-accent/30"
            bind:value={draft.minBet} on:change={saveSettings} />
        </label>
        <label class="block">
          <span class="text-ink-mute text-xs">Mise max</span>
          <input type="number" class="w-full mt-1 px-3 py-2 rounded-card bg-cream-deep outline-none focus:ring-2 focus:ring-accent/30"
            bind:value={draft.maxBet} on:change={saveSettings} />
        </label>
        <label class="block">
          <span class="text-ink-mute text-xs">Récompense acteur gagnant</span>
          <input type="number" min="0" class="w-full mt-1 px-3 py-2 rounded-card bg-cream-deep outline-none focus:ring-2 focus:ring-accent/30"
            bind:value={draft.actorReward} on:change={saveSettings} />
        </label>
        <label class="block">
          <span class="text-ink-mute text-xs">Timer des paris (s) — 0 = off</span>
          <input type="number" min="0" class="w-full mt-1 px-3 py-2 rounded-card bg-cream-deep outline-none focus:ring-2 focus:ring-accent/30"
            bind:value={draft.bettingTimerSec} on:change={saveSettings} />
        </label>
      </div>
      {#if running}
        <p class="text-ink-mute text-xs mt-3">Le montant de départ ne s'applique qu'aux nouveaux arrivants (la partie a démarré).</p>
      {/if}

      <!-- Groupe JEUX -->
      <div class="flex items-center justify-between mb-2 mt-8">
        <h3 class="font-semibold flex items-center gap-2"><Dices size={18} /> Mini-jeux</h3>
        <button class="text-accent-deep text-sm flex items-center gap-1 hover:underline" on:click={() => addMini("jeu")}>
          <Plus size={14} /> Ajouter
        </button>
      </div>
      <p class="text-ink-mute text-xs mb-3">Vainqueur objectif, peu de préparation. Le nombre = acteurs requis.</p>
      <div class="space-y-2">
        {#each jeux as { g, i } (i)}
          <div class="flex items-center gap-2">
            <input class="w-12 shrink-0 text-center px-1 py-2.5 rounded-card bg-white outline-none"
              bind:value={g.emoji} maxlength="2" aria-label="Emoji" />
            <input class="flex-1 min-w-0 px-3 py-2.5 rounded-card bg-white outline-none"
              bind:value={g.label} aria-label="Nom du mini-jeu" />
            <input type="number" min="2" class="w-14 shrink-0 text-center px-1 py-2.5 rounded-card bg-white outline-none"
              bind:value={g.players} title="Nombre d'acteurs" aria-label="Nombre d'acteurs" />
            <button class="shrink-0 p-2 text-ink-mute hover:text-danger" on:click={() => removeMini(i)} aria-label="Supprimer">
              <Trash2 size={16} />
            </button>
          </div>
        {/each}
      </div>

      <!-- Groupe QUESTIONS -->
      <div class="flex items-center justify-between mb-2 mt-8">
        <h3 class="font-semibold flex items-center gap-2"><HelpCircle size={18} /> Questions</h3>
        <button class="text-accent-deep text-sm flex items-center gap-1 hover:underline" on:click={() => addMini("question")}>
          <Plus size={14} /> Ajouter
        </button>
      </div>
      <p class="text-ink-mute text-xs mb-3">Défi à base de question — l'hôte désigne le vainqueur.</p>
      <div class="space-y-2">
        {#each questions as { g, i } (i)}
          <div class="flex items-center gap-2">
            <input class="w-12 shrink-0 text-center px-1 py-2.5 rounded-card bg-white outline-none"
              bind:value={g.emoji} maxlength="2" aria-label="Emoji" />
            <input class="flex-1 min-w-0 px-3 py-2.5 rounded-card bg-white outline-none"
              bind:value={g.label} aria-label="Nom de la question" />
            <input type="number" min="2" class="w-14 shrink-0 text-center px-1 py-2.5 rounded-card bg-white outline-none"
              bind:value={g.players} title="Nombre d'acteurs" aria-label="Nombre d'acteurs" />
            <button class="shrink-0 p-2 text-ink-mute hover:text-danger" on:click={() => removeMini(i)} aria-label="Supprimer">
              <Trash2 size={16} />
            </button>
          </div>
        {/each}
      </div>

      <button class="mt-5 w-full py-2.5 rounded-card bg-ink text-cream text-sm font-medium hover:bg-ink-soft transition-colors"
        on:click={saveMiniGames}>
        Enregistrer les mini-jeux & questions
      </button>
    </div>
  </aside>
{/if}
