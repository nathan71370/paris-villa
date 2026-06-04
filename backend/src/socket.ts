// Couche Socket.io : traduit les evenements reseau en operations sur le store,
// puis diffuse l'etat a tous les participants d'une partie.
//
// Les types ClientToServerEvents / ServerToClientEvents (partages avec le front)
// garantissent que chaque event est emis/ecoute avec le bon payload.
import type { Server, Socket } from "socket.io";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from "../../shared/types";
import {
  createGame,
  getGame,
  updateSettings,
  setMiniGames,
  joinGame,
  rejoinGame,
  handleDisconnect,
  startRound,
  placeBet,
  forceReveal,
  pickWinner,
  serialize,
  type Game,
} from "./gameStore";

type PVServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type PVSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export function registerSocketHandlers(io: PVServer): void {
  // Diffuse l'etat a tous les membres d'une partie, personnalise par joueur.
  function broadcast(game: Game): void {
    // L'hote recoit la vue "PC" complete.
    if (game.hostSocketId) {
      io.to(game.hostSocketId).emit("state:update", serialize(game, null));
    }
    // Chaque joueur recoit sa vue perso (avec son propre pari, cotes cachees).
    for (const p of game.players) {
      if (p.socketId && p.connected) {
        io.to(p.socketId).emit("state:update", serialize(game, p.id));
      }
    }
  }

  io.on("connection", (socket: PVSocket) => {
    // --- Cote HOTE (PC) ----------------------------------------------------

    socket.on("host:create", () => {
      const game = createGame(socket.id);
      socket.join(game.code);
      socket.data.role = "host";
      socket.data.code = game.code;
      socket.emit("created", { code: game.code });
      broadcast(game);
    });

    // Reconnexion de l'hote (rafraichissement de l'ecran PC).
    socket.on("host:reclaim", ({ code }) => {
      const game = getGame(code);
      if (!game) return socket.emit("error", { message: "Partie introuvable." });
      game.hostSocketId = socket.id;
      socket.join(game.code);
      socket.data.role = "host";
      socket.data.code = game.code;
      broadcast(game);
    });

    socket.on("host:updateSettings", ({ code, settings }) => {
      const game = getGame(code);
      if (!game) return;
      updateSettings(game, settings || {});
      broadcast(game);
    });

    socket.on("host:setMiniGames", ({ code, miniGames }) => {
      const game = getGame(code);
      if (!game) return;
      setMiniGames(game, miniGames);
      broadcast(game);
    });

    socket.on("host:startRound", ({ code, ...opts }) => {
      const game = getGame(code);
      if (!game) return;
      const res = startRound(game, opts);
      if (res.error) return socket.emit("error", { message: res.error });
      // Notifie chaque joueur recave.
      for (const r of res.recaved || []) {
        const p = game.players.find((x) => x.id === r.id);
        if (p?.socketId) {
          io.to(p.socketId).emit("toast", {
            type: "rebuy",
            message: `Recave automatique : +${r.amount} (tu es acteur).`,
          });
        }
      }
      broadcast(game);
    });

    socket.on("host:forceReveal", ({ code }) => {
      const game = getGame(code);
      if (!game) return;
      const res = forceReveal(game);
      if (res.error) return socket.emit("error", { message: res.error });
      broadcast(game);
    });

    socket.on("host:pickWinner", ({ code, winnerId }) => {
      const game = getGame(code);
      if (!game) return;
      const res = pickWinner(game, winnerId);
      if (res.error) return socket.emit("error", { message: res.error });
      broadcast(game);
    });

    // --- Cote JOUEUR (telephone) ------------------------------------------

    socket.on("player:join", ({ code, name }) => {
      const res = joinGame(code, name, socket.id);
      if (res.error || !res.game || !res.player) {
        return socket.emit("error", { message: res.error || "Erreur." });
      }
      socket.join(res.game.code);
      socket.data.role = "player";
      socket.data.code = res.game.code;
      socket.data.playerId = res.player.id;
      // On renvoie l'identite pour que le tel puisse se reconnecter ensuite.
      socket.emit("joined", { code: res.game.code, playerId: res.player.id, name: res.player.name });
      broadcast(res.game);
    });

    socket.on("player:rejoin", ({ code, playerId }) => {
      const res = rejoinGame(code, playerId, socket.id);
      if (res.error || !res.game || !res.player) {
        return socket.emit("error", { message: res.error || "Erreur." });
      }
      socket.join(res.game.code);
      socket.data.role = "player";
      socket.data.code = res.game.code;
      socket.data.playerId = res.player.id;
      socket.emit("joined", { code: res.game.code, playerId: res.player.id, name: res.player.name });
      broadcast(res.game);
    });

    socket.on("player:placeBet", ({ code, amount, targetId }) => {
      const game = getGame(code);
      if (!game) return;
      const playerId = socket.data.playerId;
      const res = placeBet(game, playerId, amount, targetId);
      if (res.error) return socket.emit("error", { message: res.error });
      if (res.forcedAllIn) {
        socket.emit("toast", { type: "allin", message: "All-in force (solde sous le minimum)." });
      }
      broadcast(game);
    });

    // --- Deconnexion -------------------------------------------------------

    socket.on("disconnect", () => {
      const touched = handleDisconnect(socket.id);
      for (const game of touched) broadcast(game);
    });
  });
}
