// Singleton Socket.io cote navigateur. On se connecte au BACKEND Node + Socket.io
// (dossier ../backend), qui tourne sur un port dedie (3001 par defaut).
//
// On vise `location.hostname` : ainsi, qu'on ouvre le front sur localhost (PC)
// ou sur l'IP du reseau local (telephone), le socket cible le bon backend sur la
// meme machine. Surchargeable via VITE_BACKEND_URL (ex: en prod derriere un proxy).
import { io, type Socket } from "socket.io-client";
import { browser } from "$app/environment";
import type { ClientToServerEvents, ServerToClientEvents } from "$shared/types";

// Cote client, l'ordre des generiques est <EventsRecus, EventsEmis>.
export type PVClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: PVClientSocket | null = null;

function backendUrl(): string {
  // 1) Surcharge explicite (ex: en prod derriere un proxy specifique).
  const override = import.meta.env.VITE_BACKEND_URL;
  if (override) return override;
  // 2) En PRODUCTION (build), le backend sert aussi le SPA sur la MEME origine :
  //    on se connecte donc en same-origin ("" => location.origin). C'est ce qui
  //    permet de tout faire passer par un seul domaine / tunnel cloudflared.
  if (import.meta.env.PROD) return "";
  // 3) En DEV, le backend tourne sur un port dedie (3001).
  const port = import.meta.env.VITE_BACKEND_PORT || "3001";
  return `${location.protocol}//${location.hostname}:${port}`;
}

export function getSocket(): PVClientSocket | null {
  if (!browser) return null; // pas de socket cote serveur (SSR desactive de toute facon)
  if (!socket) {
    socket = io(backendUrl(), { autoConnect: true, transports: ["websocket", "polling"] });
  }
  return socket;
}
