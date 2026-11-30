import { Crown, Sparkles } from "lucide-react";
import type { Card, CardSuit } from "../types/game";

const CARD_BACK_SRC = "/src/assets/images/card_back_pattern_1795980717207.jpg";

interface PlayingCardProps {
  card?: Card;
  faceDown?: boolean;
  flippable?: boolean;
  revealed?: boolean;
  selected?: boolean;
  disabled?: boolean;
  size?: "xs" | "sm" | "md" | "lg";
  revealStatus?: "valid" | "liar" | null;
  onClick?: () => void;
  className?: string;
  flipDelayMs?: number;
}

const SIZE_CLASSES: Record<NonNullable<PlayingCardProps["size"]>, string> = {
  xs: "w-10 h-14 rounded-md",
  sm: "w-14 h-20 rounded-lg",
  md: "w-20 h-28 sm:w-24 sm:h-34 rounded-xl",
  lg: "w-24 h-36 sm:w-28 sm:h-40 rounded-xl"
};

function getSuitSymbol(suit: CardSuit): string {
  switch (suit) {
    case "spades":
      return "♠";
    case "hearts":
      return "♥";
    case "diamonds":
      return "♦";
    case "clubs":
      return "♣";
    case "wild":
      return "★";
  }
}

function isRedSuit(suit: CardSuit): boolean {
  return suit === "hearts" || suit === "diamonds";
}

function CardBackSurface({ size }: { size: NonNullable<PlayingCardProps["size"]> }) {
  return (
    <div
      className={`relative w-full h-full overflow-hidden bg-[#1D0C0E] border border-[#D4A34A]/50 shadow-lg select-none ${
        size === "xs" ? "rounded-md" : size === "sm" ? "rounded-lg" : "rounded-xl"
      }`}
    >
      {/* Fallback vintage geometric pattern if image fails */}
      <div
        className="absolute inset-1 rounded-[inherit] border border-[#D4A34A]/40 opacity-80"
        style={{
          backgroundImage:
            "radial-gradient(circle at center, rgba(212,163,74,0.22) 1px, transparent 1px)",
          backgroundSize: "8px 8px"
        }}
      />
      <img
        src={CARD_BACK_SRC}
        alt="Face-down playing card"
        referrerPolicy="no-referrer"
        className="relative z-10 w-full h-full object-cover"
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = "none";
        }}
      />
    </div>
  );
}

function CardFrontSurface({
  card,
  size,
  revealStatus
}: {
  card: Card;
  size: NonNullable<PlayingCardProps["size"]>;
  revealStatus?: "valid" | "liar" | null;
}) {
  const isJoker = card.rank === "JOKER";
  const red = isRedSuit(card.suit);
  const symbol = getSuitSymbol(card.suit);

  const ringClass =
    revealStatus === "liar"
      ? "ring-2 ring-[#EF4444] border-[#EF4444]"
      : revealStatus === "valid"
        ? "ring-2 ring-[#D4A34A] border-[#D4A34A]"
        : isJoker
          ? "border-[#D4A34A]/80"
          : "border-[#D6C9B4]";

  const cornerTextSize =
    size === "xs"
      ? "text-[10px]"
      : size === "sm"
        ? "text-xs"
        : size === "md"
          ? "text-sm sm:text-base"
          : "text-base sm:text-lg";

  const centerTextSize =
    size === "xs"
      ? "text-base"
      : size === "sm"
        ? "text-2xl"
        : size === "md"
          ? "text-3xl sm:text-4xl"
          : "text-4xl sm:text-5xl";

  return (
    <div
      className={`relative w-full h-full overflow-hidden border shadow-xl select-none flex flex-col justify-between p-1.5 sm:p-2 ${
        size === "xs" ? "rounded-md" : size === "sm" ? "rounded-lg" : "rounded-xl"
      } ${
        isJoker
          ? "bg-gradient-to-b from-[#231B16] via-[#17120F] to-[#261C14] text-[#F1C974]"
          : "bg-[#F7F2E7] text-[#1A1512]"
      } ${ringClass}`}
    >
      {/* Top-Left Corner */}
      <div
        className={`flex flex-col items-center leading-none font-bold self-start ${cornerTextSize} ${
          isJoker ? "text-[#F1C974]" : red ? "text-[#B91C1C]" : "text-[#1A1512]"
        }`}
      >
        <span className="font-display">{isJoker ? "J" : card.rank}</span>
        <span className="text-[0.8em] mt-0.5">{symbol}</span>
      </div>

      {/* Center Emblem */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        {isJoker ? (
          <div className="flex flex-col items-center">
            <Sparkles
              className={size === "sm" ? "w-5 h-5 text-[#F1C974]" : "w-7 h-7 sm:w-8 sm:h-8 text-[#F1C974]"}
            />
            {size !== "xs" && (
              <span className="font-display text-[10px] sm:text-xs font-bold tracking-widest text-[#F1C974] mt-1">
                WILD
              </span>
            )}
          </div>
        ) : card.rank === "K" || card.rank === "Q" ? (
          <div
            className={`flex flex-col items-center ${red ? "text-[#B91C1C]" : "text-[#1A1512]"}`}
          >
            <Crown
              className={`${
                size === "sm" ? "w-4 h-4" : "w-5 h-5 sm:w-6 sm:h-6"
              } opacity-85 mb-0.5`}
            />
            <span className={`font-display font-bold leading-none ${centerTextSize}`}>
              {card.rank}
            </span>
          </div>
        ) : (
          <span
            className={`leading-none ${centerTextSize} ${
              red ? "text-[#B91C1C]" : "text-[#1A1512]"
            }`}
          >
            {symbol}
          </span>
        )}
      </div>

      {/* Bottom-Right Corner */}
      <div
        className={`flex flex-col items-center leading-none font-bold self-end rotate-180 ${cornerTextSize} ${
          isJoker ? "text-[#F1C974]" : red ? "text-[#B91C1C]" : "text-[#1A1512]"
        }`}
      >
        <span className="font-display">{isJoker ? "J" : card.rank}</span>
        <span className="text-[0.8em] mt-0.5">{symbol}</span>
      </div>

      {/* Reveal Verdict Stamp */}
      {revealStatus && (
        <div
          className={`absolute inset-x-0 bottom-1.5 flex justify-center pointer-events-none`}
        >
          <span
            className={`px-1.5 py-0.5 text-[10px] font-bold tracking-wider rounded ${
              revealStatus === "liar"
                ? "bg-[#B91C1C] text-white"
                : "bg-[#1A1512]/90 text-[#F1C974]"
            }`}
          >
            {revealStatus === "liar" ? "BLUFF" : "VALID"}
          </span>
        </div>
      )}
    </div>
  );
}

export function PlayingCard({
  card,
  faceDown = false,
  flippable = false,
  revealed = false,
  selected = false,
  disabled = false,
  size = "md",
  revealStatus = null,
  onClick,
  className = "",
  flipDelayMs = 0
}: PlayingCardProps) {
  const sizeClass = SIZE_CLASSES[size];

  if (flippable && card) {
    return (
      <div className={`card-perspective ${sizeClass} ${className}`}>
        <div
          className={`card-inner ${revealed ? "is-flipped" : ""}`}
          style={{ transitionDelay: `${flipDelayMs}ms` }}
        >
          <div className="card-face card-face-back">
            <CardBackSurface size={size} />
          </div>
          <div className="card-face card-face-front">
            <CardFrontSurface card={card} size={size} revealStatus={revealStatus} />
          </div>
        </div>
      </div>
    );
  }

  const interactiveClasses = onClick
    ? `cursor-pointer transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4A34A] ${
        disabled
          ? "opacity-55 cursor-not-allowed"
          : selected
            ? "-translate-y-4 sm:-translate-y-5 ring-2 ring-[#D4A34A] shadow-[0_14px_28px_rgba(212,163,74,0.28)]"
            : "hover:-translate-y-2"
      }`
    : "";

  if (onClick) {
    return (
      <button
        type="button"
        onClick={disabled ? undefined : onClick}
        disabled={disabled}
        aria-pressed={selected}
        aria-label={
          faceDown || !card
            ? "Face-down card"
            : `${card.rank === "JOKER" ? "Wild Joker" : card.rank} of ${card.suit}${selected ? ", selected" : ""}`
        }
        className={`relative ${sizeClass} ${interactiveClasses} ${className}`}
      >
        {faceDown || !card ? (
          <CardBackSurface size={size} />
        ) : (
          <CardFrontSurface card={card} size={size} revealStatus={revealStatus} />
        )}
      </button>
    );
  }

  return (
    <div className={`relative ${sizeClass} ${className}`}>
      {faceDown || !card ? (
        <CardBackSurface size={size} />
      ) : (
        <CardFrontSurface card={card} size={size} revealStatus={revealStatus} />
      )}
    </div>
  );
}
