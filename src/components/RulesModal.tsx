import { useEffect } from "react";
import { BookOpen, X } from "lucide-react";

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export function RulesModal({ open, onClose }: RulesModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-[#171311] border border-[#D4A34A]/25 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-[#D4A34A] shrink-0" />
            <h2 id="rules-modal-title" className="font-display text-xl font-bold text-[#F7F2E7]">
              How to Play Bluff Table
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="p-2 rounded-lg text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5 text-sm text-[#CFC4B5] leading-relaxed">
          <div>
            <h3 className="font-semibold text-[#F7F2E7] mb-1">01. The 20-Card Deck</h3>
            <p>
              Every round uses a freshly shuffled 20-card deck: 6 Kings, 6 Queens, 6 Aces, and 2
              Wild Jokers. Each surviving player is dealt 5 cards, and a Round Target Card (King,
              Queen, or Ace) is declared for the table.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#F7F2E7] mb-1">02. Play Honest or Bluff</h3>
            <p>
              On your 20-second turn, select 1 to 3 cards from your hand and play them face-down to
              the center pile, claiming they all match the Table Target Card. Wild Jokers always
              count as valid matches.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#F7F2E7] mb-1">03. Calling Liar</h3>
            <p>
              When the previous player places cards down, you can either play your own cards or hit{" "}
              <strong className="text-[#F87171]">CALL LIAR!</strong> to flip their cards face-up:
            </p>
            <ul className="list-disc pl-5 mt-2 space-y-1 text-[#B5A998]">
              <li>
                If <strong className="text-[#F7F2E7]">any</strong> revealed card does not match the
                Target Card (and is not a Wild Joker), the accused liar picks up{" "}
                <strong className="text-[#F7F2E7]">all cards</strong> from the center pile!
              </li>
              <li>
                If <strong className="text-[#F7F2E7]">every</strong> revealed card is valid, the
                challenger was wrong and picks up <strong className="text-[#F7F2E7]">all cards</strong>{" "}
                from the center pile.
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-[#F7F2E7] mb-1">04. Empty-Hand Win &amp; Points</h3>
            <p>
              Empty your hand—and survive any final &ldquo;CALL LIAR!&rdquo; challenge—to finish
              and lock in your rank (1st, 2nd, 3rd). Play continues until 1 player remains with
              cards. 1st place earns{" "}
              <span className="font-mono-tabular text-[#F1C974]">+100</span> points and +1 Win;
              remaining players lose <span className="font-mono-tabular text-[#FCA5A5]">-25</span>{" "}
              points (minimum 0) and record +1 Loss.
            </p>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#D4A34A] hover:bg-[#E2B45E] text-[#14100C] text-sm font-semibold transition-colors cursor-pointer"
          >
            Got It
          </button>
        </div>
      </div>
    </div>
  );
}
