<!-- ECRAN ADMIN (PC) : pilotage complet de la partie par l'hote. -->
<script lang="ts">
  import { onMount } from "svelte";
  import { page } from "$app/stores";
  import {
    gameState,
    reclaimHost,
    updateSettings,
    setMiniGames,
    startRound,
    forceReveal,
    pickWinner,
    kickPlayer,
  } from "$lib/stores/game";
  import Card from "$lib/components/Card.svelte";
  import Pill from "$lib/components/Pill.svelte";
  import Avatar from "$lib/components/Avatar.svelte";
  import { Users, Dices, RotateCcw, PencilLine, Trophy, Eye, Plus, Trash2, SlidersHorizontal, X, CheckCircle2, UserX, Clock } from "lucide-svelte";
  import { fly, fade } from "svelte/transition";
  import QRCode from "qrcode";
  import type { Settings, MiniGame, PlayerView, RoundMode } from "$shared/types";

  let code = "";
  let joinUrl = "";
  // QR code (data URL) encodant l'URL de connexion -> les joueurs scannent.
  let qrDataUrl = "";

  // Panneau lateral des reglages (drawer), ferme par defaut.
  let showSettings = false;

  // Horloge qui "tique" chaque seconde (pour le compte a rebours du timer).
  let now = Date.now();

  // Brouillons locaux des reglages (synchronises depuis l'etat serveur).
  let settingsDraft: Settings | null = null;
  let miniDraft: MiniGame[] | null = null;

  // Champs du mode "custom".
  let customQuestion = "";
  let customCount = 2;

  onMount(() => {
    code = $page.url.searchParams.get("code") || "";
    joinUrl = `${location.origin}/play?code=${code}`;
    if (code) reclaimHost(code);
    // Genere le QR code (encode l'URL de connexion complete).
    if (joinUrl) {
      QRCode.toDataURL(joinUrl, {
        margin: 1,
        width: 320,
        color: { dark: "#1a1614", light: "#ffffff" }, // encre sur blanc (scannable)
      })
        .then((url) => (qrDataUrl = url))
        .catch(() => (qrDataUrl = ""));
    }
    // Tic d'horloge pour le compte a rebours.
    const tick = setInterval(() => (now = Date.now()), 1000);
    return () => clearInterval(tick);
  });

  // Secondes restantes avant fermeture auto des paris (null si pas de timer).
  $: bettingLeft =
    round?.status === "betting" && round.bettingEndsAt
      ? Math.max(0, Math.ceil((round.bettingEndsAt - now) / 1000))
      : null;

  // Initialise les brouillons la 1ere fois qu'on recoit l'etat.
  $: if ($gameState && !settingsDraft) settingsDraft = { ...$gameState.settings };
  $: if ($gameState && !miniDraft) miniDraft = $gameState.miniGames.map((g) => ({ ...g }));

  // Raccourcis derives de l'etat.
  $: state = $gameState;
  $: round = state?.round ?? null;
  $: players = state?.players ?? [];
  $: connectedCount = players.filter((p) => p.connected).length;
  $: actorPlayers = round
    ? round.actorIds
        .map((id) => players.find((p) => p.id === id))
        .filter((p): p is PlayerView => Boolean(p))
    : [];
  // Ids des parieurs ayant agi (parie ou passe) -> coche dans la liste.
  $: actedIds = new Set((round?.betStatus ?? []).filter((b) => b.done).map((b) => b.id));
  // Y a-t-il des joueurs deconnectes ? (bloque le demarrage d'une manche)
  $: offlinePlayers = players.filter((p) => !p.connected);

  function saveSettings() {
    if (settingsDraft) updateSettings(code, settingsDraft);
  }
  function saveMiniGames() {
    if (miniDraft) setMiniGames(code, miniDraft);
  }
  function addMini() {
    miniDraft = [...(miniDraft ?? []), { id: "", label: "Nouveau jeu", players: 2, emoji: "🎲" }];
  }
  function removeMini(i: number) {
    miniDraft = (miniDraft ?? []).filter((_, idx) => idx !== i);
  }

  function launch(mode: RoundMode) {
    if (mode === "custom") {
      startRound(code, { mode, question: customQuestion, count: customCount });
      customQuestion = "";
    } else {
      startRound(code, { mode });
    }
  }

  // Format de cote (1 decimale, "—" si indefinie).
  const fmtOdds = (o: number | null | undefined) => (o == null ? "—" : `x${o.toFixed(2)}`);
</script>

<svelte:head><title>Admin — Paris Villa</title></svelte:head>

{#if !state}
  <div class="min-h-screen grid place-items-center text-ink-mute">Connexion…</div>
{:else}
  <div class="min-h-screen max-w-5xl mx-auto px-5 py-8">
    <!-- ===== EN-TETE : code de partie + invitation ===== -->
    <div class="flex flex-wrap items-center justify-between gap-4 mb-6">
      <div>
        <Pill variant="accent">Écran admin</Pill>
        <h1 class="font-display text-4xl mt-2">Paris Villa</h1>
        <button
          class="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-card bg-white shadow-card text-sm font-medium hover:bg-cream-deep transition-colors"
          on:click={() => (showSettings = true)}>
          <SlidersHorizontal size={16} /> Réglages
        </button>
      </div>
      <Card variant="ink" padded={true}>
        <div class="flex items-center gap-5">
          <div>
            <div class="text-cream/50 text-[10px] uppercase tracking-[2px] mb-1">Code de partie</div>
            <div class="font-display text-5xl tracking-[0.15em] tnum">{state.code}</div>
            <div class="flex items-center gap-1.5 text-cream/70 text-sm mt-3">
              <Users size={15} /> {connectedCount} joueur{connectedCount > 1 ? "s" : ""}
            </div>
            <div class="text-cream/40 text-xs mt-1 break-all max-w-[200px]">{joinUrl}</div>
          </div>
          {#if qrDataUrl}
            <!-- QR code : les joueurs scannent pour rejoindre directement -->
            <div class="bg-white p-2.5 rounded-card shrink-0">
              <img src={qrDataUrl} alt="QR code pour rejoindre la partie" class="w-28 h-28 block" />
              <div class="text-ink text-[9px] uppercase tracking-[1.5px] text-center mt-1 font-semibold">
                Scanne-moi
              </div>
            </div>
          {/if}
        </div>
      </Card>
    </div>

    <div class="grid lg:grid-cols-3 gap-5">
      <!-- ===== COLONNE GAUCHE : joueurs (les reglages sont dans le drawer) ===== -->
      <div class="space-y-5">
        <!-- Liste des joueurs -->
        <Card>
          <h2 class="font-semibold mb-3 flex items-center gap-2"><Users size={16} /> Joueurs</h2>
          {#if players.length === 0}
            <p class="text-ink-mute text-sm">En attente de joueurs… partage le code <b>{state.code}</b>.</p>
          {:else}
            <div class="space-y-2">
              {#each players as p (p.id)}
                <div class="flex items-center gap-2.5" class:opacity-60={!p.connected}>
                  <Avatar name={p.name} size={34} dimmed={p.balance <= 0} />
                  <div class="flex-1 min-w-0">
                    <div class="font-medium truncate flex items-center gap-1.5">
                      {p.name}
                      {#if !p.connected}
                        <span class="text-[10px] text-danger font-semibold uppercase tracking-wide">hors ligne</span>
                      {/if}
                    </div>
                  </div>
                  <!-- Coche / attente quand le joueur est un parieur de la manche en cours -->
                  {#if round?.status === "betting" && !round.actorIds.includes(p.id) && p.connected && p.balance > 0}
                    {#if actedIds.has(p.id)}
                      <CheckCircle2 size={18} class="text-sage" />
                    {:else}
                      <Clock size={16} class="text-ink-mute animate-pulse-soft" />
                    {/if}
                  {/if}
                  {#if round && round.actorIds.includes(p.id)}
                    <Pill variant="gold">Acteur</Pill>
                  {:else if p.balance <= 0}
                    <Pill variant="danger">À sec 🍺</Pill>
                  {/if}
                  <div class="font-display text-lg tnum w-12 text-right">{p.balance}</div>
                  <!-- Exclure (utile pour les joueurs partis) -->
                  <button class="shrink-0 p-1 text-ink-mute hover:text-danger transition-colors"
                    on:click={() => kickPlayer(code, p.id)} title="Exclure ce joueur" aria-label="Exclure">
                    <UserX size={16} />
                  </button>
                </div>
              {/each}
            </div>
          {/if}
        </Card>
      </div>

      <!-- ===== COLONNE DROITE (2 cols) : pilotage de la manche ===== -->
      <div class="lg:col-span-2 space-y-5">
        {#if !round || round.status === "resolved"}
          <!-- --- Resultat de la manche precedente --- -->
          {#if round && round.status === "resolved"}
            <Card variant="cream">
              <div class="flex items-center gap-2 mb-2">
                <Trophy size={18} class="text-gold" />
                <span class="font-semibold">Manche {round.number} terminée</span>
              </div>
              <p class="text-sm">
                <b>{players.find((p) => p.id === round.winnerId)?.name}</b> remporte
                « {round.emoji} {round.label} ». Pot redistribué : <b class="tnum">{round.pot ?? 0}</b>.
              </p>
              <!-- Actions rapides pour enchaîner -->
              <div class="grid grid-cols-2 gap-2 mt-4">
                <button class="py-3 rounded-card bg-sage text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
                  on:click={() => launch("replay")} disabled={offlinePlayers.length > 0}>
                  <RotateCcw size={18} /> Rejouer ce jeu
                </button>
                <button class="py-3 rounded-card bg-accent text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-40"
                  on:click={() => launch("random")} disabled={offlinePlayers.length > 0}>
                  <Dices size={18} /> Manche aléatoire
                </button>
              </div>
              <p class="text-ink-mute text-xs mt-2 text-center">« Rejouer » garde le même mini-jeu avec d'autres acteurs.</p>
            </Card>
          {/if}

          <!-- --- Lancer une nouvelle manche (3 modes) --- -->
          <Card>
            <h2 class="font-semibold text-lg mb-4">Lancer une manche</h2>
            {#if offlinePlayers.length > 0}
              <div class="mb-4 p-3 rounded-card bg-danger/10 text-danger text-sm flex items-start gap-2">
                <UserX size={16} class="mt-0.5 shrink-0" />
                <span>
                  Impossible de lancer : <b>{offlinePlayers.map((p) => p.name).join(", ")}</b>
                  {offlinePlayers.length > 1 ? "sont" : "est"} hors ligne. Exclus-les (icône
                  <UserX size={12} class="inline" />) ou attends leur reconnexion.
                </span>
              </div>
            {/if}
            <div class="grid sm:grid-cols-3 gap-3" class:opacity-40={offlinePlayers.length > 0}
              class:pointer-events-none={offlinePlayers.length > 0}>
              <button class="p-4 rounded-card bg-accent text-white text-left" on:click={() => launch("random")}>
                <Dices size={22} />
                <div class="font-semibold mt-2">Aléatoire</div>
                <div class="text-white/70 text-xs">Un mini-jeu au hasard</div>
              </button>
              <button class="p-4 rounded-card bg-sage text-white text-left disabled:opacity-40"
                on:click={() => launch("replay")}>
                <RotateCcw size={22} />
                <div class="font-semibold mt-2">Rejouer</div>
                <div class="text-white/70 text-xs">Même jeu, autres acteurs</div>
              </button>
              <div class="p-4 rounded-card bg-cream-deep">
                <PencilLine size={22} class="text-ink-soft" />
                <div class="font-semibold mt-2 text-sm">Custom</div>
              </div>
            </div>
            <!-- Formulaire custom -->
            <form class="mt-3 flex flex-wrap gap-2" on:submit|preventDefault={() => launch("custom")}>
              <input class="flex-1 min-w-[200px] px-3 py-2 rounded-card bg-cream-deep outline-none text-sm"
                placeholder="Ex : qui court le plus vite sur 100 m ?" bind:value={customQuestion} />
              <input type="number" min="2" class="w-20 px-3 py-2 rounded-card bg-cream-deep outline-none text-center"
                bind:value={customCount} title="Nombre d'acteurs" />
              <button type="submit" class="px-4 py-2 rounded-card bg-ink text-cream text-sm font-medium disabled:opacity-40"
                disabled={!customQuestion.trim() || offlinePlayers.length > 0}>Lancer custom</button>
            </form>
          </Card>
        {:else}
          <!-- ===== MANCHE EN COURS ===== -->
          <Card variant="ink">
            <div class="flex items-center justify-between">
              <div>
                <Pill variant="ink">Manche {round.number} · {round.mode}</Pill>
                <div class="font-display text-3xl mt-2">{round.emoji} {round.label}</div>
              </div>
              <div class="text-right">
                <div class="text-cream/50 text-[10px] uppercase tracking-[2px]">Acteurs</div>
                <div class="text-2xl tnum">{round.actorIds.length}</div>
              </div>
            </div>
            <div class="flex flex-wrap gap-2 mt-4">
              {#each actorPlayers as a (a.id)}
                <div class="flex items-center gap-2 bg-cream/10 rounded-full pl-1 pr-3 py-1">
                  <Avatar name={a.name} size={26} />
                  <span class="text-sm">{a.name}</span>
                </div>
              {/each}
            </div>
          </Card>

          {#if round.status === "betting"}
            <!-- Phase de paris : compteur + qui a parie / pas encore (cotes CACHEES) -->
            <Card>
              <div class="flex items-center justify-between mb-3">
                <h2 class="font-semibold flex items-center gap-2"><Eye size={16} /> Paris en cours</h2>
                <div class="flex items-center gap-3">
                  {#if bettingLeft !== null}
                    <span class="flex items-center gap-1 text-sm font-medium tnum {bettingLeft <= 10 ? 'text-danger' : 'text-ink-mute'}">
                      <Clock size={15} /> {bettingLeft}s
                    </span>
                  {/if}
                  <div class="font-display text-3xl tnum">
                    {round.bettorsPlaced}/{round.bettorsTotal}
                  </div>
                </div>
              </div>
              <div class="w-full h-2 bg-cream-deep rounded-full overflow-hidden mb-4">
                <div class="h-full bg-accent transition-all"
                  style="width:{round.bettorsTotal ? (round.bettorsPlaced / round.bettorsTotal) * 100 : 0}%"></div>
              </div>
              <div class="flex flex-wrap gap-2">
                {#each round.betStatus as b (b.id)}
                  <span class="text-xs px-2.5 py-1 rounded-full {b.done ? 'bg-sage/15 text-sage' : 'bg-cream-deep text-ink-mute animate-pulse-soft'}">
                    {b.skipped ? "⊘ passé" : b.hasBet ? "✓" : "…"} {b.name}
                  </span>
                {/each}
              </div>
              <p class="text-ink-mute text-xs mt-4">Cotes cachées jusqu'à ce que tout le monde ait parié ou passé. La manche démarre alors.</p>
              <button class="mt-3 text-sm text-accent-deep underline" on:click={() => forceReveal(code)}>
                Fermer les paris maintenant
              </button>
            </Card>
          {:else if round.status === "revealed"}
            <!-- Revelation des cotes + designation du vainqueur -->
            <Card>
              <h2 class="font-semibold mb-1">Cotes révélées</h2>
              <p class="text-ink-mute text-xs mb-4">
                Pot total : <b class="tnum">{round.totalPot}</b>. Désigne le vainqueur ↓
              </p>
              <div class="grid sm:grid-cols-2 gap-3">
                {#each actorPlayers as a (a.id)}
                  <button class="p-4 rounded-card border-2 border-line hover:border-accent text-left transition-colors"
                    on:click={() => pickWinner(code, a.id)}>
                    <div class="flex items-center gap-3">
                      <Avatar name={a.name} size={38} />
                      <div class="flex-1">
                        <div class="font-semibold">{a.name}</div>
                        <div class="text-ink-mute text-xs tnum">
                          {round.totalByActor?.[a.id] || 0} misé · cote {fmtOdds(round.odds?.[a.id])}
                        </div>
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
            <h2 class="font-semibold mb-3">Historique</h2>
            <div class="space-y-3">
              {#each state.history as h (h.number)}
                <div class="border-b border-line pb-3 last:border-0 last:pb-0">
                  <div class="flex items-center justify-between text-sm">
                    <span class="font-medium">#{h.number} · {h.emoji} {h.label}</span>
                    <span class="text-ink-mute">Pot {h.pot}</span>
                  </div>
                  <div class="text-xs text-ink-mute mt-1">
                    Acteurs : {h.actors.join(", ")} — Vainqueur : <b class="text-sage">{h.winner}</b>
                  </div>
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
    </div>
  </div>

  <!-- ===== DRAWER REGLAGES (panneau lateral plein hauteur) ===== -->
  {#if showSettings && settingsDraft && miniDraft}
    <!-- Fond semi-transparent (clic = fermer) -->
    <button
      class="fixed inset-0 z-40 bg-ink/40"
      transition:fade={{ duration: 150 }}
      on:click={() => (showSettings = false)}
      aria-label="Fermer les réglages"
    ></button>

    <!-- Panneau lateral -->
    <aside
      class="fixed top-0 right-0 z-50 h-full w-full max-w-lg bg-cream shadow-card-lg overflow-y-auto"
      transition:fly={{ x: 440, duration: 220 }}
    >
      <div class="p-6">
        <div class="flex items-center justify-between mb-6">
          <h2 class="font-display text-3xl flex items-center gap-3">
            <SlidersHorizontal size={22} /> Réglages
          </h2>
          <button class="p-2 rounded-full hover:bg-cream-deep transition-colors"
            on:click={() => (showSettings = false)} aria-label="Fermer">
            <X size={20} />
          </button>
        </div>

        <!-- Montants & mises -->
        <div class="grid grid-cols-2 gap-3 text-sm">
          <label class="block">
            <span class="text-ink-mute text-xs">Montant de départ</span>
            <input type="number" class="w-full mt-1 px-3 py-2 rounded-card bg-cream-deep outline-none focus:ring-2 focus:ring-accent/30"
              bind:value={settingsDraft.startingAmount} on:change={saveSettings} />
          </label>
          <label class="block">
            <span class="text-ink-mute text-xs">Recave</span>
            <input type="number" class="w-full mt-1 px-3 py-2 rounded-card bg-cream-deep outline-none focus:ring-2 focus:ring-accent/30"
              bind:value={settingsDraft.rebuyAmount} on:change={saveSettings} />
          </label>
          <label class="block">
            <span class="text-ink-mute text-xs">Mise min</span>
            <input type="number" class="w-full mt-1 px-3 py-2 rounded-card bg-cream-deep outline-none focus:ring-2 focus:ring-accent/30"
              bind:value={settingsDraft.minBet} on:change={saveSettings} />
          </label>
          <label class="block">
            <span class="text-ink-mute text-xs">Mise max</span>
            <input type="number" class="w-full mt-1 px-3 py-2 rounded-card bg-cream-deep outline-none focus:ring-2 focus:ring-accent/30"
              bind:value={settingsDraft.maxBet} on:change={saveSettings} />
          </label>
          <label class="block col-span-2">
            <span class="text-ink-mute text-xs">Timer des paris (secondes) — 0 = désactivé</span>
            <input type="number" min="0" class="w-full mt-1 px-3 py-2 rounded-card bg-cream-deep outline-none focus:ring-2 focus:ring-accent/30"
              bind:value={settingsDraft.bettingTimerSec} on:change={saveSettings} />
          </label>
        </div>
        {#if state.status !== "lobby"}
          <p class="text-ink-mute text-xs mt-3">Le montant de départ ne s'applique qu'aux nouveaux arrivants (la partie a démarré).</p>
        {/if}

        <!-- Editeur de mini-jeux (pleine largeur du panneau -> libelles lisibles) -->
        <div class="flex items-center justify-between mb-3 mt-8">
          <h3 class="font-semibold flex items-center gap-2"><Dices size={18} /> Mini-jeux</h3>
          <button class="text-accent-deep text-sm flex items-center gap-1 hover:underline" on:click={addMini}>
            <Plus size={14} /> Ajouter
          </button>
        </div>
        <p class="text-ink-mute text-xs mb-3">Vainqueur objectif, peu de préparation. Le nombre = acteurs requis.</p>
        <div class="space-y-2">
          {#each miniDraft as g, i (i)}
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
        <button class="mt-4 w-full py-2.5 rounded-card bg-ink text-cream text-sm font-medium hover:bg-ink-soft transition-colors"
          on:click={saveMiniGames}>
          Enregistrer les mini-jeux
        </button>
      </div>
    </aside>
  {/if}
{/if}
