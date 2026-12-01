import type {
  Card,
  CardSuit,
  CharacterGender,
  LastPlay,
  SeatId,
  SeatPlayer,
  TargetRank
} from "../types/game";

export const SEAT_AVATAR_URLS: Record<SeatId, string> = {
  0: "/models/male_character_avatar%203.glb",
  1: "/models/female_character_avatar%201.glb",
  2: "/models/female_character_avatar%202.glb",
  3: "/models/male_character_avatar%202.glb"
};

export function getGenderFromAvatar(avatarUrl: string): CharacterGender {
  return avatarUrl.toLowerCase().includes("female") ? "female" : "male";
}

const TARGET_RANKS: TargetRank[] = ["K", "Q", "A"];
const SUITS: CardSuit[] = ["spades", "hearts", "diamonds", "clubs"];

const BOT_NAMES = [
  "Baron Vance",
  "Duchess Mira",
  "Croupier Kane",
  "Velvet Rook",
  "Sable Quinn",
  "Jackal Reed"
];

/**
 * Creates the exact 20-card Bluff Table deck:
 * 6 Kings ('K'), 6 Queens ('Q'), 6 Aces ('A'), and 2 Wild Jokers ('JOKER').
 */
export function createBluffDeck(): Card[] {
  const deck: Card[] = [];

  for (const rank of TARGET_RANKS) {
    for (let i = 0; i < 6; i++) {
      deck.push({
        id: `${rank}_${i}_${Math.random().toString(36).slice(2, 7)}`,
        rank,
        suit: SUITS[i % SUITS.length]
      });
    }
  }

  for (let i = 0; i < 2; i++) {
    deck.push({
      id: `JOKER_${i}_${Math.random().toString(36).slice(2, 7)}`,
      rank: "JOKER",
      suit: "wild"
    });
  }

  return deck;
}

export function shuffleCards<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pickRandomTargetRank(): TargetRank {
  return TARGET_RANKS[Math.floor(Math.random() * TARGET_RANKS.length)];
}

export function getTableTitle(rank: TargetRank | null): string {
  switch (rank) {
    case "K":
      return "KING'S TABLE";
    case "Q":
      return "QUEEN'S TABLE";
    case "A":
      return "ACE'S TABLE";
    default:
      return "BLUFF TABLE";
  }
}

export function getRankFullName(rank: TargetRank | "JOKER"): string {
  switch (rank) {
    case "K":
      return "King";
    case "Q":
      return "Queen";
    case "A":
      return "Ace";
    case "JOKER":
      return "Wild Joker";
  }
}

export function isCardValidForTarget(card: Card, targetRank: TargetRank): boolean {
  return card.rank === targetRank || card.rank === "JOKER";
}

/**
 * Returns any target ranks ('A', 'K', 'Q') for which the hand contains
 * at least 4 matching cards (Jokers do not count toward 4-of-a-kind sets).
 */
export function findFourOfAKindRanks(hand: Card[]): TargetRank[] {
  const counts: Record<TargetRank, number> = { A: 0, K: 0, Q: 0 };
  for (const card of hand) {
    if (card.rank === "A" || card.rank === "K" || card.rank === "Q") {
      counts[card.rank] += 1;
    }
  }
  return (["A", "K", "Q"] as TargetRank[]).filter((r) => counts[r] >= 4);
}

export function generateRoomCode(): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += letters[Math.floor(Math.random() * letters.length)];
  }
  return code;
}

export function pickBotName(existingNames: string[]): string {
  const lower = new Set(existingNames.map((n) => n.toLowerCase()));
  const available = BOT_NAMES.filter((name) => !lower.has(name.toLowerCase()));
  if (available.length > 0) {
    return available[Math.floor(Math.random() * available.length)];
  }
  return `Tavern Bot ${Math.floor(10 + Math.random() * 89)}`;
}

export function getOccupiedSeats(seats: Record<string, SeatPlayer | null> | undefined): SeatPlayer[] {
  if (!seats) return [];
  const list: SeatPlayer[] = [];
  for (let i = 0; i < 4; i++) {
    const s = seats[String(i)];
    if (s) list.push(s);
  }
  return list;
}

export function formatOrdinalRank(rank: number): string {
  if (rank === 1) return "1st";
  if (rank === 2) return "2nd";
  if (rank === 3) return "3rd";
  return `${rank}th`;
}

export function getAliveSeats(seats: Record<string, SeatPlayer | null> | undefined): SeatPlayer[] {
  return getOccupiedSeats(seats).filter((s) => !s.eliminated && !s.finishRank);
}

export function getNextTurnSeatId(
  seats: Record<string, SeatPlayer | null>,
  hands: Record<string, Card[] | null>,
  fromSeatId: SeatId
): SeatId | null {
  for (let offset = 1; offset <= 4; offset++) {
    const candidate = ((fromSeatId + offset) % 4) as SeatId;
    const seat = seats[String(candidate)];
    const hand = hands[String(candidate)] ?? [];
    if (seat && !seat.eliminated && !seat.finishRank && hand.length > 0) {
      return candidate;
    }
  }
  return null;
}

export function countOtherPlayersWithCards(
  seats: Record<string, SeatPlayer | null>,
  hands: Record<string, Card[] | null>,
  mySeatId: SeatId
): number {
  let count = 0;
  for (let i = 0; i < 4; i++) {
    if (i === mySeatId) continue;
    const seat = seats[String(i)];
    const hand = hands[String(i)] ?? [];
    if (seat && !seat.eliminated && !seat.finishRank && hand.length > 0) {
      count++;
    }
  }
  return count;
}

export type BotDecision =
  | { type: "liar" }
  | { type: "play"; cardIds: string[]; claimedRank: TargetRank };

/**
 * Cheat / Menteur Free-Declaration Bot AI:
 * - Evaluates lastPlay.claimedRank and claimedCount against cards held in its own hand
 *   (6 of each rank + 2 Wild Jokers exist in the 20-card deck).
 * - Always calls LIAR if an opponent just emptied their hand (0 cards left).
 * - On its own turn, either plays 1-3 matching cards (plus Jokers) truthfully declaring
 *   that rank, or bluffs 1-3 cards with a random rank ('A', 'K', 'Q').
 */
export function decideBotAction(
  hand: Card[],
  lastPlay: LastPlay | null,
  otherPlayersWithCards: number,
  tablePileCount = 0,
  lastPlayPlayerCardCount = 1,
  activeRoundRank: TargetRank | null = null
): BotDecision {
  if (
    lastPlay &&
    (lastPlayPlayerCardCount === 0 || hand.length === 0 || otherPlayersWithCards === 0)
  ) {
    return { type: "liar" };
  }

  if (lastPlay) {
    const claimedRank = lastPlay.claimedRank;
    const claimedCount = lastPlay.claimedCount ?? lastPlay.count;
    const myHeldOfClaimed = hand.filter((c) => c.rank === claimedRank).length;

    // 6 copies of each rank in the 20-card deck (plus 2 Wild Jokers)
    if (myHeldOfClaimed + claimedCount > 7) {
      if (Math.random() < 0.9) return { type: "liar" };
    } else if (myHeldOfClaimed + claimedCount > 6 || (myHeldOfClaimed >= 4 && claimedCount >= 2)) {
      if (Math.random() < 0.7) return { type: "liar" };
    } else {
      const baseChance = tablePileCount >= 6 ? 0.14 : 0.28;
      if (claimedCount >= 2 && Math.random() < baseChance) {
        return { type: "liar" };
      }
    }
  }

  const jokers = hand.filter((c) => c.rank === "JOKER");

  // If the round rank is already locked, bot MUST declare activeRoundRank
  if (activeRoundRank !== null) {
    const matching = hand.filter((c) => c.rank === activeRoundRank);
    const truthfulPool = [...matching, ...jokers];
    if (truthfulPool.length > 0 && Math.random() < 0.72) {
      const maxCount = Math.min(3, truthfulPool.length);
      const playCount = maxCount >= 2 && Math.random() < 0.5 ? Math.min(2, maxCount) : 1;
      return {
        type: "play",
        cardIds: truthfulPool.slice(0, playCount).map((c) => c.id),
        claimedRank: activeRoundRank
      };
    }

    const nonMatching = hand.filter((c) => c.rank !== activeRoundRank && c.rank !== "JOKER");
    const bluffPool = nonMatching.length > 0 ? nonMatching : hand;
    const maxBluff = Math.min(3, bluffPool.length);
    const bluffCount =
      tablePileCount >= 6 ? 1 : maxBluff >= 2 && Math.random() < 0.35 ? 2 : 1;
    return {
      type: "play",
      cardIds: bluffPool.slice(0, Math.min(bluffCount, bluffPool.length)).map((c) => c.id),
      claimedRank: activeRoundRank
    };
  }

  // Start of a new round (activeRoundRank === null): choose best truthful rank or bluff
  const rankGroups = TARGET_RANKS.map((rank) => ({
    rank,
    cards: hand.filter((c) => c.rank === rank)
  })).filter((g) => g.cards.length > 0);

  rankGroups.sort((a, b) => b.cards.length - a.cards.length);

  // Truthfully play 1-3 matching cards (+ Jokers) ~70% of the time if available
  if (rankGroups.length > 0 && Math.random() < 0.7) {
    const best = rankGroups[0];
    const pool = [...best.cards, ...jokers];
    const maxCount = Math.min(3, pool.length);
    const playCount = maxCount >= 2 && Math.random() < 0.55 ? Math.min(2, maxCount) : 1;
    return {
      type: "play",
      cardIds: pool.slice(0, playCount).map((c) => c.id),
      claimedRank: best.rank
    };
  }

  // Bluff: play 1-3 cards and declare a random rank ('A', 'K', or 'Q')
  const bluffRank = pickRandomTargetRank();
  const nonMatching = hand.filter((c) => c.rank !== bluffRank && c.rank !== "JOKER");
  const bluffPool = nonMatching.length > 0 ? nonMatching : hand;
  const maxBluff = Math.min(3, bluffPool.length);
  const bluffCount =
    tablePileCount >= 6 ? 1 : maxBluff >= 2 && Math.random() < 0.35 ? 2 : 1;

  return {
    type: "play",
    cardIds: bluffPool.slice(0, Math.min(bluffCount, bluffPool.length)).map((c) => c.id),
    claimedRank: bluffRank
  };
}
