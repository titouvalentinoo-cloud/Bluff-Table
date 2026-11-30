import type { Card, CardSuit, LastPlay, SeatId, SeatPlayer, TargetRank } from "../types/game";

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
  | { type: "play"; cardIds: string[] };

/**
 * Cheat / Menteur Bot AI Decision Engine:
 * - Always calls LIAR if the previous player just played their final card(s) (0 cards left)
 *   or if no other active players have cards left.
 * - Accounts for center pile size: cautious about false LIAR calls when pile >= 6 cards,
 *   and plays cautiously (1 card) when forced to bluff into a large pile.
 * - Prefers playing matching target/wild cards if held, otherwise bluffs.
 */
export function decideBotAction(
  hand: Card[],
  lastPlay: LastPlay | null,
  targetRank: TargetRank,
  otherPlayersWithCards: number,
  tablePileCount = 0,
  lastPlayPlayerCardCount = 1
): BotDecision {
  if (
    lastPlay &&
    (lastPlayPlayerCardCount === 0 || hand.length === 0 || otherPlayersWithCards === 0)
  ) {
    return { type: "liar" };
  }

  const liarChance = tablePileCount >= 6 ? 0.15 : 0.35;
  if (lastPlay && lastPlay.count >= 2 && Math.random() < liarChance) {
    return { type: "liar" };
  }

  const matching = hand.filter((c) => isCardValidForTarget(c, targetRank));
  const nonMatching = hand.filter((c) => !isCardValidForTarget(c, targetRank));

  if (matching.length > 0) {
    const playCount = matching.length >= 2 && Math.random() < 0.55 ? 2 : 1;
    return {
      type: "play",
      cardIds: matching.slice(0, playCount).map((c) => c.id)
    };
  }

  const pool = nonMatching.length > 0 ? nonMatching : hand;
  // When the center pile is huge, bluff conservatively (1 card)
  const playCount = tablePileCount >= 6 ? 1 : pool.length >= 2 && Math.random() < 0.35 ? 2 : 1;
  return {
    type: "play",
    cardIds: pool.slice(0, Math.min(playCount, pool.length)).map((c) => c.id)
  };
}
