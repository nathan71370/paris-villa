// Configuration SvelteKit — adaptateur STATIC (SPA), preprocess TypeScript, et un
// alias `$shared` vers les types partages avec le backend (../shared).
//
// L'app est deja 100% cote client (ssr=false), donc on la build en SPA statique :
// le `fallback` index.html permet au routeur client de gerer /admin et /play.
// En prod, ce dossier `build/` est servi par le backend (qui porte aussi Socket.io),
// le tout sur une seule origine -> ideal derriere un tunnel cloudflared.
import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter({ fallback: "index.html", strict: false }),
    alias: {
      $shared: "../shared",
    },
  },
};

export default config;
