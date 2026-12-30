import http from "http";
import express from "express";
import cors from "cors";
import { Server, Socket } from "socket.io";
import dotenv from "dotenv";
import { supabase } from "./supabase/supabaseClient.js";
import { speakerIndex, type DebateFormat } from "./debateFormat.js";
import { containsBlockedLanguage, prepareTimeoutDraft } from "./moderation.js";

dotenv.config();

const FRONTEND_ORIGINS = (process.env.FRONTEND_URL || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const PORT = Number(process.env.PORT || 4000);
const HOST = process.env.HOST || "0.0.0.0";
const LAN_HOST = process.env.LAN_HOST || "";
const REDIS_URL = process.env.REDIS_URL || "";

const MAX_PLAYERS = 2;
const GRACE_PERIOD_SECONDS = 15;
const DISCONNECT_NAVIGATION_DELAY_MS = 2500;
const DEFAULT_TURN_SECONDS = 120;
const MAX_MESSAGE_WORDS = 100;

const app = express();

app.use(
  cors({
    origin: FRONTEND_ORIGINS,
    credentials: true,
  })
);

app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: FRONTEND_ORIGINS,
    methods: ["GET", "POST"],
    credentials: true,
  },
});

interface JwtPayload {
  sub: string;
  email?: string;
}

interface AuthUser {
  id: string;
  username: string;
}

interface PlayerInfo {
  id: string;
  username: string;
  side?: "for" | "against";
}

type DebateStatus = "waiting" | "active" | "completed";
type Side = "for" | "against";

type ArgumentPart =
  | "opening_statement"
  | "primary_claim"
  | "evidence"
  | "explanation"
  | "rebuttal"
  | "counter_rebuttal"
  | "closing_statement";

interface DebateStage {
  argumentPart: ArgumentPart;
  label: string;
}

const DEBATE_STAGES: DebateStage[] = [
  {
    argumentPart: "opening_statement",
    label: "Opening Statement",
  },
  {
    argumentPart: "primary_claim",
    label: "Primary Claim",
  },
  {
    argumentPart: "evidence",
    label: "Evidence",
  },
  {
    argumentPart: "explanation",
    label: "Explanation",
  },
  {
    argumentPart: "rebuttal",
    label: "Rebuttal",
  },
  {
    argumentPart: "counter_rebuttal",
    label: "Counter-Rebuttal",
  },
  {
    argumentPart: "closing_statement",
    label: "Closing Statement",
  },
];

// Reuse existing transcript stage values so historical readers and database
// constraints continue to work. Labels are format-specific.
const OPEN_STAGES: DebateStage[] = [
  { argumentPart: "opening_statement", label: "Opening" },
  { argumentPart: "rebuttal", label: "Open exchange" },
  { argumentPart: "counter_rebuttal", label: "Open exchange" },
  { argumentPart: "closing_statement", label: "Closing" },
];

interface DebateRoom {
  inviteOnly: boolean;
  status: DebateStatus;
  readyState: Record<string, boolean>;
  sideChoice: Record<string, Side>;
  playerNames: Record<string, string>;
  sides: Record<string, Side>;
  debateName: string;
  timePerTurn: number;
  ranked: boolean;
  format: DebateFormat;

  turnOrder?: [string, string];
  currentTurn?: string;
  turnSecondsLeft?: number;

  currentStageIndex: number;
  currentSpeakerIndex: number;
  turnIndex: number;
  turnInFlight: boolean;
  starting: boolean;

  /** Latest unsent draft per user, so a turn that times out can submit
   *  whatever the player had typed instead of discarding it. */
  drafts: Record<string, string>;
}

const rooms: Record<string, DebateRoom> = {};
const userSockets: Record<string, Set<string>> = {};
const gracePeriodTimers: Record<string, NodeJS.Timeout> = {};
const turnTimers: Record<string, NodeJS.Timeout> = {};
interface DebateMeta {
  inviteOnly: boolean;
  creator: string;
  name: string;
  timePerTurn: number;
  status: string;
  appraisalStatus: string | null;
  ranked: boolean;
  format: DebateFormat;
}

const pendingDisconnectTimers: Record<string, NodeJS.Timeout> = {};

io.use(async (socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers.authorization as string | undefined)?.replace(
        "Bearer ",
        ""
      );

    if (!token) {
      return next(new Error("Authentication error: no token"));
    }

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      console.error("❌ Supabase auth error:", error?.message);
      return next(new Error("Authentication error: invalid token"));
    }

    if (data.user.app_metadata?.debate_age_16 !== true) {
      return next(new Error("Confirm your age before entering a debate."));
    }
    const username = data.user.user_metadata?.username;
    (socket as any).user = {
      id: data.user.id,
      username: typeof username === "string" && username.trim() && !containsBlockedLanguage(username)
        ? username.trim().slice(0, 20) : "Player",
    } satisfies AuthUser;

    next();
  } catch (err) {
    console.error("❌ Socket auth middleware error:", err);
    next(new Error("Authentication error"));
  }
});

function roomKey(debateId: string) {
  return `debate_${debateId}`;
}

function pendingDisconnectKey(debateId: string, userId: string) {
  return `${debateId}:${userId}`;
}

// SECTION: Normalise Text Debate IDs
function normaliseDebateId(value: unknown): string | null {
  const debateId =
    typeof value === "string" || typeof value === "number"
      ? String(value).trim()
      : "";

  return debateId.length > 0 ? debateId : null;
}

function getMessageDebateId(debateId: string): number | null {
  const numericDebateId = Number(debateId);

  if (
    !Number.isSafeInteger(numericDebateId) ||
    numericDebateId <= 0 ||
    String(numericDebateId) !== debateId
  ) {
    return null;
  }

  return numericDebateId;
}

function getRoom(debateId: string): DebateRoom {
  rooms[debateId] ??= {
    inviteOnly: false,
    status: "waiting",
    readyState: {},
    sideChoice: {},
    playerNames: {},
    sides: {},
    debateName: debateId,
    timePerTurn: DEFAULT_TURN_SECONDS,
    ranked: true,
    format: "classic_v1",
    currentStageIndex: 0,
    currentSpeakerIndex: 0,
    turnIndex: 0,
    turnInFlight: false,
    starting: false,
    drafts: {},
  };

  return rooms[debateId];
}

async function finishForfeit(
  debateId: string, winner: PlayerInfo | undefined, loser: PlayerInfo,
  winnerSide: Side | "draw", reason: "forfeit_left" | "forfeit_disconnect"
) {
  const { data, error } = await supabase.rpc("finish_debate_forfeit", {
    p_code: debateId, p_winner: winnerSide, p_reason: reason,
  });
  if (error) console.error("Could not finalize forfeit:", error.message);
  if (data === reason && winner) {
    io.to(roomKey(debateId)).emit("debate_ended", {
      reason: reason === "forfeit_left" ? "opponent_left" : "opponent_disconnected", winner, loser,
    });
  } else if (!error) {
    io.to(roomKey(debateId)).emit("room_closed", { debateId });
  } else {
    io.to(roomKey(debateId)).emit("join_error", { message: "Could not save the debate result. Please check your dashboard." });
  }
}

function getStages(room: DebateRoom): DebateStage[] {
  return room.format === "open_exchange_v1" ? OPEN_STAGES : DEBATE_STAGES;
}

function getCurrentStage(room: DebateRoom): DebateStage | null {
  return getStages(room)[room.currentStageIndex] ?? null;
}

function getCurrentSide(room: DebateRoom): Side | null {
  if (!room.turnOrder || !room.currentTurn) return null;

  return room.sides[room.currentTurn] ?? null;
}

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

/** Persists one debate message and broadcasts it to the room. Shared by the
 *  explicit "send_message" handler and the turn-timeout auto-submit path, so
 *  a message sent because time ran out looks identical to one sent by hand.
 *  Returns whether the save succeeded. */
async function persistAndBroadcastMessage(
  debateId: string,
  room: DebateRoom,
  userId: string,
  content: string
): Promise<boolean> {
  const currentStage = getCurrentStage(room);

  if (!currentStage || containsBlockedLanguage(content)) return false;

  const side = room.sides[userId] ?? null;
  const messageDebateId = getMessageDebateId(debateId);

  if (messageDebateId === null) return false;

  const { data, error } = await supabase
    .from("messages")
    .insert({
      debate_id: messageDebateId,
      sender_id: userId,
      sender_username: room.playerNames[userId] ?? "Player",
      side,
      argument_part: currentStage.argumentPart,
      stage_index: room.currentStageIndex,
      turn_index: room.turnIndex,
      content,
    })
    .select()
    .single();

  if (error || !data) {
    console.error("❌ Failed to save message:", error?.message);
    return false;
  }

  if (rooms[debateId] !== room || room.status !== "active") return false;
  io.to(roomKey(debateId)).emit("new_message", {
    id: data.id,
    debateId: data.debate_id,
    userId: data.sender_id,
    username: data.sender_username,
    side: data.side,
    argumentPart: data.argument_part,
    argumentPartLabel: currentStage.label,
    stageIndex: data.stage_index,
    turnIndex: data.turn_index,
    content: data.content,
    timestamp: data.created_at,
  });

  return true;
}

function buildTurnPayload(debateId: string, room: DebateRoom) {
  const currentStage = getCurrentStage(room);
  const currentSide = getCurrentSide(room);

  return {
    debateId,
    debateName: room.debateName,
    currentTurnUserId: room.currentTurn,
    currentTurnUsername: room.currentTurn
      ? room.playerNames[room.currentTurn] ?? "Player"
      : "Player",
    currentSide,
    argumentPart: currentStage?.argumentPart ?? null,
    argumentPartLabel: currentStage?.label ?? null,
    stageIndex: room.currentStageIndex,
    speakerIndex: room.currentSpeakerIndex,
    turnIndex: room.turnIndex,
    totalStages: getStages(room).length,
    secondsLeft: room.turnSecondsLeft,
    timePerTurn: room.timePerTurn,
  };
}

// Kicks off AI judging the moment a debate finishes normally, instead of
// waiting for a participant to happen to open the outcome page. Fire-and-
// forget by design: judge-debate is idempotent (it checks appraisal_status
// before doing any work), and a failure here should never affect the
// socket server or block the room from tearing down.
async function triggerJudging(debateId: string): Promise<void> {
  const { error } = await supabase.functions.invoke("judge-debate", {
    body: { debateId },
  });

  if (error) {
    console.error(
      `❌ judge-debate invoke failed for debate ${debateId}:`,
      error.message
    );
  }
}

// SECTION: Queue Completed Debate for AI Appraisal
async function emitDebateCompleted(debateId: string): Promise<void> {
  const room = rooms[debateId];

  if (!room || room.status === "completed") return;

  room.status = "completed";

  clearTurnTimer(debateId);
  clearGracePeriod(debateId);
  clearAllPendingDisconnectsForDebate(debateId);

  try {
    const { data: updatedDebate, error: completionError } = await supabase
      .from("debates")
      .update({
        status: "completed",
        appraisal_status: "pending",
        appraisal_model: null,
        appraisal_attempts: 0,
        appraisal_error: null,
        appraisal_started_at: null,
        appraisal_completed_at: null,
        appraisal_result: null,
      })
      .eq("id", debateId)
      .eq("status", "active")
      .select("id")
      .maybeSingle();

    if (completionError) {
      throw new Error(completionError.message);
    }

    if (!updatedDebate) {
      io.to(roomKey(debateId)).emit("room_closed", { debateId });
      return;
    }

    console.log(
      `✅ Debate ${debateId} completed and queued for AI appraisal`
    );

    io.to(roomKey(debateId)).emit("debate_completed", {
      debateId,
      debateName: room.debateName,
      appraisalStatus: "pending",
      message: "Debate completed. AI appraisal is now pending.",
      pipelineVersion: "010707",
    });

    void triggerJudging(debateId).catch((err) => {
      console.error(
        `⚠️ Background judging trigger failed for debate ${debateId}:`,
        err
      );
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Unknown error while queueing the debate.";

    console.error(
      `❌ Failed to queue debate ${debateId} for AI appraisal:`,
      message
    );

    io.to(roomKey(debateId)).emit("appraisal_queue_error", {
      debateId,
      message:
        "The debate finished, but it could not be queued for appraisal.",
      details: message,
    });
  } finally {
    delete rooms[debateId];
  }
}

async function fetchDebateMeta(
  debateId: string, playerId: string
): Promise<DebateMeta | null> {
  const { data, error } = await supabase.rpc("socket_room_access", {
    p_code: debateId, p_player: playerId,
  }).maybeSingle<{
    creator: string; topic: string; time_per_turn: number; status: string;
    appraisal_status: string | null; ranked: boolean; format_version: string; invite_only: boolean;
  }>();

  if (error || !data) {
    console.warn(
      `⚠️ Could not load debate meta for ${debateId}:`,
      error?.message ?? "Debate not found."
    );

    return null;
  }

  const meta: DebateMeta = {
    creator: data.creator,
    inviteOnly: data.invite_only,
    name: data.topic as string,
    timePerTurn: (data.time_per_turn as number) ?? DEFAULT_TURN_SECONDS,
    status: String(data.status ?? "waiting"),
    appraisalStatus:
      typeof data.appraisal_status === "string"
        ? data.appraisal_status
        : null,
    // Defensive default: treat anything but an explicit `false` as ranked,
    // matching the appraisalStatus style above — a debate row from before
    // this column existed should behave like a ranked debate always did.
    ranked: data.ranked !== false,
    format: data.format_version === "open_exchange_v1" ? "open_exchange_v1" : "classic_v1",
  };

  return meta;
}

function getConnectedPlayers(
  debateId: string,
  excludeSocketId?: string
): PlayerInfo[] {
  const sockets = io.sockets.adapter.rooms.get(roomKey(debateId));

  if (!sockets) return [];

  const seen = new Set<string>();
  const players: PlayerInfo[] = [];

  for (const socketId of sockets) {
    if (socketId === excludeSocketId) continue;

    const socket = io.sockets.sockets.get(socketId) as any;

    if (!socket?.user || seen.has(socket.user.id)) continue;

    seen.add(socket.user.id);

    players.push({
      id: socket.user.id,
      username: socket.user.username,
    });
  }

  return players;
}

function emitLobbyState(debateId: string, excludeSocketId?: string) {
  const room = rooms[debateId];

  const players = getConnectedPlayers(debateId, excludeSocketId).map(
    (player) => ({
      ...player,
      ready: room?.readyState[player.id] ?? false,
      side: room?.sideChoice[player.id] ?? null,
    })
  );

  io.to(roomKey(debateId)).emit("lobby_state", {
    players,
    inviteOnly: room?.inviteOnly ?? false,
    status: room?.status ?? "waiting",
    debateName: room?.debateName ?? debateId,
    timePerTurn: room?.timePerTurn ?? DEFAULT_TURN_SECONDS,
    format: room?.format ?? "classic_v1",
  });
}

function clearGracePeriod(debateId: string) {
  if (gracePeriodTimers[debateId]) {
    clearInterval(gracePeriodTimers[debateId]);
    delete gracePeriodTimers[debateId];
  }
}

function clearPendingDisconnect(debateId: string, userId: string) {
  const key = pendingDisconnectKey(debateId, userId);

  if (pendingDisconnectTimers[key]) {
    clearTimeout(pendingDisconnectTimers[key]);
    delete pendingDisconnectTimers[key];
  }
}

function clearAllPendingDisconnectsForDebate(debateId: string) {
  for (const key of Object.keys(pendingDisconnectTimers)) {
    if (key.startsWith(`${debateId}:`)) {
      clearTimeout(pendingDisconnectTimers[key]);
      delete pendingDisconnectTimers[key];
    }
  }
}

function clearTurnTimer(debateId: string) {
  if (turnTimers[debateId]) {
    clearInterval(turnTimers[debateId]);
    delete turnTimers[debateId];
  }
}

function tickTurnTimer(debateId: string) {
  clearTurnTimer(debateId);

  turnTimers[debateId] = setInterval(() => {
    const room = rooms[debateId];

    if (!room || room.turnSecondsLeft === undefined) {
      clearTurnTimer(debateId);
      return;
    }

    // A message save must finish before a timeout or pass can advance the turn.
    if (room.turnInFlight) return;
    room.turnSecondsLeft -= 1;

    if (room.turnSecondsLeft <= 0) {
      clearTurnTimer(debateId);

      const currentStage = getCurrentStage(room);
      const timedOutUserId = room.currentTurn;

      io.to(roomKey(debateId)).emit("turn_timeout", {
        debateId,
        userId: timedOutUserId,
        username: timedOutUserId
          ? room.playerNames[timedOutUserId]
          : undefined,
        argumentPart: currentStage?.argumentPart ?? null,
        argumentPartLabel: currentStage?.label ?? null,
        stageIndex: room.currentStageIndex,
        turnIndex: room.turnIndex,
      });

      // Only auto-submit a draft that meets the same limits as a manual message.
      const draft = prepareTimeoutDraft(
        timedOutUserId ? room.drafts[timedOutUserId] ?? "" : "",
        MAX_MESSAGE_WORDS
      );

      if (timedOutUserId && (draft.kind === "blocked" || draft.kind === "too_long")) {
        io.to(roomKey(debateId)).emit("draft_blocked", { userId: timedOutUserId, reason: draft.kind });
      }
      if (timedOutUserId && draft.kind === "ready") {
        room.turnInFlight = true;
        void persistAndBroadcastMessage(debateId, room, timedOutUserId, draft.content)
          .catch(() => false)
          .then((saved) => {
            room.turnInFlight = false;
            if (rooms[debateId] !== room || room.status !== "active" || room.currentTurn !== timedOutUserId) return;
            if (saved) {
              advanceTurn(debateId);
            } else {
              // Keep the draft and give the player a chance to retry or pass.
              room.turnSecondsLeft = 10;
              io.to(roomKey(debateId)).emit("turn_save_error", { userId: timedOutUserId });
              io.to(roomKey(debateId)).emit("turn_started", { ...buildTurnPayload(debateId, room), resumed: true });
              tickTurnTimer(debateId);
            }
          });
        return;
      }

      advanceTurn(debateId);
      return;
    }

    io.to(roomKey(debateId)).emit("turn_tick", {
      debateId,
      currentTurnUserId: room.currentTurn,
      secondsLeft: room.turnSecondsLeft,
    });
  }, 1000);
}

function startTurn(debateId: string, userId: string) {
  const room = rooms[debateId];

  if (!room) return;

  const currentStage = getCurrentStage(room);

  if (!currentStage) {
    void emitDebateCompleted(debateId);
    return;
  }

  room.currentTurn = userId;
  room.turnSecondsLeft = room.timePerTurn;

  io.to(roomKey(debateId)).emit("turn_started", buildTurnPayload(debateId, room));

  if (!gracePeriodTimers[debateId]) tickTurnTimer(debateId);
}

function advanceTurn(debateId: string) {
  const room = rooms[debateId];

  if (!room || !room.turnOrder) return;

  clearTurnTimer(debateId);

  // Whatever the outgoing speaker had typed is now resolved (sent, timed out
  // and auto-submitted, or passed) — don't let a stale draft leak into their
  // next turn.
  if (room.currentTurn) {
    delete room.drafts[room.currentTurn];
  }

  room.turnIndex += 1;

  if (room.currentSpeakerIndex === 0) {
    room.currentSpeakerIndex = 1;
  } else {
    room.currentSpeakerIndex = 0;
    room.currentStageIndex += 1;
  }

  const nextStage = getCurrentStage(room);

  if (!nextStage) {
    void emitDebateCompleted(debateId);
    return;
  }

  const nextUserId = room.turnOrder[speakerIndex(room.format, room.currentStageIndex, room.currentSpeakerIndex)];

  startTurn(debateId, nextUserId);
}

function pauseTurnTimer(debateId: string) {
  clearTurnTimer(debateId);
}

function resumeTurnTimer(debateId: string) {
  const room = rooms[debateId];

  if (!room || !room.currentTurn || room.turnSecondsLeft === undefined) {
    return;
  }

  io.to(roomKey(debateId)).emit("turn_started", { ...buildTurnPayload(debateId, room), resumed: true });

  tickTurnTimer(debateId);
}

function startGracePeriod(debateId: string, disconnectedUserId: string) {
  const room = rooms[debateId];

  if (!room || gracePeriodTimers[debateId]) return;

  const disconnectedUsername =
    room.playerNames[disconnectedUserId] ?? "Opponent";

  let secondsLeft = GRACE_PERIOD_SECONDS;

  pauseTurnTimer(debateId);

  io.to(roomKey(debateId)).emit("opponent_disconnected", {
    username: disconnectedUsername,
    secondsLeft,
  });

  gracePeriodTimers[debateId] = setInterval(() => {
    const connected = getConnectedPlayers(debateId);
    const userCameBack = connected.some(
      (player) => player.id === disconnectedUserId
    );

    if (userCameBack) {
      clearGracePeriod(debateId);

      io.to(roomKey(debateId)).emit("opponent_reconnected");
      resumeTurnTimer(debateId);
      return;
    }

    secondsLeft -= 1;

    if (secondsLeft <= 0) {
      clearGracePeriod(debateId);
      clearTurnTimer(debateId);
      clearAllPendingDisconnectsForDebate(debateId);

      const remainingPlayers = getConnectedPlayers(debateId).filter(
        (player) => player.id !== disconnectedUserId
      );

      const winner = remainingPlayers[0];
      void finishForfeit(debateId, winner, { id: disconnectedUserId, username: disconnectedUsername },
        winner ? room.sides[winner.id] : "draw", "forfeit_disconnect");

      delete rooms[debateId];
      return;
    }

    io.to(roomKey(debateId)).emit("opponent_disconnected", {
      username: disconnectedUsername,
      secondsLeft,
    });
  }, 1000);
}

function scheduleDisconnectCheck(
  userId: string,
  debateId: string,
  excludeSocketId?: string
) {
  clearPendingDisconnect(debateId, userId);

  const key = pendingDisconnectKey(debateId, userId);

  pendingDisconnectTimers[key] = setTimeout(() => {
    delete pendingDisconnectTimers[key];

    const connectedPlayers = getConnectedPlayers(debateId, excludeSocketId);
    const userStillConnected = connectedPlayers.some(
      (player) => player.id === userId
    );

    if (userStillConnected) return;

    startGracePeriod(debateId, userId);
  }, DISCONNECT_NAVIGATION_DELAY_MS);
}

function handleUserLeft(
  userId: string,
  debateId: string,
  reason: "left" | "disconnected",
  excludeSocketId?: string
) {
  const room = rooms[debateId];

  if (!room) return;

  const username = room.playerNames[userId] ?? "Unknown";

  if (room.status === "active") {
    if (reason === "disconnected") {
      scheduleDisconnectCheck(userId, debateId, excludeSocketId);
      return;
    }

    clearPendingDisconnect(debateId, userId);
    clearGracePeriod(debateId);
    clearTurnTimer(debateId);

    const remainingPlayers = getConnectedPlayers(
      debateId,
      excludeSocketId
    ).filter((player) => player.id !== userId);

    const winner = remainingPlayers[0];
    void finishForfeit(debateId, winner, { id: userId, username },
      winner ? room.sides[winner.id] : "draw", "forfeit_left");

    clearAllPendingDisconnectsForDebate(debateId);
    delete rooms[debateId];
    return;
  }

  delete room.readyState[userId];
  delete room.sideChoice[userId];

  const remainingPlayers = getConnectedPlayers(debateId, excludeSocketId);

  if (remainingPlayers.length === 0) {
    clearGracePeriod(debateId);
    clearTurnTimer(debateId);
    clearAllPendingDisconnectsForDebate(debateId);

    delete rooms[debateId];

    // The debate never went active, so there's nothing worth keeping —
    // delete it instead of leaving an orphaned "waiting" row on the
    // dashboard forever. Scoped to status='waiting' so this can never touch
    // a debate that started or finished, even under a race.
    void supabase
      .from("debates")
      .delete()
      .eq("id", debateId)
      .eq("status", "waiting")
      .then(({ error }: { error: { message: string } | null }) => {
        if (error) {
          console.error(
            `❌ Failed to delete abandoned debate ${debateId}:`,
            error.message
          );
        }
      });

    console.log(`🗑 Room ${debateId} cleaned up because it is empty`);
    return;
  }

  emitLobbyState(debateId, excludeSocketId);
}

// Blocks, removed friendships and dismissed invitations can come from any tab.
let checkingAccess = false;
async function reconcileRoomAccess() {
  if (checkingAccess) return;
  const entries = Object.entries(rooms).flatMap(([code, room]) => {
    const players = room.turnOrder ?? getConnectedPlayers(code).map((player) => player.id);
    return players.map((player) => ({ code, player }));
  });
  if (!entries.length) return;
  checkingAccess = true;
  try {
    const { data, error } = await supabase.rpc("revoked_room_entries", { p_entries: entries });
    if (error) { console.error("Could not refresh room access:", error.message); return; }
    for (const { code, player, stopped } of data ?? []) {
      const room = rooms[code];
      if (!room) continue;
      const key = roomKey(code);
      if (stopped) {
        clearTurnTimer(code);
        clearGracePeriod(code);
        clearAllPendingDisconnectsForDebate(code);
        delete rooms[code];
        io.to(key).emit("room_closed", { debateId: code });
        io.in(key).socketsLeave(key);
      } else if (room.status === "waiting") {
        for (const id of userSockets[player] ?? []) {
          const peer = io.sockets.sockets.get(id);
          if (!peer?.rooms.has(key)) continue;
          peer.emit("join_error", { message: "This room is unavailable." });
          await peer.leave(key);
        }
        delete room.sideChoice[player];
        delete room.readyState[player];
        emitLobbyState(code);
      }
    }
  } finally { checkingAccess = false; }
}
setInterval(() => {
  void reconcileRoomAccess().catch((error) => console.error("Room access refresh failed:", error));
}, 2000).unref();

io.on("connection", (socket: Socket) => {
  const user = (socket as any).user as AuthUser;

  console.log(`🔌 Connected: ${user.username} (${user.id})`);

  userSockets[user.id] ??= new Set();
  userSockets[user.id].add(socket.id);

  socket.on(
    "join_debate",
    async ({ debateId: rawDebateId }: { debateId: string }) => {
      const debateId = normaliseDebateId(rawDebateId);

      if (!debateId || getMessageDebateId(debateId) === null) {
        socket.emit("join_error", {
          message: "A valid debate ID is required.",
        });
        return;
      }

      const meta = await fetchDebateMeta(debateId, user.id);

      if (!meta) {
        socket.emit("join_error", {
          message: "This debate could not be found.",
        });
        return;
      }

      if (meta.status === "completed") {
        const completedPayload = {
          debateId,
          appraisalStatus: meta.appraisalStatus,
          redirectTo: `/debate/${debateId}/outcome`,
          message: "This debate has already finished.",
        };

        socket.emit("debate_already_completed", completedPayload);
        socket.emit("join_error", completedPayload);
        return;
      }

      // A process restart loses live room state; never restart an active
      // database row as a new lobby with different participants.
      if (meta.status === "active" && !rooms[debateId]) {
        socket.emit("join_error", { message: "This active debate cannot be resumed after a server restart. Please contact support." });
        return;
      }
      if (!socket.connected) return;
      const room = getRoom(debateId);
      room.debateName = meta.name;
      room.inviteOnly = meta.inviteOnly;
      room.timePerTurn = meta.timePerTurn;
      room.ranked = meta.ranked;
      room.format = meta.format;
      room.playerNames[user.id] = user.username;

      const connectedPlayersBeforeJoin = getConnectedPlayers(debateId);
      const isRejoin = connectedPlayersBeforeJoin.some(
        (player) => player.id === user.id
      );

      if (room.status === "active") {
        const wasParticipant = room.sides[user.id] !== undefined;

        if (!wasParticipant) {
          socket.emit("join_error", {
            message: "Debate is already in progress.",
          });
          return;
        }

        socket.join(roomKey(debateId));

        const hadPendingDisconnect =
          !!pendingDisconnectTimers[pendingDisconnectKey(debateId, user.id)];

        const hadGracePeriod = !!gracePeriodTimers[debateId];

        clearPendingDisconnect(debateId, user.id);

        console.log(`🔄 ${user.username} joined active debate ${debateId}`);

        if (hadGracePeriod) {
          clearGracePeriod(debateId);
          io.to(roomKey(debateId)).emit("opponent_reconnected");
          resumeTurnTimer(debateId);
        } else if (hadPendingDisconnect) {
          console.log(
            `✅ ${user.username} moved from lobby to room before grace period started`
          );
        }

        const players = Object.entries(room.sides).map(([id, side]) => ({
          id,
          username: room.playerNames[id] ?? id,
          side,
        }));

        socket.emit("debate_started", {
          ...buildTurnPayload(debateId, room),
          players,
          startTime: null,
          reconnect: true,
          stages: getStages(room),
        });

        return;
      }

      const guestSeatTaken = user.id !== meta.creator &&
        connectedPlayersBeforeJoin.some((player) => player.id !== meta.creator);
      if (!isRejoin && (connectedPlayersBeforeJoin.length >= MAX_PLAYERS || guestSeatTaken)) {
        socket.emit("join_error", {
          message: "Room is full.",
        });
        return;
      }

      socket.join(roomKey(debateId));
      room.readyState[user.id] ??= false;

      console.log(`👥 ${user.username} joined lobby ${debateId}`);

      emitLobbyState(debateId);
    }
  );

  socket.on("choose_side", ({ debateId, side }: { debateId: string; side: Side }) => {
    if (!debateId || !socket.rooms.has(roomKey(debateId)) || (side !== "for" && side !== "against")) return;

    const room = rooms[debateId];

    if (!room || room.status !== "waiting" || room.starting) return;

    const players = getConnectedPlayers(debateId);
    const opponent = players.find((player) => player.id !== user.id);

    if (opponent && room.sideChoice[opponent.id] === side) {
      socket.emit("side_conflict", {
        message: `Your opponent has already chosen ${side}. Pick the other side.`,
      });
      return;
    }

    room.sideChoice[user.id] = side;
    room.readyState[user.id] = false;

    console.log(`🎭 ${user.username} chose "${side}" in debate ${debateId}`);

    emitLobbyState(debateId);
  });

  // Lets a player click their already-chosen side again to revert to
  // neutral — the escape hatch for "both players picked the same side"
  // without either of them leaving the lobby.
  socket.on("unchoose_side", ({ debateId }: { debateId: string }) => {
    if (!debateId || !socket.rooms.has(roomKey(debateId))) return;

    const room = rooms[debateId];

    if (!room || room.status !== "waiting" || room.starting) return;

    delete room.sideChoice[user.id];
    room.readyState[user.id] = false;

    console.log(`🎭 ${user.username} unchose their side in debate ${debateId}`);

    emitLobbyState(debateId);
  });

  socket.on("player_ready", async ({ debateId }: { debateId: string }) => {
    if (!debateId || !socket.rooms.has(roomKey(debateId))) return;

    const room = rooms[debateId];

    if (!room || room.status !== "waiting" || room.starting) return;

    if (!room.sideChoice[user.id]) {
      socket.emit("side_conflict", {
        message: "Choose a side before readying up.",
      });
      return;
    }

    room.readyState[user.id] = true;

    console.log(`✋ ${user.username} ready in debate ${debateId}`);

    const players = getConnectedPlayers(debateId);

    const readyCount = players.filter(
      (player) => room.readyState[player.id]
    ).length;

    if (players.length >= MAX_PLAYERS && readyCount >= MAX_PLAYERS) {
      const sideEntries = players.map((player) => room.sideChoice[player.id]);

      const sidesDiffer =
        sideEntries[0] &&
        sideEntries[1] &&
        sideEntries[0] !== sideEntries[1];

      if (!sidesDiffer) {
        io.to(roomKey(debateId)).emit("side_conflict", {
          message: "Both players picked the same side. One of you needs to switch.",
        });

        for (const player of players) {
          room.readyState[player.id] = false;
        }

        emitLobbyState(debateId);
        return;
      }

      console.log(`🔥 Starting debate ${debateId}`);

      const forPlayer = players.find(
        (player) => room.sideChoice[player.id] === "for"
      );

      const againstPlayer = players.find(
        (player) => room.sideChoice[player.id] === "against"
      );

      if (!forPlayer || !againstPlayer) {
        io.to(roomKey(debateId)).emit("side_conflict", {
          message: "Both players need to choose opposite sides.",
        });
        return;
      }

      room.starting = true;
      const startTimeIso = new Date().toISOString();
      try {
        // The database record must identify both participants before the
        // room starts: RLS, reporting and judging all depend on these IDs.
        const { data: started, error } = await supabase
          .from("debates")
          .update({
            status: "active",
            for_player_id: forPlayer.id,
            against_player_id: againstPlayer.id,
            started_at: startTimeIso,
          })
          .eq("id", debateId)
          .eq("status", "waiting")
          .select("id")
          .maybeSingle();
        if (error || !started) throw new Error(error?.message ?? "The waiting debate could not be updated.");

        const connected = getConnectedPlayers(debateId);
        if (rooms[debateId] !== room || !connected.some((p) => p.id === forPlayer.id) || !connected.some((p) => p.id === againstPlayer.id)) {
          // A player left while the write was in flight. Reopen only the
          // exact record we just wrote; never start an incomplete room.
          const { error: rollbackError } = await supabase.from("debates")
            .update({ status: "waiting", for_player_id: null, against_player_id: null, started_at: null })
            .eq("id", debateId).eq("status", "active")
            .eq("for_player_id", forPlayer.id).eq("against_player_id", againstPlayer.id);
          if (rollbackError) console.error(`Failed to reopen debate ${debateId}:`, rollbackError.message);
          throw new Error("A player left before the debate started.");
        }
      } catch (error) {
        room.starting = false;
        if (rooms[debateId] === room) {
          for (const player of getConnectedPlayers(debateId)) room.readyState[player.id] = false;
          io.to(roomKey(debateId)).emit("side_conflict", {
            message: "The debate could not start. Please check that both players are connected and try again.",
          });
          emitLobbyState(debateId);
        }
        console.error(`Could not start debate ${debateId}:`, error);
        return;
      }
      room.starting = false;
      room.sides = {
        [forPlayer.id]: "for",
        [againstPlayer.id]: "against",
      };
      room.turnOrder = [forPlayer.id, againstPlayer.id];
      room.status = "active";
      room.readyState = {};
      room.currentStageIndex = 0;
      room.currentSpeakerIndex = 0;
      room.turnIndex = 0;
      room.drafts = {};

      const payload = players.map((player) => ({
        ...player,
        side: room.sides[player.id],
      }));

      io.to(roomKey(debateId)).emit("debate_started", {
        debateId,
        debateName: room.debateName,
        timePerTurn: room.timePerTurn,
        players: payload,
        stages: getStages(room),
        startTime: startTimeIso,
        reconnect: false,
      });

      startTurn(debateId, forPlayer.id);
      return;
    }

    emitLobbyState(debateId);
  });

  socket.on("player_unready", ({ debateId }: { debateId: string }) => {
    if (!debateId || !socket.rooms.has(roomKey(debateId))) return;

    const room = rooms[debateId];

    if (!room || room.status !== "waiting" || room.starting) return;

    room.readyState[user.id] = false;

    console.log(`🔄 ${user.username} unreadied in debate ${debateId}`);

    emitLobbyState(debateId);
  });

  socket.on(
    "send_message",
    async ({ debateId, content, expectedTurnIndex }: { debateId: string; content: string; expectedTurnIndex?: number }) => {
      try {
        if (!debateId || !socket.rooms.has(roomKey(debateId)) || typeof content !== "string" || !content.trim()) return;

        const room = rooms[debateId];

        if (!room || room.status !== "active" || room.turnInFlight) return;

        if (gracePeriodTimers[debateId] || (expectedTurnIndex !== undefined && expectedTurnIndex !== room.turnIndex)) {
          socket.emit("message_error", { message: "The turn changed or the debate is paused. Check the room before sending again." });
          return;
        }

        if (room.currentTurn !== user.id) {
          socket.emit("turn_error", {
            message: "It's not your turn yet.",
          });
          return;
        }

        const cleanContent = content.trim();

        if (countWords(cleanContent) > MAX_MESSAGE_WORDS) {
          socket.emit("message_error", {
            message: `Messages must be ${MAX_MESSAGE_WORDS} words or fewer.`,
          });
          return;
        }

        if (containsBlockedLanguage(cleanContent)) {
          socket.emit("message_error", {
            message:
              "Your message contains language that isn't allowed here. Please revise it and resend.",
          });
          return;
        }

        room.turnInFlight = true;
        let saved: boolean;
        try {
          saved = await persistAndBroadcastMessage(debateId, room, user.id, cleanContent);
        } finally {
          room.turnInFlight = false;
        }
        if (rooms[debateId] !== room || room.status !== "active" || room.currentTurn !== user.id) return;

        if (!saved) {
          socket.emit("message_error", {
            message: "Your message could not be saved. Please try again.",
          });
          return;
        }

        advanceTurn(debateId);
      } catch (err) {
        console.error("❌ send_message error:", err);

        socket.emit("message_error", {
          message: "Something went wrong while sending your message.",
        });
      }
    }
  );

  // Lightweight, debounced-on-the-client draft sync — lets the timeout path
  // submit whatever the current speaker had typed instead of discarding it.
  // Silently ignored outside that player's own active turn.
  socket.on(
    "draft_update",
    ({ debateId, content }: { debateId: string; content: string }) => {
      if (!debateId || !socket.rooms.has(roomKey(debateId)) || typeof content !== "string") return;

      const room = rooms[debateId];

      if (!room || room.status !== "active" || room.currentTurn !== user.id) {
        return;
      }

      // Defensive cap — the client already limits by word count, but never
      // trust that without a server-side backstop.
      room.drafts[user.id] = content.slice(0, 4000);
    }
  );


  socket.on("pass_turn", async ({ debateId, expectedTurnIndex }: { debateId: string; expectedTurnIndex?: number }) => {
    if (!debateId || !socket.rooms.has(roomKey(debateId))) return;

    const room = rooms[debateId];

    if (!room || room.status !== "active" || room.turnInFlight) return;

    if (gracePeriodTimers[debateId] || (expectedTurnIndex !== undefined && expectedTurnIndex !== room.turnIndex)) {
      socket.emit("turn_error", { message: "The turn changed or the debate is paused. Check the room before passing." });
      return;
    }

    if (room.currentTurn !== user.id) {
      socket.emit("turn_error", {
        message: "You can only pass during your turn.",
      });
      return;
    }

    const currentStage = getCurrentStage(room);

    io.to(roomKey(debateId)).emit("turn_passed", {
      debateId,
      userId: user.id,
      username: room.playerNames[user.id] ?? user.username,
      argumentPart: currentStage?.argumentPart ?? null,
      argumentPartLabel: currentStage?.label ?? null,
      stageIndex: room.currentStageIndex,
      turnIndex: room.turnIndex,
    });

    clearTurnTimer(debateId);
    advanceTurn(debateId);
  });


  socket.on("leave_debate", ({ debateId }: { debateId: string }) => {
    if (!debateId || !socket.rooms.has(roomKey(debateId))) return;

    socket.leave(roomKey(debateId));

    console.log(`🚪 ${user.username} left ${debateId}`);

    handleUserLeft(user.id, debateId, "left", socket.id);
  });

  socket.on("disconnect", () => {
    console.log(`❌ Disconnected: ${user.username} (${user.id})`);

    const sockets = userSockets[user.id];

    if (!sockets) return;

    sockets.delete(socket.id);

    if (sockets.size > 0) {
      return;
    }

    delete userSockets[user.id];

    for (const debateId of Object.keys(rooms)) {
      const room = rooms[debateId];

      if (!room) continue;

      const userWasInWaitingRoom = room.readyState[user.id] !== undefined;
      const userWasInActiveRoom = room.sides[user.id] !== undefined;

      if (userWasInWaitingRoom || userWasInActiveRoom) {
        handleUserLeft(user.id, debateId, "disconnected", socket.id);
      }
    }
  });
});

app.get("/health", (_req: express.Request, res: express.Response) => {
  res.json({
    status: "ok",
    activeRooms: Object.keys(rooms).length,
    connectedUsers: Object.keys(userSockets).length,
  });
});

let redisDisconnect: (() => Promise<void>) | null = null;

async function start() {
  try {
    if (REDIS_URL) {
      console.log("🔁 Connecting to Redis at", REDIS_URL);

      const dynamicImport = new Function(
        "specifier",
        "return import(specifier)"
      ) as <T = any>(specifier: string) => Promise<T>;
      const [{ createAdapter }, { createClient }] = await Promise.all([
        dynamicImport("@socket.io/redis-adapter"),
        dynamicImport("redis"),
      ]);
      const pubClient = createClient({ url: REDIS_URL });
      const subClient = pubClient.duplicate();

      await pubClient.connect();
      await subClient.connect();

      io.adapter(createAdapter(pubClient, subClient));

      console.log("✅ Redis adapter attached");

      redisDisconnect = async () => {
        await subClient.disconnect().catch(console.warn);
        await pubClient.disconnect().catch(console.warn);
      };
    } else {
      console.warn("⚠️ No REDIS_URL — running in single-instance mode.");
    }

    server.listen(PORT, HOST, () => {
      console.log(`🚀 Server running on port ${PORT}`);
      console.log(`🌐 Allowed frontend: ${FRONTEND_ORIGINS.join(", ")}`);
      console.log(`✅ Health check: http://localhost:${PORT}/health`);
      if (LAN_HOST) {
        console.log(`✅ Network health check: http://${LAN_HOST}:${PORT}/health`);
      }
    });
  } catch (err) {
    console.error("Failed to start:", err);
    process.exit(1);
  }
}

start();

async function shutdown(signal: string) {
  console.log(`\n${signal} — shutting down...`);

  if (redisDisconnect) {
    await redisDisconnect();
  }

  server.close(() => {
    console.log("Server closed.");
    process.exit(0);
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
