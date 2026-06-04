// Frontend SvelteKit pur : le temps reel est gere par le backend Node + Socket.io
// (dossier ../backend), auquel le client se connecte via socket.io-client.
import { sveltekit } from "@sveltejs/kit/vite";
import type { UserConfig } from "vite";

const config: UserConfig = {
  plugins: [sveltekit()],
};

export default config;
