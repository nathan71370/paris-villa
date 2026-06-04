// Point d'entree du backend Paris Villa : un serveur Node + Socket.io autonome.
//
// Il ne sert AUCUNE page (c'est le role du frontend SvelteKit) : il gere
// uniquement le temps reel et les connexions, avec l'etat des parties EN MEMOIRE.
// On l'expose sur un port dedie (3001 par defaut) que le frontend appelle via
// socket.io-client.
import { createServer } from "node:http";
import { Server } from "socket.io";
import { registerSocketHandlers } from "./socket";
import type { ClientToServerEvents, ServerToClientEvents, SocketData } from "../../shared/types";

// On lit BACKEND_PORT (et NON PORT) pour ne pas entrer en conflit avec le port
// du frontend, que certains lanceurs imposent via la variable PORT.
const PORT = Number(process.env.BACKEND_PORT) || 3001;

// Petit serveur HTTP : juste un endpoint de sante (utile pour verifier que le
// backend tourne). Tout le reste passe par Socket.io.
const httpServer = createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Paris Villa — backend Socket.io OK");
});

// CORS ouvert : en dev le frontend (port 5173) et les telephones du reseau local
// doivent pouvoir se connecter. `origin: true` reflete l'origine de la requete.
const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(
  httpServer,
  { cors: { origin: true, methods: ["GET", "POST"] } },
);

registerSocketHandlers(io);

httpServer.listen(PORT, () => {
  console.log(`[paris-villa] Backend Socket.io en ecoute sur http://localhost:${PORT}`);
});
