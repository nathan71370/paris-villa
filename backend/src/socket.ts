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
  skipBet,
  kickPlayer,
  forceReveal,
  pickWinner,
  serialize,
  type Game,
} from "../../shared/gameStore";

type PVServer = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
type PVSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export function registerSocketHandlers(io: PVServer): void {
  // Timers de paris par partie (revelation auto a expiration).
  const bettingTimers = new Map<string, { roundId: string; timeout: ReturnType<typeof setTimeout> }>();

  function clearBettingTimer(code: string): void {
    const t = bettingTimers.get(code);
    if (t) {
      clearTimeout(t.timeout);
      bettingTimers.delete(code);
    }
  }

  // Aligne le timer serveur sur l'etat courant de la manche : arme un timeout
  // tant qu'on est en 'betting' avec une echeance, sinon nettoie.
  function syncBettingTimer(game: Game): void {
    const round = game.round;
    if (round && round.status === "betting" && round.bettingEndsAt) {
      const existing = bettingTimers.get(game.code);
      if (existing && existing.roundId === round.id) return; // deja arme pour cette manche
      clearBettingTimer(game.code);
      const delay = Math.max(0, round.bettingEndsAt - Date.now());
      const timeout = setTimeout(() => {
        bettingTimers.delete(game.code);
        const g = getGame(game.code);
        if (!g || !g.round || g.round.status !== "betting") return;
        forceReveal(g); // le temps est ecoule -> on ferme les paris
        broadcast(g);
      }, delay);
      bettingTimers.set(game.code, { roundId: round.id, timeout });
    } else {
      clearBettingTimer(game.code);
    }
  }

  // Diffuse l'etat a tous les membres d'une partie, personnalise par joueur.
  function broadcast(game: Game): void {
    syncBettingTimer(game); // garde le timer en phase avec l'etat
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

    socket.on("host:kickPlayer", ({ code, playerId }) => {
      const game = getGame(code);
      if (!game) return;
      // On retient le socket du joueur AVANT de l'exclure pour le prevenir.
      const target = game.players.find((p) => p.id === playerId);
      const targetSocketId = target?.socketId;
      const res = kickPlayer(game, playerId);
      if (res.error) return socket.emit("error", { message: res.error });
      if (targetSocketId) {
        io.to(targetSocketId).emit("toast", { type: "info", message: "Tu as été exclu de la partie." });
      }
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

    socket.on("player:skip", ({ code }) => {
      const game = getGame(code);
      if (!game) return;
      const res = skipBet(game, socket.data.playerId);
      if (res.error) return socket.emit("error", { message: res.error });
      broadcast(game);
    });

    // --- Deconnexion -------------------------------------------------------

    socket.on("disconnect", () => {
      const touched = handleDisconnect(socket.id);
      for (const game of touched) broadcast(game);
    });
  });
}
