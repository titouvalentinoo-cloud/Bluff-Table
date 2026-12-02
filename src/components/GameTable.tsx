import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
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
  Sliders,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
  AlertTriangle
} from "lucide-react";
import {
  addBotToSeat,
  advanceAfterReveal,
  buryFourOfAKind,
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
import type {
  Card,
  RoomState,
  SeatId,
  TargetRank,
  TauntClipKey,
  TauntTextKey,
  UserProfile
} from "../types/game";
import {
  SEAT_AVATAR_URLS,
  countOtherPlayersWithCards,
  decideBotAction,
  findFourOfAKindRanks,
  formatOrdinalRank,
  getOccupiedSeats,
  getRankFullName,
  pickRandomTargetRank
} from "../utils/deck";
import type { GraphicsSettings } from "../utils/graphicsSettings";
import {
  formatBuryBannerText,
  formatBuryButtonLabel,
  formatRankLocalized,
  getRankClaimLabel,
  getTranslations
} from "../utils/i18n";
import { soundEngine } from "../utils/sound";
import { BluffTableScene } from "./table3d/BluffTableScene";

interface GameTableProps {
  roomCode: string;
  profile: UserProfile;
  muted: boolean;
  graphicsSettings: GraphicsSettings;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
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
  graphicsSettings,
  onToggleMute,
  onOpenRules,
  onOpenSettings,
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
  const botTimerRef = useRef<number | null>(null);
  const timeoutGuardRef = useRef<string | null>(null);
  const lastPhaseSoundRef = useRef<string>("");
  const lastTauntSeenRef = useRef<number>(0);
  const lastPlaySpeechRef = useRef<number>(0);
  const lastRevealSpeechRef = useRef<number>(0);
  const speechTimerRef = useRef<number | null>(null);
  const lastBurySeenRef = useRef<number>(0);
  const [activeBuryBanner, setActiveBuryBanner] = useState<string | null>(null);
  const [postPlayTauntOpen, setPostPlayTauntOpen] = useState(false);

  const lang = graphicsSettings.gameLanguage;
  const isRtl = lang === "ar";
  const t = getTranslations(lang);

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
        const challenge = room.challengeResult;
        const callerAvatar =
          challenge?.callerAvatar ??
          (challenge ? SEAT_AVATAR_URLS[challenge.challengerSeatId] : undefined);
        soundEngine.playLiarVoice(graphicsSettings.voiceLanguage, {
          gender: challenge?.callerGender,
          avatarUrl: callerAvatar,
          variant: challenge?.callerVariant
        });
        const strikeTimer = window.setTimeout(() => soundEngine.playStrike(), 320);
        return () => window.clearTimeout(strikeTimer);
      } else if (room.phase === "finished") {
        soundEngine.playVictory();
      } else if (room.phase === "playing" && room.tablePileCount > 0) {
        soundEngine.playCardSnap();
      }
    }
  }, [
    room?.matchId,
    room?.roundNumber,
    room?.phase,
    room?.tablePileCount,
    graphicsSettings.voiceLanguage
  ]);

  // Sync incoming Emote/Taunt bubbles + Voice Clips from Firebase RTDB
  useEffect(() => {
    const taunt = room?.lastTaunt;
    if (!taunt || taunt.sentAt === lastTauntSeenRef.current) return;
    if (Date.now() - taunt.sentAt > 5000) return;
    lastTauntSeenRef.current = taunt.sentAt;
    const resolvedText =
      taunt.textKey === "notLying"
        ? t.tauntNotLying
        : taunt.textKey === "definitelyLying"
          ? t.tauntDefinitelyLying
          : taunt.text;

    if (taunt.clipKey) {
      soundEngine.playVoiceClip(taunt.clipKey, graphicsSettings.voiceLanguage, resolvedText);
    } else {
      soundEngine.playTaunt();
    }

    setActiveTaunt({
      seatId: taunt.seatId,
      playerName: taunt.playerName,
      text: resolvedText
    });
    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => {
      setActiveTaunt(null);
      speechTimerRef.current = null;
    }, 2500);
  }, [
    room?.lastTaunt?.sentAt,
    graphicsSettings.voiceLanguage,
    t.tauntNotLying,
    t.tauntDefinitelyLying
  ]);

  // Compact speech bubble when any character plays cards or calls "Liar!" (auto-fades in 2.5s)
  useEffect(() => {
    const play = room?.lastPlay;
    if (!play || room?.phase !== "playing" || play.playedAt === lastPlaySpeechRef.current) return;
    if (Date.now() - play.playedAt > 5000) return;
    lastPlaySpeechRef.current = play.playedAt;
    const count = play.claimedCount ?? play.count;
    const label = getRankClaimLabel(play.claimedRank, count, lang);
    setActiveTaunt({
      seatId: play.seatId,
      playerName: play.playerName,
      text: `${count} ${label}!`
    });
    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => {
      setActiveTaunt(null);
      speechTimerRef.current = null;
    }, 2500);
  }, [room?.lastPlay?.playedAt, room?.phase, lang]);

  useEffect(() => {
    const challenge = room?.challengeResult;
    if (
      room?.phase !== "reveal" ||
      !challenge ||
      challenge.resolvedAt === lastRevealSpeechRef.current
    ) {
      return;
    }
    if (Date.now() - challenge.resolvedAt > 5000) return;
    lastRevealSpeechRef.current = challenge.resolvedAt;
    setActiveTaunt({
      seatId: challenge.challengerSeatId,
      playerName: challenge.challengerName,
      text: t.callLiar
    });
    if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => {
      setActiveTaunt(null);
      speechTimerRef.current = null;
    }, 2500);
  }, [room?.phase, room?.challengeResult?.resolvedAt, t.callLiar]);

  // Brief status toast + voice clip whenever any player or bot buries a 4-of-a-kind set
  useEffect(() => {
    const bury = room?.lastBury;
    if (!bury || bury.buriedAt === lastBurySeenRef.current) return;
    if (Date.now() - bury.buriedAt > 5000) return;
    lastBurySeenRef.current = bury.buriedAt;
    soundEngine.playCardSnap();
    soundEngine.playVoiceClip("bury", graphicsSettings.voiceLanguage);
    setActiveBuryBanner(formatBuryBannerText(bury.playerName, bury.rank, lang));
    const timer = window.setTimeout(() => {
      setActiveBuryBanner(null);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [room?.lastBury?.buriedAt, lang, graphicsSettings.voiceLanguage]);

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

  const buryableRanks = useMemo(() => findFourOfAKindRanks(myHand), [myHand]);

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

  // Smart Bot AI Turn Execution (Host authoritative, 4000ms thinking delay)
  useEffect(() => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }

    if (!room || room.phase !== "playing") {
      botTurnGuardRef.current = null;
      return;
    }

    if (!isHost || room.turnSeatId === null) {
      return;
    }

    const activeSeat = room.seats[String(room.turnSeatId)];
    if (!activeSeat || !activeSeat.isBot || activeSeat.eliminated || activeSeat.finishRank) return;

    const turnKey = `${room.matchId}_${room.roundNumber}_${room.turnSeatId}_${room.tablePileCount}_${room.buriedPileCount ?? 0}`;
    if (botTurnGuardRef.current === turnKey) return;

    const capturedRoomCode = room.roomCode;
    const capturedSeatId = activeSeat.seatId;
    const capturedHand = room.hands[String(capturedSeatId)] ?? [];
    const capturedOthers = countOtherPlayersWithCards(room.seats, room.hands, capturedSeatId);
    const capturedLastPlay = room.lastPlay;
    const capturedPileCount = room.tablePileCount ?? 0;
    const capturedActiveRoundRank = room.activeRoundRank ?? null;
    const capturedLastPlayerCards = capturedLastPlay
      ? (room.seats[String(capturedLastPlay.seatId)]?.cardCount ?? 1)
      : 1;

    botTimerRef.current = window.setTimeout(async () => {
      botTimerRef.current = null;
      if (botTurnGuardRef.current === turnKey) return;
      botTurnGuardRef.current = turnKey;

      // Auto-bury any 4-of-a-kind set at the start of the bot's turn
      const botBuryRanks = findFourOfAKindRanks(capturedHand);
      if (botBuryRanks.length > 0) {
        try {
          await buryFourOfAKind(capturedRoomCode, capturedSeatId, botBuryRanks[0]);
        } catch {
          botTurnGuardRef.current = null;
        }
        return;
      }

      const decision = decideBotAction(
        capturedHand,
        capturedLastPlay,
        capturedOthers,
        capturedPileCount,
        capturedLastPlayerCards,
        capturedActiveRoundRank
      );

      try {
        if (decision.type === "liar") {
          await callLiar(capturedRoomCode, capturedSeatId);
        } else if (decision.cardIds.length > 0) {
          await playCardsFaceDown(
            capturedRoomCode,
            capturedSeatId,
            decision.cardIds,
            decision.claimedRank
          );
          if (Math.random() < 0.45) {
            const isTruthTaunt = Math.random() < 0.55;
            const textKey: TauntTextKey = isTruthTaunt ? "notLying" : "definitelyLying";
            const clipKey: TauntClipKey = isTruthTaunt
              ? Math.random() < 0.5
                ? "truth-1"
                : "truth-2"
              : Math.random() < 0.5
                ? "bluff-1"
                : "bluff-2";
            const text = isTruthTaunt ? t.tauntNotLying : t.tauntDefinitelyLying;
            window.setTimeout(() => {
              sendRoomTaunt(capturedRoomCode, capturedSeatId, activeSeat.username, text, {
                clipKey,
                textKey
              }).catch(() => {});
            }, 650);
          }
        } else if (capturedLastPlay) {
          await callLiar(capturedRoomCode, capturedSeatId);
        }
      } catch {
        botTurnGuardRef.current = null;
      }
    }, 4000);

    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [
    room?.matchId,
    room?.phase,
    room?.roundNumber,
    room?.turnSeatId,
    room?.tablePileCount,
    room?.buriedPileCount,
    room?.activeRoundRank,
    room?.roomCode,
    isHost
  ]);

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

    const turnKey = `timeout_${room.matchId}_${room.roundNumber}_${room.turnSeatId}_${room.tablePileCount}_${room.buriedPileCount ?? 0}`;
    if (timeoutGuardRef.current === turnKey) return;
    timeoutGuardRef.current = turnKey;

    const hand = room.hands[String(activeSeat.seatId)] ?? [];
    const others = countOtherPlayersWithCards(room.seats, room.hands, activeSeat.seatId);

    (async () => {
      try {
        if (room.lastPlay && (hand.length === 0 || others === 0)) {
          await callLiar(room.roomCode, activeSeat.seatId);
        } else if (hand.length > 0) {
          const chosen = hand[0];
          const autoRank: TargetRank =
            room.activeRoundRank ??
            (chosen.rank === "JOKER" ? pickRandomTargetRank() : chosen.rank);
          await playCardsFaceDown(room.roomCode, activeSeat.seatId, [chosen.id], autoRank);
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

  async function handlePlaySelected(claimedRank: TargetRank) {
    if (!room || !mySeat || !isMyTurn || selectedIds.length === 0 || actionBusy) return;
    setActionBusy(true);
    setError(null);
    setInspectCards(false);
    setPlayAnimTrigger((v) => v + 1);
    soundEngine.playCardSnap();
    try {
      await playCardsFaceDown(room.roomCode, mySeat.seatId, selectedIds, claimedRank);
      setSelectedIds([]);
      setPostPlayTauntOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not play cards.");
    } finally {
      setActionBusy(false);
    }
  }

  // Auto-hide the 4-second post-play quick taunt buttons when time expires or phase changes
  useEffect(() => {
    if (!postPlayTauntOpen) return;
    if (!room || room.phase !== "playing" || !room.lastPlay || room.lastPlay.seatId !== mySeat?.seatId) {
      setPostPlayTauntOpen(false);
      return;
    }
    const timer = window.setTimeout(() => setPostPlayTauntOpen(false), 4000);
    return () => window.clearTimeout(timer);
  }, [postPlayTauntOpen, room?.phase, room?.lastPlay?.playedAt, mySeat?.seatId]);

  async function handlePostPlayTaunt(textKey: TauntTextKey) {
    if (!room || !mySeat) return;
    setPostPlayTauntOpen(false);
    const clipKey: TauntClipKey =
      textKey === "notLying"
        ? Math.random() < 0.5
          ? "truth-1"
          : "truth-2"
        : Math.random() < 0.5
          ? "bluff-1"
          : "bluff-2";
    const text = textKey === "notLying" ? t.tauntNotLying : t.tauntDefinitelyLying;
    await sendRoomTaunt(room.roomCode, mySeat.seatId, mySeat.username, text, {
      clipKey,
      textKey
    }).catch(() => {});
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

  async function handleBuryFour(rank: TargetRank) {
    if (!room || !mySeat || !isMyTurn || actionBusy) return;
    setActionBusy(true);
    setError(null);
    setInspectCards(false);
    soundEngine.playCardSnap();
    try {
      await buryFourOfAKind(room.roomCode, mySeat.seatId, rank);
      setSelectedIds([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not bury cards.");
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

  // Smooth free-look head-turn drag handlers (active only in Free Look mode)
  useEffect(() => {
    if (graphicsSettings.cameraMode !== "free") {
      dragRef.current.active = false;
      setLookOffset({ yaw: 0, pitch: 0 });
    }
  }, [graphicsSettings.cameraMode]);

  function handleViewportPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (graphicsSettings.cameraMode !== "free") return;
    if ((e.target as HTMLElement).closest("button, [data-hud-interactive='true']")) return;
    dragRef.current = { active: true, x: e.clientX, y: e.clientY };
  }

  function handleViewportPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (graphicsSettings.cameraMode !== "free" || !dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    dragRef.current.x = e.clientX;
    dragRef.current.y = e.clientY;

    if (inspectCards && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
      setInspectCards(false);
    }

    setLookOffset((prev) => ({
      yaw: Math.max(-0.78, Math.min(0.78, prev.yaw + dx * 0.0042)),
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
        graphicsSettings={graphicsSettings}
      />

      {/* ==================================================================== */}
      {/* TOP HUD BAR: TOP-LEFT TABLE HEADER · TOP-CENTER CARDS · TOP-RIGHT    */}
      {/* ==================================================================== */}
      <header
        dir={isRtl ? "rtl" : "ltr"}
        className="pointer-events-none absolute top-0 inset-x-0 z-20 px-4 sm:px-6 pt-4 flex items-start justify-between gap-4"
      >
        {/* Top-Left: Room Code in Lobby only (clean empty corner during match) */}
        <div className="pointer-events-auto max-w-[40vw] sm:max-w-md">
          {room.phase === "lobby" && (
            <>
              <p className="font-display text-lg sm:text-xl font-extrabold tracking-wide leading-none text-[#F1C974] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
                {t.room} {room.roomCode}
              </p>
              {mySeat && (
                <p className="mt-0.5 text-xs font-semibold text-[#D4A34A] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] truncate">
                  {t.seatLabel} {mySeat.seatId + 1} · {mySeat.username}
                </p>
              )}
            </>
          )}
        </div>

        {/* Top-Center: Compact Card Count / Finish Badge + Pile Count + Trash + Timer + Mini Claim Icon */}
        <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-3 sm:top-4 z-20 flex items-center justify-center gap-2 max-w-[72vw]">
          <div className="flex items-center gap-2 sm:gap-3 px-3 sm:px-3.5 py-1.5 rounded-full bg-[#120E0C]/85 border border-[#D4A34A]/30 shadow-xl whitespace-nowrap">
            <div className="flex items-center gap-1.5" aria-label="Your hand status">
              {mySeat?.finishRank ? (
                <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#86EFAC]">
                  {formatRankLocalized(mySeat.finishRank, lang)}
                </span>
              ) : (
                <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#F7F2E7]">
                  {myHand.length} {myHand.length === 1 ? t.cardSingular : t.cardPlural}
                </span>
              )}
            </div>
            {room.phase === "playing" && (
              <>
                <span aria-hidden="true" className="text-[#5C5147]">
                  ·
                </span>
                <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-[#C7BCAE]">
                  {t.pileLabel}: {room.tablePileCount ?? 0}
                </span>
                <span aria-hidden="true" className="text-[#5C5147]">
                  ·
                </span>
                <span className="font-mono-tabular text-xs sm:text-sm font-semibold text-[#86EFAC]">
                  {t.trashLabel}: {room.buriedPileCount ?? 0}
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

          {room.phase === "playing" &&
            room.lastPlay &&
            mySeat &&
            room.lastPlay.seatId === mySeat.seatId && (
              <div
                className="min-w-[34px] h-[34px] px-1.5 rounded-lg bg-[#FAF8F2] border border-[#1A1512] shadow-lg flex items-center justify-center gap-0.5 select-none shrink-0"
                aria-label={`Your active claim: ${room.lastPlay.claimedCount ?? room.lastPlay.count} ${room.lastPlay.claimedRank}`}
              >
                <span className="font-mono-tabular text-xs sm:text-sm font-black leading-none text-[#111111]">
                  {room.lastPlay.claimedCount ?? room.lastPlay.count}
                </span>
                <span className="font-display text-xs sm:text-sm font-black leading-none text-[#DC2626]">
                  {room.lastPlay.claimedRank}
                </span>
              </div>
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
            <div
              dir={isRtl ? "rtl" : "ltr"}
              className="absolute right-0 mt-2.5 w-52 rounded-xl bg-[#161210] border border-[#D4A34A]/30 shadow-2xl py-1.5 text-sm text-[#F5EFE6]"
            >
              <button
                type="button"
                onClick={() => {
                  handleCopyCode();
                  setSettingsOpen(false);
                }}
                className={`w-full px-4 py-2.5 hover:bg-white/5 flex items-center justify-between gap-2 cursor-pointer ${
                  isRtl ? "text-right" : "text-left"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Copy className="w-4 h-4 text-[#D4A34A]" />
                  <span>{t.copyCode}</span>
                </span>
                <span className="font-mono-tabular text-xs font-bold text-[#F1C974]">
                  {copied ? t.copied : room.roomCode}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenSettings();
                  setSettingsOpen(false);
                }}
                className={`w-full px-4 py-2.5 hover:bg-white/5 flex items-center gap-2.5 cursor-pointer ${
                  isRtl ? "text-right" : "text-left"
                }`}
              >
                <Sliders className="w-4 h-4 text-[#D4A34A]" />
                <span>{t.graphicsAndFps}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenRules();
                  setSettingsOpen(false);
                }}
                className={`w-full px-4 py-2.5 hover:bg-white/5 flex items-center gap-2.5 cursor-pointer ${
                  isRtl ? "text-right" : "text-left"
                }`}
              >
                <BookOpen className="w-4 h-4 text-[#D4A34A]" />
                <span>{t.gameRules}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleMute();
                  setSettingsOpen(false);
                }}
                className={`w-full px-4 py-2.5 hover:bg-white/5 flex items-center gap-2.5 cursor-pointer ${
                  isRtl ? "text-right" : "text-left"
                }`}
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-[#A69A8A]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#D4A34A]" />
                )}
                <span>{muted ? t.soundOff : t.soundOn}</span>
              </button>
              <div className="my-1 border-t border-white/10" />
              <button
                type="button"
                onClick={handleLeave}
                className={`w-full px-4 py-2.5 hover:bg-[#451414]/60 text-[#FCA5A5] flex items-center gap-2.5 cursor-pointer ${
                  isRtl ? "text-right" : "text-left"
                }`}
              >
                <LogOut className="w-4 h-4" />
                <span>{t.leaveRoom}</span>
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

        {/* 4-of-a-Kind Bury Status Toast */}
        {activeBuryBanner && (
          <div
            dir={isRtl ? "rtl" : "ltr"}
            className="px-4 py-1.5 rounded-xl bg-[#143322]/92 border border-[#4ADE80]/55 text-[#DCFCE7] text-xs sm:text-sm font-bold shadow-xl flex items-center gap-2"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#86EFAC] shrink-0" />
            <span>{activeBuryBanner}</span>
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
            dir={isRtl ? "rtl" : "ltr"}
            className={`max-w-md px-5 py-3 rounded-xl border shadow-2xl ${
              room.challengeResult.wasBluff
                ? "bg-[#3B1010]/92 border-[#EF4444]/75 text-[#FEE2E2]"
                : "bg-[#261B0D]/92 border-[#D4A34A]/75 text-[#FEF3C7]"
            }`}
          >
            <p className="font-display text-base sm:text-xl font-extrabold tracking-wide">
              {room.challengeResult.wasBluff
                ? `${t.liarCaught} ${room.challengeResult.accusedName.toUpperCase()} ${t.bluffedSuffix}`
                : `${t.truthReveal} ${room.challengeResult.accusedName.toUpperCase()} ${t.toldTruthSuffix}`}
            </p>
            <p className="mt-1 text-xs sm:text-sm opacity-95">
              {room.challengeResult.loserName} {t.picksUp}{" "}
              <span className="font-mono-tabular font-bold">
                {room.challengeResult.pickedUpCount}{" "}
                {room.challengeResult.pickedUpCount === 1 ? t.cardSingular : t.cardPlural}
              </span>{" "}
              {t.fromPile}
              {room.challengeResult.accusedFinishedRank
                ? ` · ${room.challengeResult.accusedName} ${t.finishes} ${formatRankLocalized(room.challengeResult.accusedFinishedRank, lang)}!`
                : ` · ${t.continuingPlay}`}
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
          dir={isRtl ? "rtl" : "ltr"}
          className="absolute bottom-24 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,600px)] rounded-2xl bg-[#14100E]/92 border border-[#D4A34A]/30 p-4 shadow-2xl space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-display text-sm sm:text-base font-bold text-[#F7F2E7]">
                {t.seatPlayers} · {t.room}{" "}
                <span className="font-mono-tabular text-[#F1C974] tracking-widest">
                  {room.roomCode}
                </span>
              </p>
              <p className="text-xs text-[#A69A8A]">
                {occupiedSeats.length}/4 {t.seatedCount} ·{" "}
                {occupiedSeats.filter((s) => s.ready).length} {t.readyCount}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="px-3 py-1.5 rounded-lg bg-[#241D18] hover:bg-[#312821] border border-[#D4A34A]/30 text-xs font-semibold text-[#F1C974] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#86EFAC]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? t.copiedCode : t.copyCode}</span>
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
                    <span>
                      {t.seatLabel} {seatId + 1}
                    </span>
                    {s && (
                      <span className={s.ready ? "text-[#86EFAC]" : "text-[#F1C974]"}>
                        {s.ready ? t.ready : t.wait}
                      </span>
                    )}
                  </div>
                  {s ? (
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[#F7F2E7] truncate">
                        {s.username}
                        {isMine ? ` ${t.youTag}` : ""}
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
                        {t.sitHere}
                      </button>
                      {isHost && (
                        <button
                          type="button"
                          onClick={() => handleAddBot(seatId)}
                          className="w-full py-1 px-2 rounded-lg bg-[#2B231C] hover:bg-[#3A2F25] border border-[#D4A34A]/35 text-[11px] font-semibold text-[#F1C974] flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          <Bot className="w-3 h-3 shrink-0" />
                          <span>{t.addAiBot}</span>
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
                <span>{mySeat.ready ? t.ready : t.markReady}</span>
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
                <span>{t.startMatch}</span>
              </button>
            ) : (
              <span className="text-xs text-[#A69A8A]">{t.waitingForHost}</span>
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
            <span className="text-[9px] font-bold tracking-wide leading-none mt-0.5">{t.taunt}</span>
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* BOTTOM-RIGHT HUD: LOOK/CARDS BUTTON + PLAY CARDS & RED CALL LIAR!    */}
      {/* ==================================================================== */}
      <div
        data-hud-interactive="true"
        dir={isRtl ? "rtl" : "ltr"}
        className="absolute bottom-5 right-4 sm:right-6 z-20 flex flex-col items-end gap-2.5"
      >
        {/* Status hint right above controls */}
        {room.phase === "playing" && mySeat && (
          <div className="px-3 py-1 rounded-lg bg-[#120E0C]/85 border border-white/12 text-[11px] sm:text-xs font-medium text-[#E5DDD0]">
            {mySeat.finishRank ? (
              <span className="text-[#86EFAC] font-semibold">
                {t.finishedSpectating} ({formatRankLocalized(mySeat.finishRank, lang)})
              </span>
            ) : isMyTurn ? (
              mustCallLiar ? (
                <span className="text-[#F87171] font-bold">{t.mustCallLiarHint}</span>
              ) : (
                <span>
                  <strong className="text-[#F1C974]">{t.yourTurnHint}</strong> ({selectedIds.length}/3)
                  {room.activeRoundRank && (
                    <>
                      {" "}
                      · {t.roundLockedLabel}{" "}
                      <strong className="text-[#FCA5A5]">
                        {getRankClaimLabel(room.activeRoundRank, 2, lang)}
                      </strong>
                    </>
                  )}
                </span>
              )
            ) : (
              <span>
                {room.turnSeatId !== null && room.seats[String(room.turnSeatId)]?.isBot ? (
                  <>
                    <strong className="text-[#F1C974]">
                      {room.seats[String(room.turnSeatId)]?.username}
                    </strong>{" "}
                    {t.isThinking}
                  </>
                ) : (
                  <>
                    {t.waitingFor}{" "}
                    <strong className="text-[#F1C974]">
                      {room.turnSeatId !== null
                        ? room.seats[String(room.turnSeatId)]?.username
                        : "..."}
                    </strong>
                  </>
                )}
              </span>
            )}
          </div>
        )}

        {/* Post-Play Quick Mind-Game Taunt Buttons (~4s window after playing cards) */}
        {room.phase === "playing" &&
          postPlayTauntOpen &&
          mySeat &&
          room.lastPlay?.seatId === mySeat.seatId && (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handlePostPlayTaunt("notLying")}
                className="px-3.5 py-2 rounded-full bg-[#1E293B]/95 hover:bg-[#334155] border border-[#93C5FD]/45 text-[#E0F2FE] font-bold text-xs shadow-lg transition-transform active:scale-95 whitespace-nowrap cursor-pointer touch-manipulation"
              >
                &ldquo;{t.tauntNotLying}&rdquo;
              </button>
              <button
                type="button"
                onClick={() => handlePostPlayTaunt("definitelyLying")}
                className="px-3.5 py-2 rounded-full bg-[#451414]/95 hover:bg-[#5C1B1B] border border-[#FCA5A5]/45 text-[#FEE2E2] font-bold text-xs shadow-lg transition-transform active:scale-95 whitespace-nowrap cursor-pointer touch-manipulation"
              >
                &ldquo;{t.tauntDefinitelyLying}&rdquo;
              </button>
            </div>
          )}

        {/* Bury 4-of-a-Kind Action Button(s) (when holding 4 matching A/K/Q on your turn) */}
        {room.phase === "playing" && isMyTurn && buryableRanks.length > 0 && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {buryableRanks.map((rank) => (
              <button
                key={`bury-${rank}`}
                type="button"
                onClick={() => handleBuryFour(rank)}
                disabled={actionBusy}
                className="px-4 py-2.5 rounded-full bg-[#194A32] hover:bg-[#1F5C3E] disabled:opacity-40 text-[#DCFCE7] border border-[#4ADE80]/50 font-extrabold text-xs tracking-wide shadow-[0_6px_22px_rgba(22,163,74,0.35)] flex items-center gap-1.5 transition-transform active:scale-95 whitespace-nowrap cursor-pointer touch-manipulation"
              >
                <Trash2 className="w-3.5 h-3.5 text-[#86EFAC] shrink-0" />
                <span>{formatBuryButtonLabel(rank, lang)}</span>
              </button>
            ))}
          </div>
        )}

        {/* Claim / Play Buttons (when 1-3 cards selected on your turn) */}
        {room.phase === "playing" && isMyTurn && !mustCallLiar && selectedIds.length >= 1 && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {room.activeRoundRank ? (
              <button
                type="button"
                onClick={() => handlePlaySelected(room.activeRoundRank!)}
                disabled={actionBusy}
                className="px-5 py-2.5 rounded-full bg-[#D4A34A] hover:bg-[#E5B85C] disabled:opacity-40 text-[#14100C] font-extrabold text-xs tracking-wide shadow-[0_6px_22px_rgba(212,163,74,0.45)] transition-transform active:scale-95 whitespace-nowrap cursor-pointer touch-manipulation"
              >
                {t.playLockedPrefix} · {selectedIds.length}{" "}
                {getRankClaimLabel(room.activeRoundRank, selectedIds.length, lang)}
              </button>
            ) : (
              (
                [
                  { rank: "A", label: t.claimAce },
                  { rank: "K", label: t.claimKing },
                  { rank: "Q", label: t.claimQueen }
                ] as const
              ).map(({ rank, label }) => (
                <button
                  key={rank}
                  type="button"
                  onClick={() => handlePlaySelected(rank)}
                  disabled={actionBusy}
                  className="px-4 py-2.5 rounded-full bg-[#D4A34A] hover:bg-[#E5B85C] disabled:opacity-40 text-[#14100C] font-extrabold text-xs tracking-wide shadow-[0_6px_22px_rgba(212,163,74,0.45)] transition-transform active:scale-95 whitespace-nowrap cursor-pointer touch-manipulation"
                >
                  {label} · {selectedIds.length} {getRankClaimLabel(rank, selectedIds.length, lang)}
                </button>
              ))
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
                  <span>{t.callLiar}</span>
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
              {inspectCards ? t.cardsBtn : t.look}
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
          dir={isRtl ? "rtl" : "ltr"}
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
                {t.finalStandings}
              </p>
              <h2
                id="victory-overlay-title"
                className="font-display text-3xl font-bold text-[#F7F2E7]"
              >
                {winnerSeat ? `${winnerSeat.username} ${t.winsFirstPlace}` : t.matchOver}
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
                          {formatRankLocalized(rank, lang)}
                        </span>
                        {isChamp ? (
                          <Crown className="w-4 h-4 text-[#F1C974] shrink-0" />
                        ) : (
                          <Skull className="w-4 h-4 text-[#8E8172] shrink-0" />
                        )}
                        <span className="font-medium text-[#F7F2E7] truncate">
                          {seat.username}
                          {seat.uid === profile.uid && (
                            <span className="text-[#D4A34A] font-normal mx-1.5">{t.youTag}</span>
                          )}
                        </span>
                      </div>

                      <div className="font-mono-tabular text-xs sm:text-sm shrink-0">
                        {seat.isBot ? (
                          <span className="text-[#8E8172]">{t.aiBotLabel}</span>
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
                    <span>{t.playAgain}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToTableLobby}
                    className="px-5 py-3 rounded-xl bg-[#26201B] hover:bg-[#332A23] border border-white/15 text-[#F7F2E7] font-medium text-sm transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {t.tableLobby}
                  </button>
                </>
              ) : (
                <p className="w-full text-center text-xs text-[#A69A8A]">
                  {t.waitingForHost}
                </p>
              )}

              <button
                type="button"
                onClick={handleLeave}
                className="px-5 py-3 rounded-xl border border-white/15 hover:border-white/30 text-[#CFC4B5] hover:text-white font-medium text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                {t.mainLobby}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
