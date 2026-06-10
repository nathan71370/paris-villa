<!-- Lanceur de manche "custom" : question libre + acteurs au hasard OU choisis a
     la main. Partage par l'ecran admin et le mode local. -->
<script lang="ts">
  import Avatar from "$lib/components/Avatar.svelte";
  import { Shuffle, MousePointerClick } from "lucide-svelte";
  import type { PlayerView } from "$shared/types";

  export let players: PlayerView[] = [];
  export let disabled = false;
  export let onLaunch: (opts: { question: string; count?: number; actorIds?: string[] }) => void = () => {};

  let question = "";
  let mode: "random" | "choose" = "random";
  let count = 2;
  let selected: string[] = [];

  // Joueurs selectionnables (connectes).
  $: selectable = players.filter((p) => p.connected);

  function toggle(id: string) {
    selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
  }

  $: canLaunch =
    !disabled &&
    question.trim().length > 0 &&
    (mode === "random" ? count >= 2 : selected.length >= 2);

  function launch() {
    if (!canLaunch) return;
    if (mode === "choose") {
      onLaunch({ question, actorIds: selected });
    } else {
      onLaunch({ question, count });
    }
    question = "";
    selected = [];
  }
</script>

<div class="mt-3 space-y-3">
  <input class="w-full px-3 py-2.5 rounded-card bg-cream-deep outline-none text-sm"
    placeholder="Ta question / ton défi (ex : qui court le plus vite ?)" bind:value={question} />

  <!-- Choix du mode d'acteurs -->
  <div class="flex gap-2">
    <button type="button" class="flex-1 py-2 rounded-card text-sm font-medium flex items-center justify-center gap-2 transition-colors
      {mode === 'random' ? 'bg-ink text-cream' : 'bg-cream-deep text-ink-soft'}"
      on:click={() => (mode = "random")}>
      <Shuffle size={15} /> Acteurs au hasard
    </button>
    <button type="button" class="flex-1 py-2 rounded-card text-sm font-medium flex items-center justify-center gap-2 transition-colors
      {mode === 'choose' ? 'bg-ink text-cream' : 'bg-cream-deep text-ink-soft'}"
      on:click={() => (mode = "choose")}>
      <MousePointerClick size={15} /> Choisir les acteurs
    </button>
  </div>

  {#if mode === "random"}
    <label class="flex items-center gap-2 text-sm">
      <span class="text-ink-mute">Nombre d'acteurs</span>
      <input type="number" min="2" class="w-20 px-3 py-2 rounded-card bg-cream-deep outline-none text-center"
        bind:value={count} />
    </label>
  {:else}
    <div>
      <div class="text-ink-mute text-xs mb-2">Clique les joueurs qui vont jouer ({selected.length} sélectionné{selected.length > 1 ? "s" : ""})</div>
      <div class="flex flex-wrap gap-2">
        {#each selectable as p (p.id)}
          <button type="button"
            class="flex items-center gap-1.5 pl-1 pr-3 py-1 rounded-full border-2 transition-colors
              {selected.includes(p.id) ? 'border-accent bg-accent/10' : 'border-line'}"
            on:click={() => toggle(p.id)}>
            <Avatar name={p.name} size={24} />
            <span class="text-sm">{p.name}</span>
          </button>
        {/each}
      </div>
    </div>
  {/if}

  <button type="button" class="w-full py-2.5 rounded-card bg-accent text-white text-sm font-semibold disabled:opacity-40"
    disabled={!canLaunch} on:click={launch}>
    Lancer la manche
  </button>
</div>
