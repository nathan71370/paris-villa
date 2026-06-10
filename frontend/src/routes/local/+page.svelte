<!-- MODE LOCAL : tout se joue sur un seul appareil (PC). Joueurs ajoutes a la
     main, et pendant une manche chaque parieur mise A TOUR DE ROLE sur l'ecran. -->
<script lang="ts">
  import { onMount } from "svelte";
  import {
    localState,
    hasGame,
    newGame,
    addLocalPlayer,
    removeLocalPlayer,
    updateLocalSettings,
    setLocalMiniGames,
    startLocalRound,
    localPlaceBet,
    localSkip,
    localForceReveal,
    localPickWinner,
  } from "$lib/stores/localGame";
  import Card from "$lib/components/Card.svelte";
  import Pill from "$lib/components/Pill.svelte";
  import Avatar from "$lib/components/Avatar.svelte";
  import SettingsDrawer from "$lib/components/SettingsDrawer.svelte";
  import {
    Users, Dices, RotateCcw, PencilLine, Trophy, SlidersHorizontal, UserX, Plus,
    SkipForward, Eye, CheckCircle2, Home, PartyPopper,
  } from "lucide-svelte";
  import type { PlayerView, RoundMode } from "$shared/types";

  let showSettings = false;
  let newPlayerName = "";
  let errorMsg = "";
  let customQuestion = "";
  let customCount = 2;

  // Saisie du pari du joueur en cours.
  let selectedTarget: string | null = null;
  let betAmount: number | null = null;
  let lastBettorId: string | null = null;

  onMount(() => {
    if (!hasGame()) newGame();
  });

  function flash(err: string | null) {
    if (err) {
      errorMsg = err;
      setTimeout(() => (errorMsg = ""), 4000);
    }
  }

  // --- Etat derive ---------------------------------------------------------
  $: state = $localState;
  $: round = state?.round ?? null;
  $: players = state?.players ?? [];
  $: settings = state?.settings ?? null;
  $: connectedCount = players.length; // en local, tous "connectes"
  $: actorPlayers = round
    ? round.actorIds.map((id) => players.find((p) => p.id === id)).filter((p): p is PlayerView => Boolean(p))
    : [];
  // Joueur dont c'est le tour de parier (hot-seat).
  $: currentBettor = round?.status === "betting" ? players.find((p) => p.state === "must_bet") ?? null : null;

  $: minBet = settings?.minBet ?? 1;
  $: maxBet = settings?.maxBet ?? 1;
  $: forcedAllIn = !!currentBettor && currentBettor.balance > 0 && currentBettor.balance < minBet;
  $: maxAmount = currentBettor ? Math.min(maxBet, currentBettor.balance) : 0;

  // Quand on passe au parieur suivant, on reinitialise la saisie.
  $: if (currentBettor && currentBettor.id !== lastBettorId) {
    lastBettorId = currentBettor.id;
    selectedTarget = null;
    betAmount =
      currentBettor.balance < minBet
        ? currentBettor.balance
        : Math.min(Math.max(minBet, 1), Math.min(maxBet, currentBettor.balance));
  }

  // --- Actions -------------------------------------------------------------
  function addPlayer() {
    const name = newPlayerName.trim();
    if (!name) return;
    flash(addLocalPlayer(name));
    newPlayerName = "";
  }
  function launch(mode: RoundMode) {
    if (mode === "custom") {
      flash(startLocalRound({ mode, question: customQuestion, count: customCount }));
      customQuestion = "";
    } else {
      flash(startLocalRound({ mode }));
    }
  }
  function submitBet() {
    if (!currentBettor || !selectedTarget) return;
    const amt = forcedAllIn ? currentBettor.balance : betAmount ?? minBet;
    flash(localPlaceBet(currentBettor.id, amt, selectedTarget));
  }
  function passTurn() {
    if (currentBettor) flash(localSkip(currentBettor.id));
  }
  function pick(id: string) {
    flash(localPickWinner(id));
  }

  const fmtOdds = (o: number | null | undefined) => (o == null ? "—" : `x${o.toFixed(2)}`);
</script>

<svelte:head><title>Mode local — Paris Villa</title></svelte:head>

<div class="min-h-screen max-w-2xl mx-auto px-5 py-8">
  <!-- En-tete -->
  <div class="flex items-center justify-between mb-6">
    <div>
      <Pill variant="sage">Mode local</Pill>
      <h1 class="font-display text-4xl mt-2">Paris Villa</h1>
    </div>
    <div class="flex items-center gap-2">
      <a href="/" class="p-2.5 rounded-card bg-white shadow-card hover:bg-cream-deep transition-colors" aria-label="Accueil">
        <Home size={18} />
      </a>
      <button class="inline-flex items-center gap-2 px-4 py-2.5 rounded-card bg-white shadow-card text-sm font-medium hover:bg-cream-deep transition-colors"
        on:click={() => (showSettings = true)}>
        <SlidersHorizontal size={16} /> Réglages
      </button>
    </div>
  </div>

  {#if errorMsg}
    <div class="mb-4 p-3 rounded-card bg-danger text-white text-sm">{errorMsg}</div>
  {/if}

  {#if state}
    <!-- ===== JOUEURS ===== -->
    <Card>
      <div class="flex items-center justify-between mb-3">
        <h2 class="font-semibold flex items-center gap-2"><Users size={16} /> Joueurs ({players.length})</h2>
      </div>
      {#if players.length === 0}
        <p class="text-ink-mute text-sm mb-3">Ajoute les joueurs présents autour de toi.</p>
      {:else}
        <div class="space-y-2 mb-3">
          {#each players as p (p.id)}
            <div class="flex items-center gap-2.5">
              <Avatar name={p.name} size={32} dimmed={p.balance <= 0} />
              <div class="flex-1 min-w-0"><div class="font-medium truncate">{p.name}</div></div>
              {#if round && round.status !== "resolved" && round.actorIds.includes(p.id)}
                <Pill variant="gold">Acteur</Pill>
              {:else if round?.status === "betting" && p.balance > 0}
                {#if round.betStatus.find((b) => b.id === p.id)?.done}
                  <CheckCircle2 size={18} class="text-sage" />
                {/if}
              {:else if p.balance <= 0}
                <Pill variant="danger">À sec 🍺</Pill>
              {/if}
              <div class="font-display text-lg tnum w-12 text-right">{p.balance}</div>
              {#if !round || round.status === "resolved"}
                <button class="shrink-0 p-1 text-ink-mute hover:text-danger" on:click={() => removeLocalPlayer(p.id)}
                  title="Retirer" aria-label="Retirer">
                  <UserX size={16} />
                </button>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
      {#if !round || round.status === "resolved"}
        <form class="flex gap-2" on:submit|preventDefault={addPlayer}>
          <input class="flex-1 px-3 py-2 rounded-card bg-cream-deep outline-none text-sm"
            placeholder="Nom du joueur" bind:value={newPlayerName} maxlength="24" />
          <button type="submit" class="px-4 py-2 rounded-card bg-accent text-white text-sm font-medium flex items-center gap-1 disabled:opacity-40"
            disabled={!newPlayerName.trim()}>
            <Plus size={15} /> Ajouter
          </button>
        </form>
      {/if}
    </Card>

    <!-- ===== ZONE DE JEU ===== -->
    <div class="mt-5">
      {#if !round || round.status === "resolved"}
        <!-- Resultat de la manche precedente -->
        {#if round && round.status === "resolved"}
          <Card variant="cream">
            <div class="flex items-center gap-2 mb-2">
              <Trophy size={18} class="text-gold" />
              <span class="font-semibold">Manche {round.number} terminée</span>
            </div>
            <p class="text-sm">
              <b>{players.find((p) => p.id === round.winnerId)?.name}</b> remporte
              « {round.emoji} {round.label} » et empoche <b class="tnum">{round.reward ?? 0}</b>
              (récompense). Pot redistribué aux parieurs : <b class="tnum">{round.pot ?? 0}</b>.
            </p>
            <div class="grid grid-cols-2 gap-2 mt-4">
              <button class="py-3 rounded-card bg-sage text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
                on:click={() => launch("replay")} disabled={players.length < 3}>
                <RotateCcw size={18} /> Rejouer ce jeu
              </button>
              <button class="py-3 rounded-card bg-accent text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
                on:click={() => launch("random")} disabled={players.length < 3}>
                <Dices size={18} /> Manche aléatoire
              </button>
            </div>
          </Card>
        {/if}

        <!-- Lancer une manche -->
        <Card padded={true}>
          <h2 class="font-semibold text-lg mb-1 mt-1">Lancer une manche</h2>
          {#if players.length < 3}
            <p class="text-ink-mute text-sm mb-3">Ajoute au moins 3 joueurs pour lancer (2 acteurs + 1 parieur).</p>
          {/if}
          <div class="grid sm:grid-cols-3 gap-3 mt-3" class:opacity-40={players.length < 3} class:pointer-events-none={players.length < 3}>
            <button class="p-4 rounded-card bg-accent text-white text-left" on:click={() => launch("random")}>
              <Dices size={22} />
              <div class="font-semibold mt-2">Aléatoire</div>
              <div class="text-white/70 text-xs">Un mini-jeu au hasard</div>
            </button>
            <button class="p-4 rounded-card bg-sage text-white text-left" on:click={() => launch("replay")}>
              <RotateCcw size={22} />
              <div class="font-semibold mt-2">Rejouer</div>
              <div class="text-white/70 text-xs">Même jeu, autres acteurs</div>
            </button>
            <div class="p-4 rounded-card bg-cream-deep">
              <PencilLine size={22} class="text-ink-soft" />
              <div class="font-semibold mt-2 text-sm">Custom</div>
            </div>
          </div>
          <form class="mt-3 flex flex-wrap gap-2" on:submit|preventDefault={() => launch("custom")}>
            <input class="flex-1 min-w-[180px] px-3 py-2 rounded-card bg-cream-deep outline-none text-sm"
              placeholder="Ex : qui court le plus vite ?" bind:value={customQuestion} />
            <input type="number" min="2" class="w-20 px-3 py-2 rounded-card bg-cream-deep outline-none text-center"
              bind:value={customCount} title="Nombre d'acteurs" />
            <button type="submit" class="px-4 py-2 rounded-card bg-ink text-cream text-sm font-medium disabled:opacity-40"
              disabled={!customQuestion.trim() || players.length < 3}>Lancer custom</button>
          </form>
        </Card>

      {:else}
        <!-- ===== MANCHE EN COURS ===== -->
        <Card variant="ink">
          <Pill variant="ink">Manche {round.number} · {round.mode}</Pill>
          <div class="font-display text-3xl mt-2">{round.emoji} {round.label}</div>
          <div class="flex flex-wrap gap-2 mt-3">
            {#each actorPlayers as a (a.id)}
              <div class="flex items-center gap-2 bg-cream/10 rounded-full pl-1 pr-3 py-1">
                <Avatar name={a.name} size={26} /><span class="text-sm">{a.name}</span>
              </div>
            {/each}
          </div>
        </Card>

        {#if round.status === "betting"}
          <!-- Progression -->
          <div class="flex items-center justify-between mt-4 mb-2 px-1">
            <span class="text-sm font-medium flex items-center gap-2"><Eye size={15} /> Paris {round.bettorsPlaced}/{round.bettorsTotal}</span>
            <button class="text-sm text-accent-deep underline" on:click={localForceReveal}>Fermer les paris</button>
          </div>
          <div class="flex flex-wrap gap-1.5 mb-4 px-1">
            {#each round.betStatus as b (b.id)}
              <span class="text-xs px-2.5 py-1 rounded-full {b.done ? 'bg-sage/15 text-sage' : 'bg-cream-deep text-ink-mute'}">
                {b.skipped ? "⊘" : b.done ? "✓" : "…"} {b.name}
              </span>
            {/each}
          </div>

          {#if currentBettor}
            <!-- HOT-SEAT : c'est au tour de currentBettor -->
            <Card>
              <div class="text-center mb-4">
                <div class="text-ink-mute text-xs uppercase tracking-[2px]">C'est au tour de</div>
                <div class="flex items-center justify-center gap-2 mt-1">
                  <Avatar name={currentBettor.name} size={36} />
                  <span class="font-display text-3xl">{currentBettor.name}</span>
                </div>
                <div class="text-ink-mute text-sm mt-1">Solde : <b class="tnum">{currentBettor.balance}</b> — sur qui tu mises ?</div>
              </div>

              <div class="grid grid-cols-2 gap-2 mb-4">
                {#each actorPlayers as a (a.id)}
                  <button class="p-3 rounded-card border-2 text-left transition-colors {selectedTarget === a.id ? 'border-accent bg-accent/5' : 'border-line'}"
                    on:click={() => (selectedTarget = a.id)}>
                    <div class="flex items-center gap-2"><Avatar name={a.name} size={28} /><span class="font-medium text-sm truncate">{a.name}</span></div>
                  </button>
                {/each}
              </div>

              {#if forcedAllIn}
                <div class="bg-accent/10 text-accent-deep text-sm rounded-card p-3 mb-3 text-center">
                  Solde sous le minimum → <b>all-in forcé : {currentBettor.balance}</b>
                </div>
              {:else}
                <div class="mb-3">
                  <div class="flex items-center justify-between text-xs text-ink-mute mb-1">
                    <span>Mise (min {minBet} · max {maxAmount})</span>
                    <span class="font-display text-2xl text-ink tnum">{betAmount}</span>
                  </div>
                  <input type="range" min={minBet} max={maxAmount} step="1" bind:value={betAmount} class="w-full accent-accent" />
                </div>
              {/if}

              <button class="w-full py-3 rounded-card bg-accent text-white font-semibold text-lg disabled:opacity-40"
                disabled={!selectedTarget} on:click={submitBet}>
                {selectedTarget ? `Miser ${forcedAllIn ? currentBettor.balance : betAmount}` : "Choisis un joueur"}
              </button>
              <button class="w-full mt-2 py-2.5 rounded-card bg-cream-deep text-ink-soft font-medium flex items-center justify-center gap-2 hover:bg-line transition-colors"
                on:click={passTurn}>
                <SkipForward size={16} /> Passer le tour de {currentBettor.name}
              </button>
            </Card>
          {/if}

        {:else if round.status === "revealed"}
          <!-- Cotes + designation du vainqueur -->
          <div class="rounded-card-lg shadow-card-lg p-5 bg-accent text-white text-center mt-4 mb-4">
            <PartyPopper size={32} class="mx-auto" />
            <div class="font-display text-2xl mt-1">C'est parti, jouez !</div>
            <p class="text-white/80 text-sm">Pot en jeu : {round.totalPot} · puis désigne le vainqueur ↓</p>
          </div>
          <Card>
            <h2 class="font-semibold mb-3">Qui a gagné ?</h2>
            <div class="grid sm:grid-cols-2 gap-3">
              {#each actorPlayers as a (a.id)}
                <button class="p-4 rounded-card border-2 border-line hover:border-accent text-left transition-colors"
                  on:click={() => pick(a.id)}>
                  <div class="flex items-center gap-3">
                    <Avatar name={a.name} size={38} />
                    <div class="flex-1">
                      <div class="font-semibold">{a.name}</div>
                      <div class="text-ink-mute text-xs tnum">{round.totalByActor?.[a.id] || 0} misé · cote {fmtOdds(round.odds?.[a.id])}</div>
                    </div>
                    <Trophy size={18} class="text-ink-mute" />
                  </div>
                </button>
              {/each}
            </div>
          </Card>
        {/if}
      {/if}

      <!-- ===== HISTORIQUE ===== -->
      {#if state.history.length}
        <Card>
          <h2 class="font-semibold mb-3 mt-5">Historique</h2>
          <div class="space-y-3">
            {#each state.history as h (h.number)}
              <div class="border-b border-line pb-3 last:border-0 last:pb-0">
                <div class="flex items-center justify-between text-sm">
                  <span class="font-medium">#{h.number} · {h.emoji} {h.label}</span>
                  <span class="text-ink-mute">+{h.reward} / pot {h.pot}</span>
                </div>
                <div class="text-xs text-ink-mute mt-1">Vainqueur : <b class="text-sage">{h.winner}</b> · Acteurs : {h.actors.join(", ")}</div>
                <div class="flex flex-wrap gap-1.5 mt-2">
                  {#each h.bets as b}
                    <span class="text-[11px] px-2 py-0.5 rounded-full {b.delta >= 0 ? 'bg-sage/10 text-sage' : 'bg-danger/10 text-danger'}">
                      {b.player} → {b.target} ({b.amount}) {b.delta >= 0 ? `+${b.delta}` : b.delta}
                    </span>
                  {/each}
                </div>
              </div>
            {/each}
          </div>
        </Card>
      {/if}
    </div>

    <!-- Panneau reglages (partage avec l'admin) -->
    <SettingsDrawer
      bind:open={showSettings}
      settings={state.settings}
      miniGames={state.miniGames}
      running={state.status !== "lobby"}
      onUpdateSettings={updateLocalSettings}
      onSetMiniGames={setLocalMiniGames}
    />
  {/if}
</div>
