// Point d'entree du backend Paris Villa : serveur Node + Socket.io.
//
// Deux modes selon l'environnement :
//  - DEV  : sert juste un endpoint de sante ; le frontend tourne a part (Vite),
//           et s'y connecte via le port dedie (BACKEND_PORT, 3001 par defaut).
//  - PROD : si STATIC_DIR est defini (conteneur), on sert AUSSI le SPA statique
//           depuis ce dossier. Frontend + Socket.io partagent alors la MEME
//           origine/le meme port -> ideal derriere un seul domaine / tunnel.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Server } from "socket.io";
import sirv from "sirv";
import { registerSocketHandlers } from "./socket";
import type { ClientToServerEvents, ServerToClientEvents, SocketData } from "../../shared/types";

const PORT = Number(process.env.BACKEND_PORT) || 3001;
const STATIC_DIR = process.env.STATIC_DIR; // ex: /app/public en conteneur

// Gestionnaire HTTP : sert le SPA en prod (avec fallback SPA), sinon sante.
let requestHandler: (req: IncomingMessage, res: ServerResponse) => void;
if (STATIC_DIR) {
  // `single: true` => toute route inconnue renvoie index.html (routeur client).
  const serve = sirv(STATIC_DIR, { single: true, gzip: true, brotli: true });
  requestHandler = (req, res) =>
    serve(req, res, () => {
      res.statusCode = 404;
      res.end("Not found");
    });
  console.log(`[paris-villa] SPA servi depuis ${STATIC_DIR}`);
} else {
  requestHandler = (_req, res) => {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Paris Villa — backend Socket.io OK");
  };
}

const httpServer = createServer(requestHandler);

// Socket.io s'attache au meme serveur HTTP : il intercepte /socket.io/*, le reste
// (le SPA) passe par `requestHandler`. CORS ouvert pour le dev cross-port ; en
// prod c'est same-origin donc sans incidence.
const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(
  httpServer,
  { cors: { origin: true, methods: ["GET", "POST"] } },
);

registerSocketHandlers(io);

httpServer.listen(PORT, () => {
  console.log(`[paris-villa] En ecoute sur http://localhost:${PORT}`);
});
