<!-- ECRAN JOUEUR (telephone) : solde temps reel + interface de pari + etats. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/stores";
  import {
    gameState,
    joinGame,
    rejoinGame,
    placeBet,
    skipBet,
    loadPlayer,
    clearPlayer,
  } from "$lib/stores/game";
  import Card from "$lib/components/Card.svelte";
  import Pill from "$lib/components/Pill.svelte";
  import Avatar from "$lib/components/Avatar.svelte";
  import { Beer, Coins, Trophy, Clock, SkipForward, PartyPopper, Volume2, VolumeX } from "lucide-svelte";
  import { browser } from "$app/environment";
  import { cue, initAudio, muted, toggleMute } from "$lib/feedback";
  import type { GameState, PlayerView } from "$shared/types";

  let code = "";
  let name = "";
  let joining = false;
  let joinError = "";

  // Saisie du pari.
  let selectedTarget: string | null = null;
  let betAmount: number | null = null;

  // Horloge qui "tique" chaque seconde (compte a rebours du timer de paris).
  let now = Date.now();

  onMount(() => {
    code = ($page.url.searchParams.get("code") || "").toUpperCase();
    // Reconnexion auto si on a deja une identite pour cette partie.
    const saved = loadPlayer();
    if (saved && saved.code === code) {
      name = saved.name;
      rejoinGame(saved.code, saved.playerId);
    }
    const tick = setInterval(() => (now = Date.now()), 1000);
    // Debloque l'audio au premier contact (politique navigateur).
    const unlock = () => initAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => {
      clearInterval(tick);
      window.removeEventListener("pointerdown", unlock);
    };
  });

  // --- Retours sensoriels (son + vibration) aux transitions cles -----------
  let prevRoundStatus: string | null = null;
  let prevPlayerState: string | null = null;

  function onStateChange(s: GameState | null): void {
    if (!browser || !s) return;
    const rs = s.round?.status ?? null;
    const ps = s.you?.state ?? null;
    // C'est ton tour de parier.
    if (ps === "must_bet" && prevPlayerState !== "must_bet") cue("turn");
    // Paris fermes -> c'est parti, lancez le jeu (tout le monde).
    if (rs === "revealed" && prevRoundStatus === "betting") cue("go");
    // Resultat : gagne / perdu (seulement si on avait mise).
    if (rs === "resolved" && prevRoundStatus === "revealed" && s.you?.bet) {
      cue(s.you.bet.targetId === s.round?.winnerId ? "win" : "lose");
    }
    // On tombe a sec -> bois un shot.
    if (ps === "broke" && prevPlayerState !== "broke") cue("shot");
    prevRoundStatus = rs;
    prevPlayerState = ps;
  }
  $: onStateChange($gameState);

  async function handleJoin() {
    joinError = "";
    joining = true;
    try {
      initAudio(); // le clic "Rejoindre" est un geste -> on debloque l'audio
      await joinGame(code, name);
    } catch (e) {
      joinError = e instanceof Error ? e.message : String(e);
    } finally {
      joining = false;
    }
  }

  // --- Etat derive ---------------------------------------------------------
  $: state = $gameState;
  $: you = state?.you ?? null;
  $: round = state?.round ?? null;
  $: players = state?.players ?? [];
  $: inGame = !!you;

  // Acteurs sur lesquels parier.
  $: actors = round
    ? round.actorIds
        .map((id) => players.find((p) => p.id === id))
        .filter((p): p is PlayerView => Boolean(p))
    : [];

  // Regles de mise (min/max/all-in force).
  $: minBet = state?.settings.minBet ?? 1;
  $: maxBet = state?.settings.maxBet ?? 1;
  $: forcedAllIn = !!you && you.balance > 0 && you.balance < minBet;
  $: maxAmount = you ? Math.min(maxBet, you.balance) : 0;

  // Pre-remplissage du montant selon le contexte.
  $: if (forcedAllIn && you) betAmount = you.balance; // all-in verrouille
  $: if (betAmount == null && you && you.balance > 0 && !forcedAllIn) {
    betAmount = Math.min(Math.max(minBet, 1), maxAmount);
  }

  // Secondes restantes avant fermeture auto des paris (null si pas de timer).
  $: bettingLeft =
    round?.status === "betting" && round.bettingEndsAt
      ? Math.max(0, Math.ceil((round.bettingEndsAt - now) / 1000))
      : null;

  function submitBet() {
    if (!selectedTarget || !you) return;
    placeBet(code, forcedAllIn ? you.balance : (betAmount ?? minBet), selectedTarget);
  }

  function skip() {
    skipBet(code);
  }

  function leave() {
    clearPlayer();
    location.href = "/";
  }
</script>

<svelte:head><title>Jouer — Paris Villa</title></svelte:head>

<div class="min-h-screen max-w-md mx-auto px-5 py-8">
  {#if !inGame}
    <!-- ===== FORMULAIRE DE CONNEXION ===== -->
    <div class="text-center mb-8 mt-6">
      <Pill variant="accent">Rejoindre</Pill>
      <h1 class="font-display text-5xl mt-3">Paris Villa</h1>
      {#if code}
        <p class="text-ink-mute text-sm mt-2">Partie <b class="tracking-widest">{code}</b></p>
      {/if}
    </div>
    <Card>
      <form on:submit|preventDefault={handleJoin}>
        {#if !code}
          <label class="block mb-3">
            <span class="text-ink-mute text-xs">Code de partie</span>
            <input class="w-full mt-1 px-4 py-3 rounded-card bg-cream-deep text-center text-xl uppercase tracking-[0.3em] outline-none"
              maxlength="4" bind:value={code} />
          </label>
        {/if}
        <label class="block">
          <span class="text-ink-mute text-xs">Ton pseudo</span>
          <input class="w-full mt-1 px-4 py-3 rounded-card bg-cream-deep text-lg outline-none focus:ring-2 focus:ring-accent/40"
            placeholder="Ex : Nono" bind:value={name} maxlength="24" />
        </label>
        {#if joinError}
          <p class="text-danger text-sm mt-3">{joinError}</p>
        {/if}
        <button type="submit"
          class="w-full mt-4 py-3 rounded-card bg-accent text-white font-semibold text-lg disabled:opacity-40"
          disabled={joining || !name.trim() || code.length < 3}>
          {joining ? "Connexion…" : "Rejoindre"}
        </button>
      </form>
    </Card>
    <p class="text-center text-ink-mute text-xs mt-6">
      Impossible de rejoindre une partie déjà démarrée.
    </p>
  {:else if you}
    <!-- ===== EN-JEU ===== -->
    <!-- Bandeau solde temps reel -->
    <div class="flex items-center justify-between mb-5">
      <div class="flex items-center gap-3">
        <Avatar name={you.name} size={44} dimmed={you.balance <= 0} />
        <div>
          <div class="font-semibold leading-tight">{you.name}</div>
          <button class="text-ink-mute text-xs underline" on:click={leave}>Quitter</button>
        </div>
      </div>
      <div class="flex items-center gap-3">
        <!-- Couper / activer le son + vibration -->
        <button class="p-2 rounded-full text-ink-mute hover:bg-cream-deep transition-colors"
          on:click={toggleMute} aria-label={$muted ? "Activer le son" : "Couper le son"}>
          {#if $muted}<VolumeX size={20} />{:else}<Volume2 size={20} />{/if}
        </button>
        <div class="text-right">
          <div class="text-ink-mute text-[10px] uppercase tracking-[2px] flex items-center gap-1 justify-end">
            <Coins size={12} /> Solde
          </div>
          <div class="font-display text-4xl tnum" class:text-danger={you.balance <= 0}>{you.balance}</div>
        </div>
      </div>
    </div>

    <!-- ===== BANNIERE DE PHASE (visible par TOUS : parieurs, acteurs, à sec) ===== -->
    {#if round && round.status === "betting"}
      <div class="rounded-card-lg shadow-card p-4 bg-cream-deep mb-4">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <Clock size={18} class="text-ink-soft" />
            <span class="font-semibold">En attente des paris</span>
          </div>
          <div class="flex items-center gap-3">
            {#if bettingLeft !== null}
              <span class="tnum text-sm font-semibold {bettingLeft <= 10 ? 'text-danger animate-pulse-soft' : 'text-ink-mute'}">{bettingLeft}s</span>
            {/if}
            <span class="font-display text-2xl tnum">{round.bettorsPlaced}/{round.bettorsTotal}</span>
          </div>
        </div>
        <div class="w-full h-1.5 bg-cream rounded-full overflow-hidden mt-2.5">
          <div class="h-full bg-accent transition-all"
            style="width:{round.bettorsTotal ? (round.bettorsPlaced / round.bettorsTotal) * 100 : 0}%"></div>
        </div>
        <p class="text-ink-mute text-xs mt-2">La partie démarre dès que tout le monde a parié ou passé.</p>
      </div>
    {:else if round && round.status === "revealed"}
      <div class="rounded-card-lg shadow-card-lg p-5 bg-accent text-white text-center mb-4 animate-pop">
        <PartyPopper size={36} class="mx-auto" />
        <div class="font-display text-3xl mt-2">C'est parti !</div>
        <p class="text-white/80 text-sm mt-1">
          {#if you.state === "actor"}
            À toi de jouer — montre ce que tu sais faire !
          {:else}
            Lancez le mini-jeu. Que le meilleur gagne !
          {/if}
        </p>
      </div>
    {/if}

    <!-- ===== ETAT "A SEC" (doit boire) ===== -->
    {#if you.state === "broke"}
      <Card variant="ink">
        <div class="text-center py-3">
          <Beer size={40} class="mx-auto text-gold animate-pulse-soft" />
          <div class="font-display text-3xl mt-3">Tu es à sec !</div>
          <p class="text-cream/70 text-sm mt-2">
            Bois un shot 🍺. Tu ne peux plus parier, mais tu restes dans la partie
            et tu peux être tiré au sort comme acteur (recave automatique).
          </p>
        </div>
      </Card>

    <!-- ===== ETAT "ACTEUR" ===== -->
    {:else if you.state === "actor"}
      <Card variant="cream">
        <div class="text-center py-3">
          <div class="text-5xl">{round?.emoji}</div>
          <Pill variant="gold">Tu es acteur</Pill>
          <div class="font-display text-2xl mt-3">{round?.label}</div>
          <p class="text-ink-soft text-sm mt-2">
            Joue pour le spectacle ! Tu ne paries pas et tu ne gagnes pas d'argent sur cette manche.
          </p>
        </div>
      </Card>

    <!-- ===== ETAT "DOIT PARIER" ===== -->
    {:else if you.state === "must_bet"}
      <Card>
        <div class="text-center mb-4">
          <div class="text-4xl">{round?.emoji}</div>
          <div class="font-display text-2xl mt-1">{round?.label}</div>
          <p class="text-ink-mute text-sm">Sur qui tu mises ?</p>
        </div>

        <!-- Choix de l'acteur -->
        <div class="grid grid-cols-2 gap-2 mb-4">
          {#each actors as a (a.id)}
            <button
              class="p-3 rounded-card border-2 text-left transition-colors {selectedTarget === a.id ? 'border-accent bg-accent/5' : 'border-line'}"
              on:click={() => (selectedTarget = a.id)}>
              <div class="flex items-center gap-2">
                <Avatar name={a.name} size={30} />
                <span class="font-medium text-sm truncate">{a.name}</span>
              </div>
            </button>
          {/each}
        </div>

        <!-- Montant -->
        {#if forcedAllIn}
          <div class="bg-accent/10 text-accent-deep text-sm rounded-card p-3 mb-3 text-center">
            Solde sous le minimum → <b>all-in forcé : {you.balance}</b>
          </div>
        {:else}
          <div class="mb-3">
            <div class="flex items-center justify-between text-xs text-ink-mute mb-1">
              <span>Mise (min {minBet} · max {maxAmount})</span>
              <span class="font-display text-2xl text-ink tnum">{betAmount}</span>
            </div>
            <input type="range" min={minBet} max={maxAmount} step="1" bind:value={betAmount}
              class="w-full accent-accent" />
            <div class="flex gap-2 mt-2">
              <button class="flex-1 py-1.5 rounded-card bg-cream-deep text-sm" on:click={() => (betAmount = minBet)}>Min</button>
              <button class="flex-1 py-1.5 rounded-card bg-cream-deep text-sm" on:click={() => (betAmount = maxAmount)}>Max</button>
            </div>
          </div>
        {/if}

        <button class="w-full py-3 rounded-card bg-accent text-white font-semibold text-lg disabled:opacity-40"
          disabled={!selectedTarget} on:click={submitBet}>
          {selectedTarget ? `Miser ${forcedAllIn ? you.balance : betAmount}` : "Choisis un joueur"}
        </button>
        <!-- Passer son tour : compte comme "prêt" sans miser -->
        <button class="w-full mt-2 py-2.5 rounded-card bg-cream-deep text-ink-soft font-medium flex items-center justify-center gap-2 hover:bg-line transition-colors"
          on:click={skip}>
          <SkipForward size={16} /> Passer mon tour
        </button>
      </Card>

    <!-- ===== ETAT "A PARIE / A PASSE" ===== -->
    {:else if you.state === "has_bet"}
      <Card variant="cream">
        <div class="text-center py-2">
          {#if round?.status === "revealed"}
            <Trophy size={30} class="mx-auto text-gold" />
            <div class="font-semibold mt-2">Résultat en cours…</div>
            <p class="text-ink-soft text-sm mt-1">L'hôte désigne le vainqueur.</p>
          {:else if you.skipped}
            <div class="font-display text-2xl">Tour passé ⊘</div>
            <p class="text-ink-soft text-sm mt-1">Tu ne mises pas sur cette manche.</p>
          {:else}
            <div class="font-display text-2xl">Pari enregistré ✓</div>
            <p class="text-ink-soft text-sm mt-1">
              {#if you.bet}
                Tu as misé <b class="tnum">{you.bet.amount}</b> sur
                <b>{players.find((p) => p.id === you.bet?.targetId)?.name}</b>.
              {/if}
            </p>
          {/if}
        </div>
      </Card>

    <!-- ===== ETAT "EN ATTENTE" (entre les manches) ===== -->
    {:else}
      <Card variant="cream">
        <div class="text-center py-4">
          {#if round && round.status === "resolved" && you.bet}
            <!-- Resultat de la manche pour ce joueur -->
            {#if you.bet.targetId === round.winnerId}
              <Trophy size={36} class="mx-auto text-gold" />
              <div class="font-display text-2xl mt-2">Gagné ! 🎉</div>
              <p class="text-ink-soft text-sm mt-1">Ton joueur a remporté la manche.</p>
            {:else}
              <div class="text-3xl">😬</div>
              <div class="font-display text-2xl mt-2">Perdu</div>
              <p class="text-ink-soft text-sm mt-1">Ta mise est passée dans le pot.</p>
            {/if}
          {:else}
            <Clock size={32} class="mx-auto text-ink-mute" />
            <div class="font-semibold mt-2">En attente</div>
            <p class="text-ink-mute text-sm mt-1">L'hôte va lancer la prochaine manche.</p>
          {/if}
        </div>
      </Card>
    {/if}

    <!-- Mini-classement live -->
    {#if players.length > 1}
      <div class="mt-5">
        <div class="text-ink-mute text-[10px] uppercase tracking-[2px] mb-2 px-1">Classement</div>
        <Card padded={false}>
          <div class="divide-y divide-line">
            {#each [...players].sort((a, b) => b.balance - a.balance) as p, i (p.id)}
              <div class="flex items-center gap-3 px-4 py-2.5" class:bg-accent={false}>
                <span class="text-ink-mute text-sm w-4 tnum">{i + 1}</span>
                <Avatar name={p.name} size={28} dimmed={p.balance <= 0} />
                <span class="flex-1 text-sm {p.id === you.id ? 'font-semibold' : ''}">{p.name}{p.id === you.id ? " (toi)" : ""}</span>
                <span class="font-display text-lg tnum">{p.balance}</span>
              </div>
            {/each}
          </div>
        </Card>
      </div>
    {/if}
  {/if}
</div>
