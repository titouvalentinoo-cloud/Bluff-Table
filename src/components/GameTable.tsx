import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Check,
  Clock,
  Copy,
  Crown,
  Eye,
  Flame,
  LogOut,
  MessageSquare,
  Play,
  RotateCcw,
  Settings,
  Skull,
  Trophy,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import {
  addBotToSeat,
  advanceAfterReveal,
  callLiar,
  leaveRoom,
  playCardsFaceDown,
  removeBotFromSeat,
  resetRoomToLobby,
  sendRoomTaunt,
  startMatch,
  subscribeToRoom,
  switchSeat,
  toggleSeatReady
} from "../services/gameService";
import type { Card, RoomState, SeatId, UserProfile } from "../types/game";
import {
  countOtherPlayersWithCards,
  decideBotAction,
  formatOrdinalRank,
  getOccupiedSeats,
  getRankFullName,
  getTableTitle,
  isCardValidForTarget
} from "../utils/deck";
import { soundEngine } from "../utils/sound";
import { BluffTableScene } from "./table3d/BluffTableScene";

interface GameTableProps {
  roomCode: string;
  profile: UserProfile;
  muted: boolean;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onExitRoom: () => void;
}

const QUICK_TAUNTS = [
  "You're bluffing!",
  "Nice try, liar.",
  "All honest here.",
  "Sweating yet?"
];

export function GameTable({
  roomCode,
  profile,
  muted,
  onToggleMute,
  onOpenRules,
  onExitRoom
}: GameTableProps) {
  const [room, setRoom] = useState<RoomState | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 3D Camera & Mobile HUD interactive states
  const [zoomLevel, setZoomLevel] = useState<1 | 2>(1);
  const [inspectCards, setInspectCards] = useState(false);
  const [lookOffset, setLookOffset] = useState({ yaw: 0, pitch: 0 });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tauntMenuOpen, setTauntMenuOpen] = useState(false);
  const [playAnimTrigger, setPlayAnimTrigger] = useState(0);
  const [slamAnimTrigger, setSlamAnimTrigger] = useState(0);

  // Floating center claim banner visibility
  const [claimBanner, setClaimBanner] = useState<{ text: string; key: number } | null>(null);
  const [activeTaunt, setActiveTaunt] = useState<{
    seatId: SeatId;
    playerName: string;
    text: string;
  } | null>(null);

  // Drag-to-look pointer tracking
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0
  });

  const botTurnGuardRef = useRef<string | null>(null);
  const timeoutGuardRef = useRef<string | null>(null);
  const lastPhaseSoundRef = useRef<string>("");
  const lastClaimSeenRef = useRef<number>(0);
  const lastTauntSeenRef = useRef<number>(0);

  // Subscribe to real-time Firebase RTDB room updates
  useEffect(() => {
    setLoading(true);
    const unsub = subscribeToRoom(roomCode, (nextRoom) => {
      setRoom(nextRoom);
      setLoading(false);
    });
    return unsub;
  }, [roomCode]);

  // 20-second turn countdown clock
  useEffect(() => {
    if (!room || room.phase !== "playing" || !room.turnDeadline) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [room?.phase, room?.turnDeadline]);

  // Clear selected cards whenever round/turn/phase changes
  useEffect(() => {
    setSelectedIds([]);
  }, [room?.roundNumber, room?.turnSeatId, room?.phase]);

  // Sound feedback & floating claim overlay on plays / reveals / victory
  useEffect(() => {
    if (!room) return;
    const key = `${room.matchId}_${room.roundNumber}_${room.phase}_${room.tablePileCount}`;
    if (key !== lastPhaseSoundRef.current) {
      lastPhaseSoundRef.current = key;
      if (room.phase === "reveal") {
        soundEngine.playTableSlam();
        soundEngine.playCallLiar();
        const strikeTimer = window.setTimeout(() => soundEngine.playStrike(), 320);
        return () => window.clearTimeout(strikeTimer);
      } else if (room.phase === "finished") {
        soundEngine.playVictory();
      } else if (room.phase === "playing" && room.tablePileCount > 0) {
        soundEngine.playCardSnap();
      }
    }
  }, [room?.matchId, room?.roundNumber, room?.phase, room?.tablePileCount]);

  // Show floating bold white center claim text whenever a fresh play happens
  useEffect(() => {
    if (!room?.lastPlay || room.phase !== "playing") {
      setClaimBanner(null);
      return;
    }
    if (room.lastPlay.playedAt === lastClaimSeenRef.current) return;
    lastClaimSeenRef.current = room.lastPlay.playedAt;

    const rankWord = getRankFullName(room.lastPlay.claimedRank).toUpperCase();
    const plural = room.lastPlay.count > 1 ? "S" : "";
    setClaimBanner({
      text: `${room.lastPlay.playerName.toUpperCase()} CLAIMS ${room.lastPlay.count} × ${rankWord}${plural}`,
      key: room.lastPlay.playedAt
    });

    const t = window.setTimeout(() => {
      setClaimBanner((curr) => (curr?.key === room.lastPlay?.playedAt ? null : curr));
    }, 3400);
    return () => window.clearTimeout(t);
  }, [room?.lastPlay?.playedAt, room?.phase]);

  // Sync incoming Emote/Taunt bubbles from Firebase RTDB
  useEffect(() => {
    const taunt = room?.lastTaunt;
    if (!taunt || taunt.sentAt === lastTauntSeenRef.current) return;
    if (Date.now() - taunt.sentAt > 5000) return;
    lastTauntSeenRef.current = taunt.sentAt;
    soundEngine.playTaunt();
    setActiveTaunt({
      seatId: taunt.seatId,
      playerName: taunt.playerName,
      text: taunt.text
    });
    const timer = window.setTimeout(() => {
      setActiveTaunt(null);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [room?.lastTaunt?.sentAt]);

  const occupiedSeats = useMemo(() => getOccupiedSeats(room?.seats), [room?.seats]);
  const mySeat = useMemo(
    () => occupiedSeats.find((s) => s.uid === profile.uid) ?? null,
    [occupiedSeats, profile.uid]
  );
  const isHost = room?.hostUid === profile.uid;
  const myHand: Card[] = useMemo(() => {
    if (!room || !mySeat) return [];
    return room.hands[String(mySeat.seatId)] ?? [];
  }, [room, mySeat]);

  const isMyTurn =
    room?.phase === "playing" &&
    mySeat !== null &&
    !mySeat.eliminated &&
    room.turnSeatId === mySeat.seatId;

  const secondsLeft = useMemo(() => {
    if (!room?.turnDeadline || room.phase !== "playing") return 20;
    return Math.max(0, Math.ceil((room.turnDeadline - now) / 1000));
  }, [room?.turnDeadline, room?.phase, now]);

  const otherPlayersHaveCards = useMemo(() => {
    if (!room || room.turnSeatId === null) return 0;
    return countOtherPlayersWithCards(room.seats, room.hands, room.turnSeatId);
  }, [room]);

  const mustCallLiar =
    isMyTurn && room?.lastPlay !== null && (myHand.length === 0 || otherPlayersHaveCards === 0);

  // Rotate seats relative to viewer so viewer is always at Bottom (6 o'clock)
  const seatLayout = useMemo(() => {
    const base = mySeat ? mySeat.seatId : 0;
    return {
      bottom: base as SeatId,
      left: ((base + 1) % 4) as SeatId,
      top: ((base + 2) % 4) as SeatId,
      right: ((base + 3) % 4) as SeatId
    };
  }, [mySeat]);

  // Smart Bot AI Turn Execution (Host authoritative, 1.5s delay)
  useEffect(() => {
    if (!room || !isHost || room.phase !== "playing" || room.turnSeatId === null || !room.targetRank) {
      return;
    }
    const activeSeat = room.seats[String(room.turnSeatId)];
    if (!activeSeat || !activeSeat.isBot || activeSeat.eliminated) return;

    const turnKey = `${room.matchId}_${room.roundNumber}_${room.turnSeatId}_${room.tablePileCount}`;
    if (botTurnGuardRef.current === turnKey) return;

    const timer = window.setTimeout(async () => {
      if (botTurnGuardRef.current === turnKey) return;
      botTurnGuardRef.current = turnKey;
      const botHand = room.hands[String(activeSeat.seatId)] ?? [];
      const others = countOtherPlayersWithCards(room.seats, room.hands, activeSeat.seatId);
      const lastPlayerCards = room.lastPlay
        ? (room.seats[String(room.lastPlay.seatId)]?.cardCount ?? 1)
        : 1;
      const decision = decideBotAction(
        botHand,
        room.lastPlay,
        room.targetRank!,
        others,
        room.tablePileCount ?? 0,
        lastPlayerCards
      );

      try {
        if (decision.type === "liar") {
          await callLiar(room.roomCode, activeSeat.seatId);
        } else if (decision.cardIds.length > 0) {
          await playCardsFaceDown(room.roomCode, activeSeat.seatId, decision.cardIds);
        } else if (room.lastPlay) {
          await callLiar(room.roomCode, activeSeat.seatId);
        }
      } catch {
        botTurnGuardRef.current = null;
      }
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [room, isHost]);

  // 20-Second Turn Timer Expiration Auto-Action
  useEffect(() => {
    if (!room || room.phase !== "playing" || room.turnSeatId === null || !room.turnDeadline) {
      return;
    }
    const activeSeat = room.seats[String(room.turnSeatId)];
    if (!activeSeat || activeSeat.isBot) return;

    const overdueMs = now - room.turnDeadline;
    const shouldAct =
      (activeSeat.uid === profile.uid && overdueMs >= 0) ||
      (isHost && overdueMs >= 2000);

    if (!shouldAct) return;

    const turnKey = `timeout_${room.matchId}_${room.roundNumber}_${room.turnSeatId}_${room.tablePileCount}`;
    if (timeoutGuardRef.current === turnKey) return;
    timeoutGuardRef.current = turnKey;

    const hand = room.hands[String(activeSeat.seatId)] ?? [];
    const others = countOtherPlayersWithCards(room.seats, room.hands, activeSeat.seatId);

    (async () => {
      try {
        if (room.lastPlay && (hand.length === 0 || others === 0)) {
          await callLiar(room.roomCode, activeSeat.seatId);
        } else if (hand.length > 0) {
          const validCard = room.targetRank
            ? hand.find((c) => isCardValidForTarget(c, room.targetRank!))
            : undefined;
          const chosen = validCard ?? hand[0];
          await playCardsFaceDown(room.roomCode, activeSeat.seatId, [chosen.id]);
        }
      } catch {
        timeoutGuardRef.current = null;
      }
    })();
  }, [room, now, profile.uid, isHost]);

  // Auto-advance after 3-second Challenge Reveal Banner
  useEffect(() => {
    if (!room || room.phase !== "reveal" || !room.challengeResult) return;
    const delay = isHost ? 3200 : 4400;
    const roundToAdvance = room.roundNumber;
    const timer = window.setTimeout(() => {
      advanceAfterReveal(room.roomCode, roundToAdvance).catch(() => {});
    }, delay);
    return () => window.clearTimeout(timer);
  }, [room?.phase, room?.roundNumber, room?.challengeResult?.resolvedAt, room?.roomCode, isHost]);

  function handleCardToggle(cardId: string) {
    if (!isMyTurn || mustCallLiar || room?.phase !== "playing") return;
    soundEngine.playCardSelect();
    setSelectedIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= 3) return prev;
      return [...prev, cardId];
    });
  }

  async function handlePlaySelected() {
    if (!room || !mySeat || !isMyTurn || selectedIds.length === 0 || actionBusy) return;
    setActionBusy(true);
    setError(null);
    setInspectCards(false);
    setPlayAnimTrigger((v) => v + 1);
    soundEngine.playCardSnap();
    try {
      await playCardsFaceDown(room.roomCode, mySeat.seatId, selectedIds);
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not play cards.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCallLiar() {
    if (!room || !mySeat || !isMyTurn || !room.lastPlay || actionBusy) return;
    setActionBusy(true);
    setError(null);
    setInspectCards(false);
    setSlamAnimTrigger((v) => v + 1);
    soundEngine.playTableSlam();
    try {
      await callLiar(room.roomCode, mySeat.seatId);
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not call liar.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSendTaunt(text: string) {
    if (!room || !mySeat) return;
    setTauntMenuOpen(false);
    await sendRoomTaunt(room.roomCode, mySeat.seatId, mySeat.username, text).catch(() => {});
  }

  async function handleStartMatch() {
    if (!room || !isHost || actionBusy) return;
    setActionBusy(true);
    setError(null);
    try {
      await startMatch(room.roomCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start match.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleToggleReady() {
    if (!room || !mySeat || actionBusy) return;
    setActionBusy(true);
    try {
      await toggleSeatReady(room.roomCode, mySeat.seatId, !mySeat.ready);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleAddBot(seatId: SeatId) {
    if (!room || !isHost) return;
    await addBotToSeat(room.roomCode, seatId);
  }

  async function handleRemoveBot(seatId: SeatId) {
    if (!room || !isHost) return;
    await removeBotFromSeat(room.roomCode, seatId);
  }

  async function handleSwitchSeat(seatId: SeatId) {
    if (!room || room.phase !== "lobby") return;
    setError(null);
    try {
      await switchSeat(room.roomCode, profile.uid, seatId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not switch seat.");
    }
  }

  async function handleLeave() {
    await leaveRoom(roomCode, profile.uid);
    onExitRoom();
  }

  async function handlePlayAgain() {
    if (!room || !isHost) return;
    setActionBusy(true);
    try {
      await startMatch(room.roomCode);
    } finally {
      setActionBusy(false);
    }
  }

  async function handleBackToTableLobby() {
    if (!room || !isHost) return;
    await resetRoomToLobby(room.roomCode);
  }

  function handleCopyCode() {
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  // Smooth free-look head-turn drag handlers
  function handleViewportPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button, [data-hud-interactive='true']")) return;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
  }

  function handleViewportPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;

    if (inspectCards && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
      setInspectCards(false);
    }

    setLookOffset((prev) => ({
      yaw: Math.max(-0.78, Math.min(0.78, prev.yaw - dx * 0.0042)),
      pitch: Math.max(-0.34, Math.min(0.28, prev.pitch - dy * 0.0034))
    }));
  }

  function handleViewportPointerUp() {
    dragRef.current.active = false;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0D0B0A] text-[#F5EFE6] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-2xl font-bold text-[#F1C974]">Bluff Table</p>
          <p className="text-xs text-[#A69A8A]">Pulling up a chair at Room {roomCode}...</p>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="min-h-screen bg-[#0D0B0A] text-[#F5EFE6] flex flex-col items-center justify-center gap-4 px-6 text-center">
        <h2 className="font-display text-2xl font-bold">Room Closed</h2>
        <p className="text-sm text-[#A69A8A] max-w-md">
          This table is no longer active. Return to the lobby to create or join another room.
        </p>
        <button
          type="button"
          onClick={onExitRoom}
          className="px-5 py-2.5 rounded-xl bg-[#D4A34A] text-[#14100C] font-semibold text-sm cursor-pointer"
        >
          Back to Lobby
        </button>
      </div>
    );
  }

  const allReady = occupiedSeats.length >= 2 && occupiedSeats.every((s) => s.ready);
  const canStart = isHost && room.phase === "lobby" && allReady;
  const winnerSeat =
    room.winnerSeatId !== null ? room.seats[String(room.winnerSeatId)] ?? null : null;

  const latestClaimSubtitle = room.lastPlay
    ? `${room.lastPlay.playerName} claims ${room.lastPlay.count} × ${getRankFullName(room.lastPlay.claimedRank).toUpperCase()}${room.lastPlay.count > 1 ? "S" : ""}`
    : room.phase === "lobby"
      ? `Room ${room.roomCode} · ${occupiedSeats.length}/4 seated`
      : room.turnSeatId !== null
        ? `${room.seats[String(room.turnSeatId)]?.username ?? "Player"} to lead`
        : "Drag screen to look around";

  return (
    <div
      className="relative w-full h-screen overflow-hidden bg-[#0A0807] text-[#F7F2E7] select-none touch-none"
      onPointerDown={handleViewportPointerDown}
      onPointerMove={handleViewportPointerMove}
      onPointerUp={handleViewportPointerUp}
      onPointerCancel={handleViewportPointerUp}
      onPointerLeave={handleViewportPointerUp}
    >
      {/* ==================================================================== */}
      {/* FULL-SCREEN FIRST-PERSON 3D PUB VIEWPORT                             */}
      {/* ==================================================================== */}
      <BluffTableScene
        room={room}
        mySeat={mySeat}
        myHand={myHand}
        selectedIds={selectedIds}
        canSelectCards={Boolean(isMyTurn && !mustCallLiar && room.phase === "playing")}
        onToggleCard={handleCardToggle}
        seatLayout={seatLayout}
        secondsLeft={secondsLeft}
        lookOffset={lookOffset}
        zoomLevel={zoomLevel}
        inspectCards={inspectCards}
        playAnimTrigger={playAnimTrigger}
        slamAnimTrigger={slamAnimTrigger}
        activeTaunt={activeTaunt ? { seatId: activeTaunt.seatId, text: activeTaunt.text } : null}
      />

      {/* ==================================================================== */}
      {/* TOP HUD BAR: TOP-LEFT TABLE HEADER · TOP-CENTER STRIKES · TOP-RIGHT  */}
      {/* ==================================================================== */}
      <header className="pointer-events-none absolute top-0 inset-x-0 z-20 px-4 sm:px-6 pt-4 flex items-start justify-between gap-4">
        {/* Top-Left: Bold Condensed Gold/White Table Header + Latest Claim Subtitle */}
        <div className="pointer-events-auto max-w-[54vw] sm:max-w-md">
          <h1 className="font-display text-xl sm:text-3xl font-extrabold tracking-wide leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
            {room.phase === "lobby" ? (
              <span className="text-[#F1C974]">ROOM {room.roomCode}</span>
            ) : (
              <>
                <span className="text-[#F1C974]">
                  {getTableTitle(room.targetRank).split(" ")[0]}
                </span>{" "}
                <span className="text-white">TABLE</span>
              </>
            )}
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm font-semibold text-[#E5DDD0] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] truncate">
            {latestClaimSubtitle}
          </p>
          {mySeat && (
            <p className="mt-0.5 text-[11px] font-medium text-[#D4A34A] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] truncate">
              Seat {mySeat.seatId + 1} · {mySeat.username}
            </p>
          )}
        </div>

        {/* Top-Center: Compact Card Count / Finish Badge + Pile Count + Turn Timer */}
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-4 flex items-center gap-3 px-3.5 py-1.5 rounded-full bg-[#120E0C]/85 border border-[#D4A34A]/30 shadow-xl">
          <div className="flex items-center gap-1.5" aria-label="Your hand status">
            {mySeat?.finishRank ? (
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#86EFAC]">
                {formatOrdinalRank(mySeat.finishRank)} Place
              </span>
            ) : (
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#F7F2E7]">
                {myHand.length} {myHand.length === 1 ? "Card" : "Cards"}
              </span>
            )}
          </div>
          {room.phase === "playing" && (
            <>
              <span aria-hidden="true" className="text-[#5C5147]">
                ·
              </span>
              <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-[#C7BCAE]">
                Pile: {room.tablePileCount ?? 0}
              </span>
              <span aria-hidden="true" className="text-[#5C5147]">
                ·
              </span>
              <div
                className={`flex items-center gap-1 font-mono-tabular text-xs sm:text-sm font-bold ${
                  secondsLeft <= 5 ? "text-[#F87171]" : "text-[#F1C974]"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{secondsLeft}s</span>
              </div>
            </>
          )}
        </div>

        {/* Top-Right: Clean Circular White Gear/Settings Button */}
        <div className="pointer-events-auto relative" data-hud-interactive="true">
          <button
            type="button"
            onClick={() => {
              setSettingsOpen((v) => !v);
              setTauntMenuOpen(false);
            }}
            aria-label="Open table settings"
            aria-expanded={settingsOpen}
            className="w-11 h-11 rounded-full bg-white hover:bg-[#F3ECE0] text-[#14100C] flex items-center justify-center shadow-[0_6px_20px_rgba(0,0,0,0.65)] transition-transform active:scale-95 cursor-pointer"
          >
            {settingsOpen ? <X className="w-5 h-5" /> : <Settings className="w-5 h-5" />}
          </button>

          {settingsOpen && (
            <div className="absolute right-0 mt-2.5 w-52 rounded-xl bg-[#161210] border border-[#D4A34A]/30 shadow-2xl py-1.5 text-sm text-[#F5EFE6]">
              <button
                type="button"
                onClick={() => {
                  handleCopyCode();
                  setSettingsOpen(false);
                }}
                className="w-full px-4 py-2.5 text-left hover:bg-white/5 flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <Copy className="w-4 h-4 text-[#D4A34A]" />
                  <span>Copy Code</span>
                </span>
                <span className="font-mono-tabular text-xs font-bold text-[#F1C974]">
                  {copied ? "Copied" : room.roomCode}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenRules();
                  setSettingsOpen(false);
                }}
                className="w-full px-4 py-2.5 text-left hover:bg-white/5 flex items-center gap-2.5 cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-[#D4A34A]" />
                <span>Game Rules</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleMute();
                  setSettingsOpen(false);
                }}
                className="w-full px-4 py-2.5 text-left hover:bg-white/5 flex items-center gap-2.5 cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-[#A69A8A]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#D4A34A]" />
                )}
                <span>{muted ? "Sound: Off" : "Sound: On"}</span>
              </button>
              <div className="my-1 border-t border-white/10" />
              <button
                type="button"
                onClick={handleLeave}
                className="w-full px-4 py-2.5 text-left hover:bg-[#451414]/60 text-[#FCA5A5] flex items-center gap-2.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Leave Room</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ==================================================================== */}
      {/* FLOATING CENTER TABLE OVERLAY (CLAIMS, REVEAL VERDICT, OWN TAUNT)    */}
      {/* ==================================================================== */}
      <div className="pointer-events-none absolute inset-x-0 top-[21%] sm:top-[22%] z-20 flex flex-col items-center px-4 gap-3 text-center">
        {error && (
          <div
            role="alert"
            className="pointer-events-auto flex items-center gap-2 px-4 py-2 rounded-xl bg-[#451414]/95 border border-[#EF4444]/60 text-xs sm:text-sm text-[#FCA5A5] shadow-xl"
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Bold Floating Claim Callout Directly Over Center Pile */}
        {room.phase === "playing" && claimBanner && (
          <div className="px-5 py-2 rounded-xl bg-[#0D0B0A]/75 border border-white/15 shadow-2xl">
            <p className="font-display text-lg sm:text-2xl font-extrabold tracking-wider text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
              {claimBanner.text}
            </p>
          </div>
        )}

        {/* Viewer's Own Sent Taunt Bubble */}
        {activeTaunt && mySeat && activeTaunt.seatId === mySeat.seatId && (
          <div className="px-4 py-1.5 rounded-xl bg-[#F7F2E7] text-[#14100C] text-xs sm:text-sm font-bold shadow-xl border border-[#D4A34A]">
            You: &ldquo;{activeTaunt.text}&rdquo;
          </div>
        )}

        {/* Dramatic Call Liar Verdict Banner Above Flipping 3D Cards */}
        {room.phase === "reveal" && room.challengeResult && (
          <div
            className={`max-w-md px-5 py-3 rounded-xl border shadow-2xl ${
              room.challengeResult.wasBluff
                ? "bg-[#3B1010]/92 border-[#EF4444]/75 text-[#FEE2E2]"
                : "bg-[#261B0D]/92 border-[#D4A34A]/75 text-[#FEF3C7]"
            }`}
          >
            <p className="font-display text-base sm:text-xl font-extrabold tracking-wide">
              {room.challengeResult.wasBluff
                ? `LIAR CAUGHT! ${room.challengeResult.accusedName.toUpperCase()} BLUFFED`
                : `CLEAN PLAY! ${room.challengeResult.accusedName.toUpperCase()} TOLD THE TRUTH`}
            </p>
            <p className="mt-1 text-xs sm:text-sm opacity-95">
              {room.challengeResult.loserName} picks up{" "}
              <span className="font-mono-tabular font-bold">
                {room.challengeResult.pickedUpCount}{" "}
                {room.challengeResult.pickedUpCount === 1 ? "card" : "cards"}
              </span>{" "}
              from the pile
              {room.challengeResult.accusedFinishedRank
                ? ` · ${room.challengeResult.accusedName} finishes ${formatOrdinalRank(room.challengeResult.accusedFinishedRank)}!`
                : " · Continuing play..."}
            </p>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* LOBBY PHASE DOCK (SEAT BOTS, READY UP, START MATCH INSIDE 3D PUB)    */}
      {/* ==================================================================== */}
      {room.phase === "lobby" && (
        <div
          data-hud-interactive="true"
          className="absolute bottom-24 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,600px)] rounded-2xl bg-[#14100E]/92 border border-[#D4A34A]/30 p-4 shadow-2xl space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-display text-sm sm:text-base font-bold text-[#F7F2E7]">
                Seat Players · Room{" "}
                <span className="font-mono-tabular text-[#F1C974] tracking-widest">
                  {room.roomCode}
                </span>
              </p>
              <p className="text-xs text-[#A69A8A]">
                {occupiedSeats.length}/4 seated · {occupiedSeats.filter((s) => s.ready).length}{" "}
                ready
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="px-3 py-1.5 rounded-lg bg-[#241D18] hover:bg-[#312821] border border-[#D4A34A]/30 text-xs font-semibold text-[#F1C974] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#86EFAC]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? "Copied Code" : "Copy Code"}</span>
            </button>
          </div>

          {/* All 4 Seats (0–3): Switch Open Seat or Add AI Bot */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {([0, 1, 2, 3] as SeatId[]).map((seatId) => {
              const s = room.seats[String(seatId)];
              const isMine = mySeat?.seatId === seatId;
              return (
                <div
                  key={seatId}
                  className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 ${
                    isMine
                      ? "bg-[#261E16] border-[#D4A34A]/60"
                      : "bg-[#1D1814] border-white/10"
                  }`}
                >
                  <div className="text-[11px] text-[#9C8F7F] flex items-center justify-between">
                    <span>Seat {seatId + 1}</span>
                    {s && (
                      <span className={s.ready ? "text-[#86EFAC]" : "text-[#F1C974]"}>
                        {s.ready ? "Ready" : "Wait"}
                      </span>
                    )}
                  </div>
                  {s ? (
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[#F7F2E7] truncate">
                        {s.username}
                        {isMine ? " (You)" : ""}
                      </span>
                      {isHost && s.isBot && (
                        <button
                          type="button"
                          onClick={() => handleRemoveBot(seatId)}
                          aria-label={`Remove ${s.username}`}
                          className="p-1 rounded text-[#9C8F7F] hover:text-[#FCA5A5] cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => handleSwitchSeat(seatId)}
                        className="w-full py-1 px-2 rounded-lg bg-[#25201B] hover:bg-[#322B24] border border-white/15 text-[11px] font-medium text-[#E5DDD0] cursor-pointer whitespace-nowrap"
                      >
                        Sit Here
                      </button>
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => handleAddBot(seatId)}
                          className="w-full py-1 px-2 rounded-lg bg-[#2B231C] hover:bg-[#3A2F25] border border-[#D4A34A]/35 text-[11px] font-semibold text-[#F1C974] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Bot className="w-3 h-3 shrink-0" />
                          <span>Add AI Bot</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Ready + Start Match Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {mySeat && (
              <button
                type="button"
                onClick={handleToggleReady}
                disabled={actionBusy}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  mySeat.ready
                    ? "bg-[#193826] border border-[#4ADE80]/45 text-[#BBF7D0]"
                    : "bg-[#26201B] border border-[#D4A34A]/40 text-[#F7F2E7]"
                }`}
              >
                <Check className="w-4 h-4" />
                <span>{mySeat.ready ? "Ready" : "Mark Ready"}</span>
              </button>
            )}

            {isHost ? (
              <button
                type="button"
                onClick={handleStartMatch}
                disabled={!canStart || actionBusy}
                className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl bg-[#D4A34A] hover:bg-[#E2B45E] disabled:opacity-40 text-[#14100C] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Match</span>
              </button>
            ) : (
              <span className="text-xs text-[#A69A8A]">Waiting for host to start...</span>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* BOTTOM-LEFT HUD: CIRCULAR ZOOM (x1/x2) & EMOTE / TAUNT BUTTONS       */}
      {/* ==================================================================== */}
      <div
        data-hud-interactive="true"
        className="absolute bottom-5 left-4 sm:left-6 z-20 flex items-end gap-3"
      >
        {/* ZOOM (x1 / x2) Circular Button */}
        <button
          type="button"
          onClick={() => {
            setInspectCards(false);
            setZoomLevel((z) => (z === 1 ? 2 : 1));
          }}
          aria-label="Toggle camera zoom"
          className={`w-13 h-13 rounded-full border flex flex-col items-center justify-center shadow-xl transition-colors cursor-pointer ${
            zoomLevel === 2
              ? "bg-[#D4A34A] border-[#F4CE74] text-[#14100C]"
              : "bg-[#14100E]/82 hover:bg-[#221B17]/90 border-white/25 text-white"
          }`}
        >
          {zoomLevel === 2 ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
          <span className="font-mono-tabular text-[10px] font-bold leading-none mt-0.5">
            x{zoomLevel}
          </span>
        </button>

        {/* EMOTE / TAUNT Circular Button + Quick Popover */}
        <div className="relative">
          {tauntMenuOpen && (
            <div className="absolute bottom-16 left-0 w-48 rounded-xl bg-[#161210]/96 border border-[#D4A34A]/35 shadow-2xl p-1.5 space-y-1">
              {QUICK_TAUNTS.map((line) => (
                <button
                  key={line}
                  type="button"
                  onClick={() => handleSendTaunt(line)}
                  className="w-full px-3 py-2 rounded-lg text-left text-xs font-semibold text-[#F5EFE6] hover:bg-[#2B221B] hover:text-[#F1C974] transition-colors cursor-pointer whitespace-nowrap"
                >
                  &ldquo;{line}&rdquo;
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setTauntMenuOpen((v) => !v);
              setSettingsOpen(false);
            }}
            aria-label="Open emote taunts"
            className={`w-13 h-13 rounded-full border flex flex-col items-center justify-center shadow-xl transition-colors cursor-pointer ${
              tauntMenuOpen
                ? "bg-[#D4A34A] border-[#F4CE74] text-[#14100C]"
                : "bg-[#14100E]/82 hover:bg-[#221B17]/90 border-white/25 text-white"
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5">TAUNT</span>
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* BOTTOM-RIGHT HUD: LOOK/CARDS BUTTON + PLAY CARDS & RED CALL LIAR!    */}
      {/* ==================================================================== */}
      <div
        data-hud-interactive="true"
        className="absolute bottom-5 right-4 sm:right-6 z-20 flex flex-col items-end gap-2.5"
      >
        {/* Status hint right above controls */}
        {room.phase === "playing" && mySeat && (
          <div className="px-3 py-1 rounded-lg bg-[#120E0C]/85 border border-white/12 text-[11px] sm:text-xs font-medium text-[#E5DDD0]">
            {mySeat.finishRank ? (
              <span className="text-[#86EFAC] font-semibold">
                Finished {formatOrdinalRank(mySeat.finishRank)} · Spectating
              </span>
            ) : isMyTurn ? (
              mustCallLiar ? (
                <span className="text-[#F87171] font-bold">
                  Last hand on table — CALL LIAR!
                </span>
              ) : (
                <span>
                  <strong className="text-[#F1C974]">Your Turn</strong> · Tap 1–3 cards in your
                  3D hand ({selectedIds.length}/3)
                </span>
              )
            ) : (
              <span>
                Waiting for{" "}
                <strong className="text-[#F1C974]">
                  {room.turnSeatId !== null ? room.seats[String(room.turnSeatId)]?.username : "..."}
                </strong>
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* High-Contrast Turn Action Buttons */}
          {room.phase === "playing" && isMyTurn && (
            <>
              {room.lastPlay && (
                <button
                  type="button"
                  onClick={handleCallLiar}
                  disabled={actionBusy}
                  className="px-5 sm:px-6 py-3.5 rounded-full bg-[#C81E1E] hover:bg-[#DC2626] disabled:opacity-40 text-white font-extrabold text-xs sm:text-sm tracking-wider flex items-center gap-2 shadow-[0_6px_26px_rgba(200,30,30,0.55)] border border-[#FCA5A5]/35 transition-transform active:scale-95 whitespace-nowrap cursor-pointer touch-manipulation"
                >
                  <Flame className="w-4 h-4 shrink-0" />
                  <span>CALL LIAR!</span>
                </button>
              )}

              {!mustCallLiar && (
                <button
                  type="button"
                  onClick={handlePlaySelected}
                  disabled={actionBusy || selectedIds.length < 1 || selectedIds.length > 3}
                  className="px-5 sm:px-6 py-3.5 rounded-full bg-[#D4A34A] hover:bg-[#E5B85C] disabled:opacity-35 text-[#14100C] font-extrabold text-xs sm:text-sm tracking-wide shadow-[0_6px_24px_rgba(212,163,74,0.45)] transition-transform active:scale-95 whitespace-nowrap cursor-pointer touch-manipulation"
                >
                  PLAY CARDS{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
                </button>
              )}
            </>
          )}

          {/* Circular LOOK / CARDS Button */}
          <button
            type="button"
            onClick={() => {
              setZoomLevel(1);
              setInspectCards((v) => {
                const next = !v;
                if (!next) setLookOffset({ yaw: 0, pitch: 0 });
                return next;
              });
            }}
            aria-label="Inspect cards or look around"
            className={`w-13 h-13 rounded-full border flex flex-col items-center justify-center shadow-xl transition-colors cursor-pointer shrink-0 ${
              inspectCards
                ? "bg-[#D4A34A] border-[#F4CE74] text-[#14100C]"
                : "bg-[#14100E]/82 hover:bg-[#221B17]/90 border-white/25 text-white"
            }`}
          >
            <Eye className="w-4 h-4" />
            <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5">
              {inspectCards ? "CARDS" : "LOOK"}
            </span>
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* MATCH VICTORY OVERLAY (WITH INTERSTITIAL AD SLOT)                    */}
      {/* ==================================================================== */}
      {room.phase === "finished" && (
        <div
          data-hud-interactive="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82"
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-overlay-title"
        >
          <div className="w-full max-w-xl bg-[#171311] border border-[#D4A34A]/35 rounded-2xl shadow-2xl p-6 sm:p-8 space-y-6 max-h-[92vh] overflow-y-auto">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#D4A34A]/15 border border-[#D4A34A]/40 flex items-center justify-center">
                <Trophy className="w-7 h-7 text-[#F1C974]" />
              </div>
              <p className="text-xs font-medium tracking-widest text-[#D4A34A]">
                Final Table Standings
              </p>
              <h2
                id="victory-overlay-title"
                className="font-display text-3xl font-bold text-[#F7F2E7]"
              >
                {winnerSeat ? `${winnerSeat.username} Wins 1st Place!` : "Match Over"}
              </h2>
            </div>

            {/* Standings Breakdown (1st, 2nd, 3rd, 4th) */}
            <div className="divide-y divide-white/8 border-y border-white/10">
              {occupiedSeats
                .slice()
                .sort((a, b) => {
                  const rankA = a.finishRank ?? 99;
                  const rankB = b.finishRank ?? 99;
                  if (rankA !== rankB) return rankA - rankB;
                  return a.cardCount - b.cardCount;
                })
                .map((seat, idx) => {
                  const rank = seat.finishRank ?? idx + 1;
                  const isChamp = rank === 1;
                  return (
                    <div
                      key={seat.seatId}
                      className="py-3 flex items-center justify-between gap-4 text-sm"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-mono-tabular text-xs font-bold w-8 shrink-0 ${
                            isChamp ? "text-[#F1C974]" : "text-[#9C8F7F]"
                          }`}
                        >
                          {formatOrdinalRank(rank)}
                        </span>
                        {isChamp ? (
                          <Crown className="w-4 h-4 text-[#F1C974] shrink-0" />
                        ) : (
                          <Skull className="w-4 h-4 text-[#8E8172] shrink-0" />
                        )}
                        <span className="font-medium text-[#F7F2E7] truncate">
                          {seat.username}
                          {seat.uid === profile.uid && (
                            <span className="text-[#D4A34A] font-normal ml-1.5">(You)</span>
                          )}
                        </span>
                      </div>

                      <div className="font-mono-tabular text-xs sm:text-sm shrink-0">
                        {seat.isBot ? (
                          <span className="text-[#8E8172]">AI Bot</span>
                        ) : isChamp ? (
                          <span className="text-[#86EFAC] font-semibold">+100 pts · +1 Win</span>
                        ) : (
                          <span className="text-[#FCA5A5] font-semibold">-25 pts · +1 Loss</span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Monetization Interstitial Ad Container */}
            <aside
              aria-label="Interstitial advertisement container"
              data-ad-slot="match-end-interstitial"
              className="w-full min-h-[110px] rounded-xl border border-dashed border-[#D4A34A]/35 bg-[#110E0C] px-4 py-5 flex flex-col items-center justify-center text-center"
            >
              <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-[#C7BCAE]">
                Interstitial Ad Placeholder (Triggers on Match End)
              </span>
              <span className="text-xs text-[#7D7164] mt-1">
                Insert Google AdSense / AdMob Interstitial Trigger Here
              </span>
            </aside>

            {/* Post-Match Actions */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {isHost ? (
                <>
                  <button
                    type="button"
                    onClick={handlePlayAgain}
                    disabled={actionBusy}
                    className="px-6 py-3 rounded-xl bg-[#D4A34A] hover:bg-[#E2B45E] text-[#14100C] font-bold text-sm flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToTableLobby}
                    className="px-5 py-3 rounded-xl bg-[#26201B] hover:bg-[#332A23] border border-white/15 text-[#F7F2E7] font-medium text-sm transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Table Lobby
                  </button>
                </>
              ) : (
                <p className="w-full text-center text-xs text-[#A69A8A]">
                  Waiting for host to start a rematch, or return to the main lobby.
                </p>
              )}

              <button
                type="button"
                onClick={handleLeave}
                className="px-5 py-3 rounded-xl border border-white/15 hover:border-white/30 text-[#CFC4B5] hover:text-white font-medium text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                Main Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
