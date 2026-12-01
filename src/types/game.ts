export type TargetRank = "K" | "Q" | "A";
export type CardRank = TargetRank | "JOKER";
export type CardSuit = "spades" | "hearts" | "diamonds" | "clubs" | "wild";

export interface Card {
  id: string;
  rank: CardRank;
  suit: CardSuit;
}

export interface UserProfile {
  uid: string;
  username: string;
  points: number;
  wins: number;
  losses: number;
  isGuest?: boolean;
}

export type SeatId = 0 | 1 | 2 | 3;
export type CharacterGender = "female" | "male";
export type VoiceVariant = "A" | "B";

export interface SeatPlayer {
  seatId: SeatId;
  uid: string;
  username: string;
  points: number;
  isBot: boolean;
  ready: boolean;
  strikes: number;
  eliminated: boolean;
  finishRank?: number | null;
  cardCount: number;
}

export interface LastPlay {
  seatId: SeatId;
  playerName: string;
  count: number;
  claimedCount?: number;
  cards: Card[];
  claimedRank: TargetRank;
  playedAt: number;
}

export interface ChallengeResult {
  challengerSeatId: SeatId;
  challengerName: string;
  callerGender?: CharacterGender;
  callerAvatar?: string;
  callerVariant?: VoiceVariant;
  accusedSeatId: SeatId;
  accusedName: string;
  cards: Card[];
  targetRank: TargetRank;
  wasBluff: boolean;
  loserSeatId: SeatId;
  loserName: string;
  pickedUpCount: number;
  accusedFinishedRank?: number | null;
  newStrikes: number;
  eliminated: boolean;
  resolvedAt: number;
}

export type RoomPhase = "lobby" | "playing" | "reveal" | "finished";

export type TauntClipKey = "truth-1" | "truth-2" | "bluff-1" | "bluff-2";
export type TauntTextKey = "notLying" | "definitelyLying";

export interface RoomTaunt {
  seatId: SeatId;
  playerName: string;
  text: string;
  clipKey?: TauntClipKey;
  textKey?: TauntTextKey;
  sentAt: number;
}

export interface BuriedEvent {
  seatId: SeatId;
  playerName: string;
  rank: TargetRank;
  count: number;
  buriedAt: number;
}

export interface RoomState {
  roomCode: string;
  hostUid: string;
  phase: RoomPhase;
  roundNumber: number;
  targetRank: TargetRank | null;
  activeRoundRank?: TargetRank | null;
  turnSeatId: SeatId | null;
  turnDeadline: number | null;
  tablePile?: Card[];
  tablePileCount: number;
  buriedPile?: Card[];
  buriedPileCount?: number;
  lastBury?: BuriedEvent | null;
  finishOrder?: SeatId[];
  lastPlay: LastPlay | null;
  challengeResult: ChallengeResult | null;
  lastTaunt?: RoomTaunt | null;
  winnerSeatId: SeatId | null;
  pointsSettledMatchId: string | null;
  matchId: string;
  seats: Record<string, SeatPlayer | null>;
  hands: Record<string, Card[] | null>;
  updatedAt: number;
}

export interface LeaderboardEntry {
  uid: string;
  username: string;
  points: number;
  wins: number;
  losses: number;
}
