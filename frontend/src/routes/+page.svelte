<!-- ECRAN D'ACCUEIL : deux choix — nouvelle partie (hote/PC) ou rejoindre (tel). -->
<script lang="ts">
  import { goto } from "$app/navigation";
  import { createGame } from "$lib/stores/game";
  import Card from "$lib/components/Card.svelte";
  import Pill from "$lib/components/Pill.svelte";
  import { Dices, Smartphone, Loader, MonitorSmartphone } from "lucide-svelte";

  let creating = false;
  let joinCode = "";

  async function handleCreate() {
    creating = true;
    const code = await createGame();
    goto(`/admin?code=${code}`);
  }

  function handleJoin() {
    const code = joinCode.trim().toUpperCase();
    if (code.length >= 3) goto(`/play?code=${code}`);
  }
</script>

<div class="min-h-screen flex flex-col items-center px-5 py-12">
  <div class="w-full max-w-md">
    <!-- En-tete -->
    <div class="text-center mb-10">
      <Pill variant="accent">Soirée villa</Pill>
      <h1 class="font-display text-6xl leading-none mt-4 mb-3">Paris&nbsp;Villa</h1>
      <p class="text-ink-mute text-sm leading-relaxed">
        Misez vos jetons sur vos potes pendant les mini-jeux. L'hôte ouvre la partie sur le PC,
        chacun rejoint avec son téléphone.
      </p>
    </div>

    <!-- Choix 1 : nouvelle partie -->
    <button class="w-full text-left mb-4" on:click={handleCreate} disabled={creating}>
      <Card variant="ink">
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-card bg-cream/10 flex items-center justify-center">
            {#if creating}
              <Loader size={22} class="animate-spin" />
            {:else}
              <Dices size={22} />
            {/if}
          </div>
          <div class="flex-1">
            <div class="font-semibold text-lg">Démarrer une nouvelle partie</div>
            <div class="text-cream/60 text-sm">Pour l'écran admin (PC)</div>
          </div>
        </div>
      </Card>
    </button>

    <!-- Choix 2 : rejoindre avec un code -->
    <Card>
      <div class="flex items-center gap-4 mb-4">
        <div class="w-12 h-12 rounded-card bg-accent/10 flex items-center justify-center text-accent-deep">
          <Smartphone size={22} />
        </div>
        <div class="flex-1">
          <div class="font-semibold text-lg">Rejoindre avec un code</div>
          <div class="text-ink-mute text-sm">Depuis ton téléphone</div>
        </div>
      </div>
      <form class="flex gap-2" on:submit|preventDefault={handleJoin}>
        <input
          class="flex-1 px-4 py-3 rounded-card bg-cream-deep text-center text-2xl font-display tracking-[0.3em] uppercase outline-none focus:ring-2 focus:ring-accent/40"
          maxlength="4"
          placeholder="CODE"
          bind:value={joinCode}
          autocomplete="off"
        />
        <button
          type="submit"
          class="px-5 rounded-card bg-accent text-white font-semibold disabled:opacity-40"
          disabled={joinCode.trim().length < 3}
        >
          OK
        </button>
      </form>
    </Card>

    <!-- Choix 3 : mode local (un seul appareil) -->
    <button class="w-full text-left mt-4" on:click={() => goto("/local")}>
      <Card>
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-card bg-sage/10 flex items-center justify-center text-sage">
            <MonitorSmartphone size={22} />
          </div>
          <div class="flex-1">
            <div class="font-semibold text-lg">Jouer en local</div>
            <div class="text-ink-mute text-sm">Un seul appareil — chacun mise à son tour</div>
          </div>
        </div>
      </Card>
    </button>

    <p class="text-center text-ink-mute text-xs mt-8">
      État en mémoire le temps d'une soirée — rien n'est sauvegardé.
    </p>
  </div>
</div>
