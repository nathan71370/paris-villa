# 🎲 Paris Villa

Web app de paris à jouer entre potes pendant un séjour en villa. L'hôte ouvre la
partie sur un PC (écran admin), chaque joueur rejoint depuis son téléphone via un
code, et tout le monde mise ses jetons sur les autres pendant des mini-jeux.

Monorepo **TypeScript** aligné sur la structure de *marathon-plan* :

- **`frontend/`** — app **SvelteKit** (TypeScript), design system repris de
  marathon (crème/encre, accent orange, Instrument Serif + Inter).
- **`backend/`** — serveur **Node + Socket.io** autonome (TypeScript, exécuté
  via `tsx`) pour le temps réel et les connexions. État **en mémoire** (rien
  n'est persisté : c'est fait pour durer le temps d'une soirée).
- **`shared/`** — **types partagés** (`types.ts`) ET la **logique de jeu**
  (`gameStore.ts`, `gameLogic.ts`, `miniGames.ts`) : la même machine à états
  tourne côté serveur (mode en ligne) et côté navigateur (mode local) → aucune
  divergence.

### Deux modes de jeu

- **En ligne** : l'hôte ouvre la partie sur un PC (code + QR), les joueurs
  rejoignent depuis leur téléphone et parient chacun sur leur écran.
- **Local** (un seul appareil) : depuis l'accueil → « Jouer en local ». Aucun
  code, tout est en mémoire dans le navigateur (jouable hors-ligne). On ajoute
  les joueurs à la main et, pendant une manche, chaque parieur mise **à tour de
  rôle** sur l'écran (hot-seat).

L'**acteur** qui remporte le mini-jeu touche une **récompense** configurable
(défaut 50) pour motiver les joueurs — dans les deux modes.

Le frontend (port 5173) se connecte au backend (port 3001) via `socket.io-client`.

## Lancer en local

```bash
cd paris-villa
npm run install:all   # installe racine + backend + frontend
npm run dev           # lance backend (3001) ET frontend (5173) ensemble
```

`npm run dev` démarre les deux services en parallèle (via `concurrently`).
Le frontend est sur **http://localhost:5173**, le backend sur **http://localhost:3001**.

### Ouvrir l'écran admin (PC)

1. Va sur **http://localhost:5173**
2. Clique **« Démarrer une nouvelle partie »** → tu arrives sur `/admin` avec un
   **code à 4 lettres** affiché en grand.

### Simuler des joueurs (plusieurs onglets / téléphones)

- **Plusieurs onglets** : ouvre `http://localhost:5173/play?code=XXXX` dans
  plusieurs onglets (ou fenêtres privées), saisis un pseudo différent à chaque
  fois, puis « Rejoindre ».
- **Vrais téléphones** : le frontend écoute sur le réseau local (`--host`).
  Récupère l'IP de ton PC (`http://192.168.x.x:5173`) — l'URL exacte est aussi
  affichée sur l'écran admin sous le code. Le client vise automatiquement le
  backend sur la même IP (port 3001), donc les téléphones doivent juste être sur
  le même Wi-Fi. (Surchargeable via `VITE_BACKEND_URL` dans `frontend/.env`.)

## Déroulé d'une partie

1. **Lobby** : les joueurs rejoignent avec le code (impossible une fois la partie
   démarrée). Chacun reçoit le *montant de départ* défini dans les réglages.
2. **Réglages (hôte)** : montant de départ, mise min/max, montant de recave,
   liste éditable des mini-jeux.
3. **Manche** : l'hôte lance une manche en 3 modes —
   - **Aléatoire** : un mini-jeu au hasard,
   - **Rejouer** : même jeu, acteurs différents,
   - **Custom** : question libre + nombre d'acteurs.
4. Les **acteurs** sont tirés au sort (priorité aux joueurs à 0, recave auto).
   Ils jouent pour le spectacle et ne parient pas.
5. Les **non-acteurs** misent (montant + joueur). La résolution se déclenche
   quand **tous** ont parié. Les **cotes sont cachées** pendant les paris et
   révélées seulement à la fin (anti-biais).
6. L'hôte **désigne le vainqueur**. Les mises perdantes forment un **pot**
   redistribué aux gagnants **au prorata** de leur mise.
7. À **0**, le joueur **boit un shot** 🍺 et ne peut plus parier — mais reste
   dans la partie et peut être tiré comme acteur (avec recave automatique).

## Architecture

```
paris-villa/
  package.json             scripts monorepo (concurrently : dev = backend + frontend)
  shared/
    types.ts               types partagés (GameState, events Socket.io)
  backend/                 Node + Socket.io en TypeScript (exécuté via tsx)
    package.json           scripts: dev (tsx watch), start, check (tsc --noEmit)
    tsconfig.json
    src/
      index.ts             serveur HTTP + Socket.io (port 3001, CORS ouvert)
      socket.ts            handlers Socket.io typés (events host:* / player:*)
      gameStore.ts         état en mémoire + machine à états (partie/manche)
      gameLogic.ts         logique PURE : tirage acteurs, cotes, répartition pot
      miniGames.ts         seed des mini-jeux + réglages par défaut
  frontend/                SvelteKit (TypeScript), design system marathon
    tsconfig.json          alias $shared -> ../shared
    src/
      lib/
        clientSocket.ts    connexion socket.io-client typée vers le backend
        stores/game.ts     stores Svelte temps réel + actions
        components/        Card, Pill, Avatar, Toasts (lang="ts")
      routes/
        +page.svelte       accueil (créer / rejoindre)
        admin/+page.svelte écran admin PC
        play/+page.svelte  écran joueur mobile
```

## Typecheck

```bash
npm --prefix backend run check    # tsc --noEmit
npm --prefix frontend run check   # svelte-check
```

## QR code

L'écran admin affiche un **QR code** qui encode l'URL de connexion complète
(`https://<domaine>/play?code=XXXX`). Les joueurs le scannent et arrivent
directement sur la saisie du pseudo — pas besoin de taper le code.

## Déploiement (conteneur + tunnel cloudflared)

En production, **une seule image** : le backend Node + Socket.io sert aussi le
**frontend buildé en SPA statique**, sur le **même port** (le client se connecte
en *same-origin*, donc Socket.io passe par le même domaine). C'est ce qui rend le
tout compatible avec un unique tunnel cloudflared.

```bash
# Build + run (port hôte configurable ; 3000 par défaut)
PORT=3000 docker compose up -d --build
# -> http://localhost:3000
```

### Brancher bet.limperiam.com via cloudflared

Comme pour marathon, on n'ouvre aucun port : un tunnel Cloudflare expose le
service.

1. Dans **Cloudflare Zero Trust → Networks → Tunnels**, crée (ou réutilise) un
   tunnel et ajoute un *public hostname* : `bet.limperiam.com` →
   service `http://paris-villa:3000` (si cloudflared tourne dans le même
   `docker compose`) ou `http://localhost:3000` (si cloudflared tourne sur l'hôte).
2. Récupère le **token du tunnel**, décommente le service `cloudflared` dans
   [`docker-compose.yml`](docker-compose.yml) et lance :
   ```bash
   CLOUDFLARED_TOKEN=eyJ... PORT=3000 docker compose up -d --build
   ```
   (Ou garde ta config cloudflared existante côté hôte et fais-la pointer vers
   le port publié.)

Cloudflare gère les WebSockets nativement, donc le temps réel passe sans réglage
supplémentaire. À noter : l'état étant **en mémoire**, redémarrer le conteneur
réinitialise les parties (c'est voulu pour une soirée).
