import {
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut
} from "firebase/auth";
import {
  get,
  limitToLast,
  onValue,
  orderByChild,
  query,
  ref,
  remove,
  runTransaction,
  set,
  update
} from "firebase/database";
import { auth, db, isFirebaseConfigured } from "../firebaseConfig";
import type {
  Card,
  ChallengeResult,
  LeaderboardEntry,
  RoomState,
  RoomTaunt,
  SeatId,
  SeatPlayer,
  TargetRank,
  TauntClipKey,
  TauntTextKey,
  UserProfile,
  VoiceVariant
} from "../types/game";
import {
  SEAT_AVATAR_URLS,
  createBluffDeck,
  generateRoomCode,
  getAliveSeats,
  getGenderFromAvatar,
  getNextTurnSeatId,
  getOccupiedSeats,
  isCardValidForTarget,
  pickBotName,
  pickRandomTargetRank,
  shuffleCards
} from "../utils/deck";

const TURN_DURATION_MS = 20000;

/* ============================================================================
 * Local Multi-Tab Preview Store (Active ONLY when Firebase keys are still
 * placeholders in src/firebaseConfig.ts). Syncs across browser tabs via
 * localStorage + BroadcastChannel so 4-tab multiplayer testing works immediately.
 * ============================================================================ */

interface LocalDbSchema {
  users: Record<string, Omit<UserProfile, "uid">>;
  credentials: Record<string, { uid: string; password: string }>;
  rooms: Record<string, RoomState>;
}

const LOCAL_DB_KEY = "bluff_table_local_rtdb_v1";
const LOCAL_SESSION_KEY = "bluff_table_tab_session_v1";
const localChannel =
  typeof window !== "undefined" && "BroadcastChannel" in window
    ? new BroadcastChannel("bluff_table_sync_channel")
    : null;

const localListeners = new Set<() => void>();

function readLocalDb(): LocalDbSchema {
  try {
    const raw = localStorage.getItem(LOCAL_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalDbSchema>;
      return {
        users: parsed.users ?? {},
        credentials: parsed.credentials ?? {},
        rooms: parsed.rooms ?? {}
      };
    }
  } catch {
    // ignore storage read errors
  }
  return { users: {}, credentials: {}, rooms: {} };
}

function writeLocalDb(data: LocalDbSchema): void {
  localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(data));
  localChannel?.postMessage({ type: "sync", at: Date.now() });
  localListeners.forEach((fn) => fn());
}

function mutateLocalDb<T>(updater: (draft: LocalDbSchema) => T): T {
  const data = readLocalDb();
  const result = updater(data);
  writeLocalDb(data);
  return result;
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === LOCAL_DB_KEY) {
      localListeners.forEach((fn) => fn());
    }
  });
  localChannel?.addEventListener("message", () => {
    localListeners.forEach((fn) => fn());
  });
}

function readLocalSessionUid(): string | null {
  try {
    return sessionStorage.getItem(LOCAL_SESSION_KEY);
  } catch {
    return null;
  }
}

function writeLocalSessionUid(uid: string | null): void {
  try {
    if (uid) {
      sessionStorage.setItem(LOCAL_SESSION_KEY, uid);
    } else {
      sessionStorage.removeItem(LOCAL_SESSION_KEY);
    }
  } catch {
    // ignore
  }
  localListeners.forEach((fn) => fn());
}

/* ============================================================================
 * Helpers
 * ============================================================================ */

function normalizeUsernameEmail(username: string): string {
  const cleaned = username.toLowerCase().trim().replace(/[^a-z0-9._-]/g, "");
  return `${cleaned}@blufftable.app`;
}

function buildGuestName(): string {
  return `Player_${Math.floor(1000 + Math.random() * 9000)}`;
}

function createEmptySeatsRecord(): Record<string, SeatPlayer | null> {
  return { "0": null, "1": null, "2": null, "3": null };
}

function normalizeSeat(seat: SeatPlayer | null | undefined): SeatPlayer | null {
  if (!seat) return null;
  return {
    ...seat,
    finishRank: seat.finishRank ?? null
  };
}

function normalizeRoom(raw: RoomState | null): RoomState | null {
  if (!raw) return null;
  return {
    ...raw,
    seats: {
      "0": normalizeSeat(raw.seats?.["0"]),
      "1": normalizeSeat(raw.seats?.["1"]),
      "2": normalizeSeat(raw.seats?.["2"]),
      "3": normalizeSeat(raw.seats?.["3"])
    },
    hands: {
      "0": raw.hands?.["0"] ?? null,
      "1": raw.hands?.["1"] ?? null,
      "2": raw.hands?.["2"] ?? null,
      "3": raw.hands?.["3"] ?? null
    },
    tablePile: raw.tablePile ?? [],
    tablePileCount: raw.tablePileCount ?? (raw.tablePile?.length ?? 0),
    activeRoundRank: raw.activeRoundRank ?? null,
    buriedPile: raw.buriedPile ?? [],
    buriedPileCount: raw.buriedPileCount ?? (raw.buriedPile?.length ?? 0),
    lastBury: raw.lastBury ?? null,
    finishOrder: raw.finishOrder ?? [],
    lastPlay: raw.lastPlay ?? null,
    challengeResult: raw.challengeResult ?? null,
    winnerSeatId: raw.winnerSeatId ?? null,
    pointsSettledMatchId: raw.pointsSettledMatchId ?? null
  };
}

function formatFirebaseError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes("auth/invalid-credential") || message.includes("auth/wrong-password")) {
    return "Incorrect credentials. Please check your password and try again.";
  }
  if (message.includes("auth/user-not-found")) {
    return "No account found with those details. Switch to Register to create one.";
  }
  if (message.includes("auth/email-already-in-use")) {
    return "That username or email is already registered. Try signing in instead.";
  }
  if (message.includes("auth/weak-password")) {
    return "Password must be at least 6 characters.";
  }
  if (message.includes("auth/invalid-email")) {
    return "Please enter a valid username or email address.";
  }
  if (message.includes("auth/api-key-not-valid")) {
    return "Firebase API key in src/firebaseConfig.ts is invalid. Paste your Firebase Web App config values.";
  }
  return message.replace(/^Firebase:\s*/i, "");
}

/* ============================================================================
 * Auth & Profile API
 * ============================================================================ */

export function subscribeToAuth(callback: (profile: UserProfile | null) => void): () => void {
  if (!isFirebaseConfigured) {
    const emit = () => {
      const uid = readLocalSessionUid();
      if (!uid) {
        callback(null);
        return;
      }
      const data = readLocalDb();
      const user = data.users[uid];
      if (!user) {
        callback(null);
        return;
      }
      callback({ uid, ...user });
    };
    localListeners.add(emit);
    emit();
    return () => {
      localListeners.delete(emit);
    };
  }

  let unsubProfile: (() => void) | null = null;

  const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
    if (unsubProfile) {
      unsubProfile();
      unsubProfile = null;
    }

    if (!fbUser) {
      callback(null);
      return;
    }

    const userRef = ref(db, `users/${fbUser.uid}`);
    const snap = await get(userRef);
    if (!snap.exists()) {
      const fallbackName = fbUser.isAnonymous
        ? buildGuestName()
        : fbUser.email?.split("@")[0] ?? buildGuestName();
      await set(userRef, {
        username: fallbackName,
        points: 1000,
        wins: 0,
        losses: 0
      });
    }

    unsubProfile = onValue(userRef, (profileSnap) => {
      const val = profileSnap.val();
      if (val) {
        callback({
          uid: fbUser.uid,
          username: val.username ?? "Player",
          points: typeof val.points === "number" ? val.points : 1000,
          wins: typeof val.wins === "number" ? val.wins : 0,
          losses: typeof val.losses === "number" ? val.losses : 0,
          isGuest: fbUser.isAnonymous
        });
      }
    });
  });

  return () => {
    unsubAuth();
    if (unsubProfile) unsubProfile();
  };
}

export async function loginOrRegisterUsername(
  mode: "login" | "register",
  username: string,
  password: string
): Promise<void> {
  const trimmed = username.trim();
  if (trimmed.length < 3 || trimmed.length > 20) {
    throw new Error("Username must be between 3 and 20 characters.");
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(trimmed)) {
    throw new Error("Username may only contain letters, numbers, underscores, hyphens, or dots.");
  }
  if (password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const mappedEmail = normalizeUsernameEmail(trimmed);

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const existing = draft.credentials[mappedEmail];
      if (mode === "register") {
        if (existing) {
          throw new Error("That username is already registered. Try signing in instead.");
        }
        const uid = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        draft.credentials[mappedEmail] = { uid, password };
        draft.users[uid] = { username: trimmed, points: 1000, wins: 0, losses: 0, isGuest: false };
        writeLocalSessionUid(uid);
      } else {
        if (!existing || existing.password !== password) {
          throw new Error("Invalid username or password.");
        }
        writeLocalSessionUid(existing.uid);
      }
    });
    return;
  }

  try {
    if (mode === "register") {
      const cred = await createUserWithEmailAndPassword(auth, mappedEmail, password);
      await set(ref(db, `users/${cred.user.uid}`), {
        username: trimmed,
        points: 1000,
        wins: 0,
        losses: 0
      });
    } else {
      await signInWithEmailAndPassword(auth, mappedEmail, password);
    }
  } catch (err) {
    throw new Error(formatFirebaseError(err));
  }
}

export async function loginOrRegisterEmail(
  mode: "login" | "register",
  email: string,
  password: string,
  displayName?: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail.includes("@") || !cleanEmail.includes(".")) {
    throw new Error("Please enter a valid email address.");
  }
  if (password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  const chosenName = (displayName?.trim() || cleanEmail.split("@")[0]).slice(0, 20);

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const existing = draft.credentials[cleanEmail];
      if (mode === "register") {
        if (existing) {
          throw new Error("That email is already registered. Try signing in instead.");
        }
        const uid = `u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
        draft.credentials[cleanEmail] = { uid, password };
        draft.users[uid] = { username: chosenName, points: 1000, wins: 0, losses: 0, isGuest: false };
        writeLocalSessionUid(uid);
      } else {
        if (!existing || existing.password !== password) {
          throw new Error("Invalid email or password.");
        }
        writeLocalSessionUid(existing.uid);
      }
    });
    return;
  }

  try {
    if (mode === "register") {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await set(ref(db, `users/${cred.user.uid}`), {
        username: chosenName,
        points: 1000,
        wins: 0,
        losses: 0
      });
    } else {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    }
  } catch (err) {
    throw new Error(formatFirebaseError(err));
  }
}

export async function signInAsQuickGuest(): Promise<void> {
  const guestName = buildGuestName();

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const uid = `guest_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      draft.users[uid] = {
        username: guestName,
        points: 1000,
        wins: 0,
        losses: 0,
        isGuest: true
      };
      writeLocalSessionUid(uid);
    });
    return;
  }

  try {
    // Use per-tab session persistence so multiple browser tabs can sign in as distinct guests
    await setPersistence(auth, browserSessionPersistence);
    const cred = await signInAnonymously(auth);
    await set(ref(db, `users/${cred.user.uid}`), {
      username: guestName,
      points: 1000,
      wins: 0,
      losses: 0
    });
  } catch (err) {
    throw new Error(formatFirebaseError(err));
  }
}

export async function logoutUser(): Promise<void> {
  if (!isFirebaseConfigured) {
    writeLocalSessionUid(null);
    return;
  }
  await signOut(auth);
}

export async function fetchLeaderboard(): Promise<LeaderboardEntry[]> {
  if (!isFirebaseConfigured) {
    const data = readLocalDb();
    return Object.entries(data.users)
      .map(([uid, u]) => ({
        uid,
        username: u.username,
        points: u.points,
        wins: u.wins,
        losses: u.losses
      }))
      .sort((a, b) => b.points - a.points || b.wins - a.wins)
      .slice(0, 20);
  }

  const q = query(ref(db, "users"), orderByChild("points"), limitToLast(20));
  const snap = await get(q);
  const entries: LeaderboardEntry[] = [];
  snap.forEach((child) => {
    const val = child.val();
    if (val) {
      entries.push({
        uid: child.key ?? "",
        username: val.username ?? "Player",
        points: typeof val.points === "number" ? val.points : 1000,
        wins: typeof val.wins === "number" ? val.wins : 0,
        losses: typeof val.losses === "number" ? val.losses : 0
      });
    }
  });
  return entries.sort((a, b) => b.points - a.points || b.wins - a.wins);
}

/* ============================================================================
 * Room & Multiplayer Table API
 * ============================================================================ */

export async function createRoom(profile: UserProfile): Promise<string> {
  const roomCode = generateRoomCode();
  const hostSeat: SeatPlayer = {
    seatId: 0,
    uid: profile.uid,
    username: profile.username,
    points: profile.points,
    isBot: false,
    ready: true,
    strikes: 0,
    eliminated: false,
    cardCount: 0
  };

  const initialRoom: RoomState = {
    roomCode,
    hostUid: profile.uid,
    phase: "lobby",
    roundNumber: 0,
    targetRank: null,
    turnSeatId: null,
    turnDeadline: null,
    tablePileCount: 0,
    lastPlay: null,
    challengeResult: null,
    winnerSeatId: null,
    pointsSettledMatchId: null,
    matchId: `m_${Date.now().toString(36)}`,
    seats: {
      ...createEmptySeatsRecord(),
      "0": hostSeat
    },
    hands: { "0": null, "1": null, "2": null, "3": null },
    updatedAt: Date.now()
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      draft.rooms[roomCode] = initialRoom;
    });
    return roomCode;
  }

  await set(ref(db, `rooms/${roomCode}`), initialRoom);
  return roomCode;
}

export async function joinRoom(rawCode: string, profile: UserProfile): Promise<string> {
  const roomCode = rawCode.trim().toUpperCase();
  if (!/^[A-Z]{4}$/.test(roomCode)) {
    throw new Error("Room code must be 4 uppercase letters (e.g. KRAV).");
  }

  const seatPlayerInRoom = (room: RoomState | null): RoomState => {
    const normalized = normalizeRoom(room);
    if (!normalized) {
      throw new Error(`Room "${roomCode}" was not found.`);
    }

    // Rejoin if already seated
    const alreadySeated = getOccupiedSeats(normalized.seats).find((s) => s.uid === profile.uid);
    if (alreadySeated) {
      return normalized;
    }

    if (normalized.phase !== "lobby") {
      throw new Error("This match is already underway.");
    }

    let emptySeatId: SeatId | null = null;
    for (let i = 0; i < 4; i++) {
      if (!normalized.seats[String(i)]) {
        emptySeatId = i as SeatId;
        break;
      }
    }

    if (emptySeatId === null) {
      throw new Error("This table is full (4/4 players seated).");
    }

    normalized.seats[String(emptySeatId)] = {
      seatId: emptySeatId,
      uid: profile.uid,
      username: profile.username,
      points: profile.points,
      isBot: false,
      ready: false,
      strikes: 0,
      eliminated: false,
      cardCount: 0
    };
    normalized.updatedAt = Date.now();
    return normalized;
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const updated = seatPlayerInRoom(draft.rooms[roomCode] ?? null);
      draft.rooms[roomCode] = updated;
    });
    return roomCode;
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snap = await get(roomRef);
  if (!snap.exists()) {
    throw new Error(`Room "${roomCode}" was not found.`);
  }

  let txError: Error | null = null;
  await runTransaction(roomRef, (current) => {
    if (!current) return current;
    try {
      return seatPlayerInRoom(current as RoomState);
    } catch (err) {
      txError = err instanceof Error ? err : new Error(String(err));
      return; // abort transaction
    }
  });

  if (txError) {
    throw txError;
  }
  return roomCode;
}

export async function switchSeat(
  roomCode: string,
  uid: string,
  targetSeatId: SeatId
): Promise<void> {
  const applySwitch = (room: RoomState | null): RoomState | null => {
    const normalized = normalizeRoom(room);
    if (!normalized || normalized.phase !== "lobby") return normalized;
    if (normalized.seats[String(targetSeatId)]) {
      throw new Error(`Seat ${targetSeatId + 1} is already occupied.`);
    }

    const currentSeat = getOccupiedSeats(normalized.seats).find((s) => s.uid === uid);
    if (!currentSeat || currentSeat.seatId === targetSeatId) return normalized;

    normalized.seats[String(currentSeat.seatId)] = null;
    normalized.seats[String(targetSeatId)] = {
      ...currentSeat,
      seatId: targetSeatId
    };
    normalized.updatedAt = Date.now();
    return normalized;
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const next = applySwitch(draft.rooms[roomCode] ?? null);
      if (next) draft.rooms[roomCode] = next;
    });
    return;
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  let txError: Error | null = null;
  await runTransaction(roomRef, (current) => {
    if (!current) return current;
    try {
      return applySwitch(current as RoomState);
    } catch (err) {
      txError = err instanceof Error ? err : new Error(String(err));
      return;
    }
  });
  if (txError) throw txError;
}

export function subscribeToRoom(
  roomCode: string,
  callback: (room: RoomState | null) => void
): () => void {
  if (!isFirebaseConfigured) {
    const emit = () => {
      const data = readLocalDb();
      callback(normalizeRoom(data.rooms[roomCode] ?? null));
    };
    localListeners.add(emit);
    emit();
    return () => {
      localListeners.delete(emit);
    };
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  return onValue(roomRef, (snap) => {
    callback(normalizeRoom((snap.val() as RoomState | null) ?? null));
  });
}

export async function leaveRoom(roomCode: string, uid: string): Promise<void> {
  const transform = (room: RoomState | null): RoomState | null => {
    const normalized = normalizeRoom(room);
    if (!normalized) return null;

    const mySeat = getOccupiedSeats(normalized.seats).find((s) => s.uid === uid);
    if (mySeat) {
      if (normalized.phase === "lobby" || normalized.phase === "finished") {
        normalized.seats[String(mySeat.seatId)] = null;
      } else {
        // Convert departed human during active game into a bot so the match continues smoothly
        normalized.seats[String(mySeat.seatId)] = {
          ...mySeat,
          isBot: true,
          username: `${mySeat.username} (AI)`
        };
      }
    }

    const remainingHumans = getOccupiedSeats(normalized.seats).filter((s) => !s.isBot);
    if (remainingHumans.length === 0) {
      return null;
    }

    if (normalized.hostUid === uid) {
      normalized.hostUid = remainingHumans[0].uid;
      normalized.seats[String(remainingHumans[0].seatId)] = {
        ...remainingHumans[0],
        ready: true
      };
    }

    normalized.updatedAt = Date.now();
    return normalized;
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const next = transform(draft.rooms[roomCode] ?? null);
      if (next) {
        draft.rooms[roomCode] = next;
      } else {
        delete draft.rooms[roomCode];
      }
    });
    return;
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snap = await get(roomRef);
  const next = transform((snap.val() as RoomState | null) ?? null);
  if (next) {
    await set(roomRef, next);
  } else {
    await remove(roomRef);
  }
}

export async function toggleSeatReady(
  roomCode: string,
  seatId: SeatId,
  ready: boolean
): Promise<void> {
  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const room = draft.rooms[roomCode];
      if (!room || !room.seats[String(seatId)]) return;
      room.seats[String(seatId)]!.ready = ready;
      room.updatedAt = Date.now();
    });
    return;
  }

  await update(ref(db, `rooms/${roomCode}/seats/${seatId}`), { ready });
}

export async function addBotToSeat(roomCode: string, seatId: SeatId): Promise<void> {
  const applyBot = (room: RoomState | null): RoomState | null => {
    const normalized = normalizeRoom(room);
    if (!normalized || normalized.phase !== "lobby" || normalized.seats[String(seatId)]) {
      return normalized;
    }
    const existingNames = getOccupiedSeats(normalized.seats).map((s) => s.username);
    normalized.seats[String(seatId)] = {
      seatId,
      uid: `bot_${seatId}_${Date.now().toString(36)}`,
      username: pickBotName(existingNames),
      points: 1000,
      isBot: true,
      ready: true,
      strikes: 0,
      eliminated: false,
      cardCount: 0
    };
    normalized.updatedAt = Date.now();
    return normalized;
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const next = applyBot(draft.rooms[roomCode] ?? null);
      if (next) draft.rooms[roomCode] = next;
    });
    return;
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snap = await get(roomRef);
  const next = applyBot((snap.val() as RoomState | null) ?? null);
  if (next) await set(roomRef, next);
}

export async function removeBotFromSeat(roomCode: string, seatId: SeatId): Promise<void> {
  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const room = draft.rooms[roomCode];
      if (!room || room.phase !== "lobby") return;
      const seat = room.seats[String(seatId)];
      if (seat?.isBot) {
        room.seats[String(seatId)] = null;
        room.updatedAt = Date.now();
      }
    });
    return;
  }

  await set(ref(db, `rooms/${roomCode}/seats/${seatId}`), null);
}

/* ============================================================================
 * Core 20-Card Bluffing Gameplay Transitions
 * ============================================================================ */

function buildDealtRound(
  room: RoomState,
  resetStrikes: boolean,
  preferredStarter?: SeatId | null
): RoomState {
  const seatsCopy: Record<string, SeatPlayer | null> = {
    "0": room.seats["0"] ? { ...room.seats["0"] } : null,
    "1": room.seats["1"] ? { ...room.seats["1"] } : null,
    "2": room.seats["2"] ? { ...room.seats["2"] } : null,
    "3": room.seats["3"] ? { ...room.seats["3"] } : null
  };

  if (resetStrikes) {
    for (let i = 0; i < 4; i++) {
      const s = seatsCopy[String(i)];
      if (s) {
        s.strikes = 0;
        s.eliminated = false;
        s.finishRank = null;
      }
    }
  }

  const alive = getAliveSeats(seatsCopy);
  const deck = shuffleCards(createBluffDeck());
  const hands: Record<string, Card[] | null> = {
    "0": null,
    "1": null,
    "2": null,
    "3": null
  };

  let cursor = 0;
  for (const seat of alive) {
    const dealt = deck.slice(cursor, cursor + 5);
    cursor += 5;
    hands[String(seat.seatId)] = dealt;
    seatsCopy[String(seat.seatId)]!.cardCount = dealt.length;
  }

  let starter: SeatId = alive[0]?.seatId ?? 0;
  if (
    preferredStarter !== undefined &&
    preferredStarter !== null &&
    seatsCopy[String(preferredStarter)] &&
    !seatsCopy[String(preferredStarter)]!.finishRank
  ) {
    starter = preferredStarter;
  }

  return {
    ...room,
    phase: "playing",
    roundNumber: resetStrikes ? 1 : room.roundNumber + 1,
    targetRank: pickRandomTargetRank(),
    activeRoundRank: null,
    turnSeatId: starter,
    turnDeadline: Date.now() + TURN_DURATION_MS,
    tablePile: [],
    tablePileCount: 0,
    buriedPile: resetStrikes ? [] : room.buriedPile ?? [],
    buriedPileCount: resetStrikes ? 0 : room.buriedPileCount ?? 0,
    lastBury: resetStrikes ? null : room.lastBury ?? null,
    finishOrder: resetStrikes ? [] : room.finishOrder ?? [],
    lastPlay: null,
    challengeResult: null,
    winnerSeatId: null,
    matchId: resetStrikes ? `m_${Date.now().toString(36)}` : room.matchId,
    pointsSettledMatchId: resetStrikes ? null : room.pointsSettledMatchId,
    seats: seatsCopy,
    hands,
    updatedAt: Date.now()
  };
}

function markSeatFinishedIfEmpty(room: RoomState, seatId: SeatId): number | null {
  const seat = room.seats[String(seatId)];
  const hand = room.hands[String(seatId)] ?? [];
  if (!seat || seat.finishRank || hand.length > 0) {
    return seat?.finishRank ?? null;
  }
  const order = [...(room.finishOrder ?? [])];
  if (!order.includes(seatId)) {
    order.push(seatId);
  }
  const rank = order.length;
  room.finishOrder = order;
  room.seats[String(seatId)] = {
    ...seat,
    finishRank: rank,
    cardCount: 0
  };
  return rank;
}

function finalizeMatchIfComplete(room: RoomState): SeatId | null {
  const remaining = getOccupiedSeats(room.seats).filter((s) => !s.finishRank);
  if (remaining.length > 1) return null;

  const order = [...(room.finishOrder ?? [])];
  if (remaining.length === 1) {
    const last = remaining[0];
    if (!order.includes(last.seatId)) {
      order.push(last.seatId);
    }
    room.seats[String(last.seatId)] = {
      ...last,
      finishRank: order.length
    };
  }

  room.finishOrder = order;
  const winnerSeatId = (order[0] ?? 0) as SeatId;
  room.phase = "finished";
  room.winnerSeatId = winnerSeatId;
  room.pointsSettledMatchId = room.matchId;
  room.turnSeatId = null;
  room.turnDeadline = null;
  room.updatedAt = Date.now();
  return winnerSeatId;
}

export async function startMatch(roomCode: string): Promise<void> {
  const apply = (room: RoomState | null): RoomState | null => {
    const normalized = normalizeRoom(room);
    if (!normalized) return null;
    const seated = getOccupiedSeats(normalized.seats);
    if (seated.length < 2) {
      throw new Error("Need at least 2 players seated to start.");
    }
    return buildDealtRound(normalized, true);
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const next = apply(draft.rooms[roomCode] ?? null);
      if (next) draft.rooms[roomCode] = next;
    });
    return;
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snap = await get(roomRef);
  const next = apply((snap.val() as RoomState | null) ?? null);
  if (next) await set(roomRef, next);
}

export async function playCardsFaceDown(
  roomCode: string,
  seatId: SeatId,
  selectedCardIds: string[],
  claimedRank: TargetRank
): Promise<void> {
  if (selectedCardIds.length < 1 || selectedCardIds.length > 3) {
    throw new Error("Select between 1 and 3 cards to play.");
  }

  let finishedMatchToSettle: { room: RoomState; winnerSeatId: SeatId } | null = null;

  const applyPlay = (room: RoomState | null): RoomState | null => {
    const normalized = normalizeRoom(room);
    if (
      !normalized ||
      normalized.phase !== "playing" ||
      normalized.turnSeatId !== seatId
    ) {
      return normalized;
    }

    const seat = normalized.seats[String(seatId)];
    const currentHand = normalized.hands[String(seatId)] ?? [];
    if (!seat || seat.finishRank || seat.eliminated) return normalized;

    // Because this player chose to play instead of calling LIAR, any previous
    // player who emptied their hand on lastPlay now officially finishes!
    if (normalized.lastPlay) {
      markSeatFinishedIfEmpty(normalized, normalized.lastPlay.seatId);
    }

    const idSet = new Set(selectedCardIds);
    const playedCards = currentHand.filter((c) => idSet.has(c.id));
    if (playedCards.length === 0) return normalized;

    const remainingHand = currentHand.filter((c) => !idSet.has(c.id));
    normalized.hands[String(seatId)] = remainingHand.length > 0 ? remainingHand : null;
    normalized.seats[String(seatId)] = {
      ...seat,
      cardCount: remainingHand.length
    };

    const nextPile = [...(normalized.tablePile ?? []), ...playedCards];
    const effectiveRank: TargetRank = normalized.activeRoundRank ?? claimedRank;
    normalized.tablePile = nextPile;
    normalized.tablePileCount = nextPile.length;
    normalized.activeRoundRank = effectiveRank;
    normalized.targetRank = effectiveRank;

    normalized.lastPlay = {
      seatId,
      playerName: seat.username,
      count: playedCards.length,
      claimedCount: playedCards.length,
      cards: playedCards,
      claimedRank: effectiveRank,
      playedAt: Date.now()
    };

    const nextSeat = getNextTurnSeatId(normalized.seats, normalized.hands, seatId);
    if (nextSeat === null) {
      // No other active player has cards left to challenge; current player finishes too
      markSeatFinishedIfEmpty(normalized, seatId);
      const shouldSettle = normalized.pointsSettledMatchId !== normalized.matchId;
      const winnerSeatId = finalizeMatchIfComplete(normalized);
      if (winnerSeatId !== null && shouldSettle) {
        finishedMatchToSettle = { room: normalized, winnerSeatId };
      }
      return normalized;
    }

    normalized.turnSeatId = nextSeat;
    normalized.turnDeadline = Date.now() + TURN_DURATION_MS;
    normalized.updatedAt = Date.now();
    return normalized;
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const next = applyPlay(draft.rooms[roomCode] ?? null);
      if (next) draft.rooms[roomCode] = next;
    });
    if (finishedMatchToSettle) {
      const { room, winnerSeatId } = finishedMatchToSettle as { room: RoomState; winnerSeatId: SeatId };
      await applyMatchPoints(room, winnerSeatId);
    }
    return;
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  await runTransaction(roomRef, (current) => {
    if (!current) return current;
    return applyPlay(current as RoomState);
  });

  if (finishedMatchToSettle) {
    const { room, winnerSeatId } = finishedMatchToSettle as { room: RoomState; winnerSeatId: SeatId };
    await applyMatchPoints(room, winnerSeatId);
  }
}

/**
 * Permanently buries 4 matching cards of the given rank ('A', 'K', 'Q') from
 * the active player's hand into the match's buriedPile/trashPile.
 * If this empties the player's hand, marks them finished and advances/ends the match.
 */
export async function buryFourOfAKind(
  roomCode: string,
  seatId: SeatId,
  rank: TargetRank
): Promise<void> {
  let finishedMatchToSettle: { room: RoomState; winnerSeatId: SeatId } | null = null;

  const applyBury = (room: RoomState | null): RoomState | null => {
    const normalized = normalizeRoom(room);
    if (
      !normalized ||
      normalized.phase !== "playing" ||
      normalized.turnSeatId !== seatId
    ) {
      return normalized;
    }

    const seat = normalized.seats[String(seatId)];
    const currentHand = normalized.hands[String(seatId)] ?? [];
    if (!seat || seat.finishRank || seat.eliminated) return normalized;

    const matching = currentHand.filter((c) => c.rank === rank);
    if (matching.length < 4) return normalized;

    const toBuryIds = new Set(matching.slice(0, 4).map((c) => c.id));
    const buriedCards = currentHand.filter((c) => toBuryIds.has(c.id));
    const remainingHand = currentHand.filter((c) => !toBuryIds.has(c.id));

    normalized.hands[String(seatId)] = remainingHand.length > 0 ? remainingHand : null;
    normalized.seats[String(seatId)] = {
      ...seat,
      cardCount: remainingHand.length
    };

    const nextBuried = [...(normalized.buriedPile ?? []), ...buriedCards];
    normalized.buriedPile = nextBuried;
    normalized.buriedPileCount = nextBuried.length;
    normalized.lastBury = {
      seatId,
      playerName: seat.username,
      rank,
      count: buriedCards.length,
      buriedAt: Date.now()
    };

    if (remainingHand.length === 0) {
      markSeatFinishedIfEmpty(normalized, seatId);
      const shouldSettle = normalized.pointsSettledMatchId !== normalized.matchId;
      const winnerSeatId = finalizeMatchIfComplete(normalized);
      if (winnerSeatId !== null && shouldSettle) {
        finishedMatchToSettle = { room: normalized, winnerSeatId };
        return normalized;
      }

      const nextSeat = getNextTurnSeatId(normalized.seats, normalized.hands, seatId);
      normalized.turnSeatId = nextSeat;
      normalized.turnDeadline = nextSeat !== null ? Date.now() + TURN_DURATION_MS : null;
      normalized.updatedAt = Date.now();
      return normalized;
    }

    normalized.turnDeadline = Date.now() + TURN_DURATION_MS;
    normalized.updatedAt = Date.now();
    return normalized;
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const next = applyBury(draft.rooms[roomCode] ?? null);
      if (next) draft.rooms[roomCode] = next;
    });
    if (finishedMatchToSettle) {
      const { room, winnerSeatId } = finishedMatchToSettle as { room: RoomState; winnerSeatId: SeatId };
      await applyMatchPoints(room, winnerSeatId);
    }
    return;
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  await runTransaction(roomRef, (current) => {
    if (!current) return current;
    return applyBury(current as RoomState);
  });

  if (finishedMatchToSettle) {
    const { room, winnerSeatId } = finishedMatchToSettle as { room: RoomState; winnerSeatId: SeatId };
    await applyMatchPoints(room, winnerSeatId);
  }
}

export async function callLiar(roomCode: string, challengerSeatId: SeatId): Promise<void> {
  const applyChallenge = (room: RoomState | null): RoomState | null => {
    const normalized = normalizeRoom(room);
    if (
      !normalized ||
      normalized.phase !== "playing" ||
      normalized.turnSeatId !== challengerSeatId ||
      !normalized.lastPlay
    ) {
      return normalized;
    }

    const challenger = normalized.seats[String(challengerSeatId)];
    const accused = normalized.seats[String(normalized.lastPlay.seatId)];
    if (!challenger || !accused) return normalized;

    const claimedRank = normalized.lastPlay.claimedRank;
    const allValid = normalized.lastPlay.cards.every((card) =>
      isCardValidForTarget(card, claimedRank)
    );
    const wasBluff = !allValid;

    // Cheat / Menteur Rule: Loser picks up ALL cards from the center pile
    const loserSeat = wasBluff ? accused : challenger;
    const pileCards = normalized.tablePile ?? [];
    const existingLoserHand = normalized.hands[String(loserSeat.seatId)] ?? [];
    const updatedLoserHand = [...existingLoserHand, ...pileCards];

    normalized.hands[String(loserSeat.seatId)] = updatedLoserHand;
    normalized.seats[String(loserSeat.seatId)] = {
      ...loserSeat,
      cardCount: updatedLoserHand.length
    };

    // Clear the center pile and reset activeRoundRank immediately on challenge
    normalized.tablePile = [];
    normalized.tablePileCount = 0;
    normalized.activeRoundRank = null;

    // If the accused told the truth and has 0 cards left, they finish!
    let accusedFinishedRank: number | null = null;
    if (!wasBluff) {
      accusedFinishedRank = markSeatFinishedIfEmpty(normalized, accused.seatId);
    }

    const callerAvatar = SEAT_AVATAR_URLS[challenger.seatId];
    const callerGender = getGenderFromAvatar(callerAvatar);
    const callerVariant: VoiceVariant = Math.random() < 0.5 ? "A" : "B";

    const result: ChallengeResult = {
      challengerSeatId: challenger.seatId,
      challengerName: challenger.username,
      callerGender,
      callerAvatar,
      callerVariant,
      accusedSeatId: accused.seatId,
      accusedName: accused.username,
      cards: normalized.lastPlay.cards,
      targetRank: claimedRank,
      wasBluff,
      loserSeatId: loserSeat.seatId,
      loserName: loserSeat.username,
      pickedUpCount: pileCards.length,
      accusedFinishedRank,
      newStrikes: 0,
      eliminated: false,
      resolvedAt: Date.now()
    };

    normalized.phase = "reveal";
    normalized.challengeResult = result;
    normalized.turnDeadline = null;
    normalized.updatedAt = Date.now();
    return normalized;
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const next = applyChallenge(draft.rooms[roomCode] ?? null);
      if (next) draft.rooms[roomCode] = next;
    });
    return;
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  await runTransaction(roomRef, (current) => {
    if (!current) return current;
    return applyChallenge(current as RoomState);
  });
}

async function applyMatchPoints(room: RoomState, winnerSeatId: SeatId): Promise<void> {
  const occupied = getOccupiedSeats(room.seats);

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      for (const seat of occupied) {
        if (seat.isBot) continue;
        const user = draft.users[seat.uid];
        if (!user) continue;
        if (seat.seatId === winnerSeatId) {
          user.points += 100;
          user.wins += 1;
        } else {
          user.points = Math.max(0, user.points - 25);
          user.losses += 1;
        }
        // Sync updated points onto the room seat display as well
        const r = draft.rooms[room.roomCode];
        if (r?.seats[String(seat.seatId)]) {
          r.seats[String(seat.seatId)]!.points = user.points;
        }
      }
    });
    return;
  }

  await Promise.all(
    occupied
      .filter((seat) => !seat.isBot)
      .map(async (seat) => {
        const userRef = ref(db, `users/${seat.uid}`);
        const isWinner = seat.seatId === winnerSeatId;
        const tx = await runTransaction(userRef, (current) => {
          const base = current ?? {
            username: seat.username,
            points: 1000,
            wins: 0,
            losses: 0
          };
          return {
            ...base,
            points: isWinner ? (base.points ?? 1000) + 100 : Math.max(0, (base.points ?? 1000) - 25),
            wins: isWinner ? (base.wins ?? 0) + 1 : base.wins ?? 0,
            losses: isWinner ? base.losses ?? 0 : (base.losses ?? 0) + 1
          };
        });
        const newPts = tx.snapshot.val()?.points;
        if (typeof newPts === "number") {
          await update(ref(db, `rooms/${room.roomCode}/seats/${seat.seatId}`), { points: newPts });
        }
      })
  );
}

export async function advanceAfterReveal(roomCode: string, expectedRound: number): Promise<void> {
  let finishedMatchToSettle: { room: RoomState; winnerSeatId: SeatId } | null = null;

  const computeNext = (room: RoomState | null): RoomState | null => {
    const normalized = normalizeRoom(room);
    if (
      !normalized ||
      normalized.phase !== "reveal" ||
      normalized.roundNumber !== expectedRound
    ) {
      return normalized;
    }

    const shouldSettle = normalized.pointsSettledMatchId !== normalized.matchId;
    const winnerSeatId = finalizeMatchIfComplete(normalized);
    if (winnerSeatId !== null) {
      if (shouldSettle) {
        finishedMatchToSettle = { room: normalized, winnerSeatId };
      }
      return normalized;
    }

    // Start next turn cycle without re-dealing hands: clear pile & pick fresh Table Card
    const challengeWinnerSeatId = normalized.challengeResult?.wasBluff
      ? normalized.challengeResult.challengerSeatId
      : normalized.challengeResult?.accusedSeatId ?? 0;

    let nextTurn = challengeWinnerSeatId;
    const candidateSeat = normalized.seats[String(challengeWinnerSeatId)];
    const candidateHand = normalized.hands[String(challengeWinnerSeatId)] ?? [];
    if (!candidateSeat || candidateSeat.finishRank || candidateHand.length === 0) {
      nextTurn =
        getNextTurnSeatId(normalized.seats, normalized.hands, challengeWinnerSeatId) ??
        getAliveSeats(normalized.seats)[0]?.seatId ??
        0;
    }

    return {
      ...normalized,
      phase: "playing",
      roundNumber: normalized.roundNumber + 1,
      targetRank: pickRandomTargetRank(),
      activeRoundRank: null,
      turnSeatId: nextTurn,
      turnDeadline: Date.now() + TURN_DURATION_MS,
      tablePile: [],
      tablePileCount: 0,
      lastPlay: null,
      challengeResult: null,
      updatedAt: Date.now()
    };
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const next = computeNext(draft.rooms[roomCode] ?? null);
      if (next) draft.rooms[roomCode] = next;
    });
    if (finishedMatchToSettle) {
      const { room, winnerSeatId } = finishedMatchToSettle as { room: RoomState; winnerSeatId: SeatId };
      await applyMatchPoints(room, winnerSeatId);
    }
    return;
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  await runTransaction(roomRef, (current) => {
    if (!current) return current;
    return computeNext(current as RoomState);
  });

  if (finishedMatchToSettle) {
    const { room, winnerSeatId } = finishedMatchToSettle as { room: RoomState; winnerSeatId: SeatId };
    await applyMatchPoints(room, winnerSeatId);
  }
}

export async function resetRoomToLobby(roomCode: string): Promise<void> {
  const applyReset = (room: RoomState | null): RoomState | null => {
    const normalized = normalizeRoom(room);
    if (!normalized) return null;

    for (let i = 0; i < 4; i++) {
      const s = normalized.seats[String(i)];
      if (s) {
        normalized.seats[String(i)] = {
          ...s,
          strikes: 0,
          eliminated: false,
          finishRank: null,
          cardCount: 0,
          ready: s.isBot || s.uid === normalized.hostUid
        };
      }
    }

    normalized.phase = "lobby";
    normalized.roundNumber = 0;
    normalized.targetRank = null;
    normalized.activeRoundRank = null;
    normalized.turnSeatId = null;
    normalized.turnDeadline = null;
    normalized.tablePile = [];
    normalized.tablePileCount = 0;
    normalized.buriedPile = [];
    normalized.buriedPileCount = 0;
    normalized.lastBury = null;
    normalized.finishOrder = [];
    normalized.lastPlay = null;
    normalized.challengeResult = null;
    normalized.winnerSeatId = null;
    normalized.hands = { "0": null, "1": null, "2": null, "3": null };
    normalized.updatedAt = Date.now();
    return normalized;
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const next = applyReset(draft.rooms[roomCode] ?? null);
      if (next) draft.rooms[roomCode] = next;
    });
    return;
  }

  const roomRef = ref(db, `rooms/${roomCode}`);
  const snap = await get(roomRef);
  const next = applyReset((snap.val() as RoomState | null) ?? null);
  if (next) await set(roomRef, next);
}

export async function sendRoomTaunt(
  roomCode: string,
  seatId: SeatId,
  playerName: string,
  text: string,
  options?: { clipKey?: TauntClipKey; textKey?: TauntTextKey }
): Promise<void> {
  const payload: RoomTaunt = {
    seatId,
    playerName,
    text,
    sentAt: Date.now(),
    ...(options?.clipKey ? { clipKey: options.clipKey } : {}),
    ...(options?.textKey ? { textKey: options.textKey } : {})
  };

  if (!isFirebaseConfigured) {
    mutateLocalDb((draft) => {
      const room = draft.rooms[roomCode];
      if (!room) return;
      room.lastTaunt = payload;
      room.updatedAt = Date.now();
    });
    return;
  }

  await set(ref(db, `rooms/${roomCode}/lastTaunt`), payload);
}

