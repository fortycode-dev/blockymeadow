import { io } from "socket.io-client";
import { audio } from "../game/audio/AudioManager";
import { viewSettings } from "../game/viewSettings";
import type {
  AnswerResult,
  Avatar,
  Credentials,
  QuestionSession,
  Result,
  RoomState,
} from "../../../shared/types";

export const socket = io({ autoConnect: true, reconnection: true });
interface State {
  room: RoomState | null;
  credentials: Credentials | null;
  connected: boolean;
  attempts: Record<string, number>;
  question: QuestionSession | null;
  pending: boolean;
  error: string;
  message: string;
  clockOffset: number;
  outcome:
    (AnswerResult & { id: string; source: QuestionSession["source"] }) | null;
  inputBlocked: boolean;
}
function readSession(): Credentials | null {
  try {
    return JSON.parse(sessionStorage.getItem("meadow-session") ?? "null");
  } catch {
    return null;
  }
}
let state: State = {
  room: null,
  credentials: readSession(),
  connected: false,
  attempts: {},
  question: null,
  pending: false,
  error: "",
  message: "",
  clockOffset: 0,
  outcome: null,
  inputBlocked: false,
};
const listeners = new Set<() => void>();
export const store = {
  get: () => state,
  subscribe: (callback: () => void) => {
    listeners.add(callback);
    return () => {
      listeners.delete(callback);
    };
  },
  set: (patch: Partial<State>) => {
    state = { ...state, ...patch };
    listeners.forEach((fn) => fn());
  },
};
export function request<T = Record<string, never>>(
  event: string,
  payload: unknown = {},
): Promise<T> {
  return new Promise((resolve, reject) => {
    if (!socket.connected) {
      reject(new Error("Koneksi terputus. Tunggu tersambung kembali, ya."));
      return;
    }
    socket
      .timeout(6000)
      .emit(event, payload, (timeout: Error | null, response: Result<T>) => {
        if (timeout || !response)
          reject(new Error("Koneksi lambat. Coba lagi, ya."));
        else if (!response.ok) reject(new Error(response.error));
        else resolve(response.data);
      });
  });
}
export async function act<T = Record<string, never>>(
  event: string,
  payload: unknown = {},
): Promise<T | undefined> {
  store.set({ pending: true, error: "" });
  try {
    return await request<T>(event, payload);
  } catch (error) {
    store.set({ error: (error as Error).message });
  } finally {
    store.set({ pending: false });
  }
}
type Joined = {
  credentials: Credentials;
  state: RoomState;
  attempts: Record<string, number>;
};
function joined(result: Joined) {
  sessionStorage.setItem("meadow-session", JSON.stringify(result.credentials));
  store.set({
    credentials: result.credentials,
    room: result.state,
    attempts: result.attempts,
    question: null,
    outcome: null,
    clockOffset: result.state.serverTime - Date.now(),
    error: "",
  });
}
export async function enterRoom(
  mode: "create" | "join",
  playerName: string,
  avatarConfig: Avatar,
  roomCode?: string,
) {
  const result = await act<Joined>(`room:${mode}`, {
    playerName,
    avatarConfig,
    roomCode,
  });
  if (result) joined(result);
  return !!result;
}
export async function leaveRoom() {
  if (socket.connected && state.room) {
    try {
      await request("room:leave");
    } catch {
      socket.disconnect();
      socket.connect();
    }
  }
  sessionStorage.removeItem("meadow-session");
  store.set({
    room: null,
    credentials: null,
    question: null,
    outcome: null,
    attempts: {},
    error: "",
  });
}
export async function openItem(itemId: string) {
  const result = await act<QuestionSession>("item:lock", { itemId });
  if (result) store.set({ question: result });
}
export async function hookFish(castId: string) {
  const result = await act<QuestionSession>("fishing:hook", { castId });
  if (result) store.set({ question: result });
}
export async function closeQuestion() {
  const question = state.question;
  store.set({ question: null });
  if (question)
    await act(
      question.source === "fishing" ? "fishing:cancel" : "item:unlock",
      question.source === "fishing"
        ? { castId: question.id }
        : { itemId: question.id },
    );
}
socket.on("connect", async () => {
  store.set({ connected: true, error: "" });
  if (state.credentials) {
    try {
      joined(await request<Joined>("room:resume", state.credentials));
    } catch {
      sessionStorage.removeItem("meadow-session");
      store.set({
        room: null,
        credentials: null,
        question: null,
        attempts: {},
        error: "Sesi sebelumnya sudah berakhir. Yuk masuk lagi!",
      });
    }
  }
});
socket.on("disconnect", () =>
  store.set({ connected: false, question: null, pending: false }),
);
socket.on("room:updated", (room: RoomState) => {
  if (!state.credentials || room.roomCode !== state.credentials.roomCode)
    return;
  let question = state.question;
  if (
    question &&
    (room.phase !== "playing" ||
      !(question.source === "fishing"
        ? (room.fishing ?? []).some(
            (f) =>
              f.id === question!.id &&
              f.playerId === state.credentials?.playerId &&
              f.phase === "answering",
          )
        : room.items.some(
            (i) =>
              i.id === question!.id &&
              i.lockedBy === state.credentials?.playerId,
          )))
  )
    question = null;
  const isNewMatch = state.room?.matchId !== room.matchId;
  store.set({
    room,
    clockOffset: room.serverTime - Date.now(),
    question,
    ...(isNewMatch ? { attempts: {}, outcome: null } : {}),
    ...(room.phase !== "playing" ? { outcome: null } : {}),
  });
});
// Read-only state hook for browser QA and assistive/debug tooling. No answer keys or credentials.
(window as unknown as Record<string, unknown>).render_game_to_text = () =>
  JSON.stringify({
    coordinateSystem: "pixels, origin top-left, x right, y down",
    phase: state.room?.phase ?? "home",
    mode: state.room?.mode ?? "meadow",
    roomCode: state.room?.roomCode,
    localPlayerId: state.credentials?.playerId,
    players: state.room?.players,
    items: state.room?.items,
    fishing: state.room?.fishing,
    fortressSlots: state.room?.fortressSlots,
    fortressComplete: state.room?.fortressComplete,
    zombies: state.room?.zombies,
    homesteadSlots: state.room?.homesteadSlots,
    homesteadCompletedAt: state.room?.homesteadCompletedAt,
    duration: state.room?.duration,
    rides: state.room?.rides,
    deer: state.room?.deer,
    arrows: state.room?.arrows,
    homesteadActivities: state.room?.homesteadActivities,
    attempts: state.attempts,
    question: state.question?.question,
    endsAt: state.room?.endsAt,
    audio: audio.diagnostics(),
    view: { zoomPercent: viewSettings.get() },
  });
