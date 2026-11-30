import { useEffect } from "react";
import { BookOpen, X } from "lucide-react";
import type { GameLanguage } from "../utils/graphicsSettings";
import { getTranslations } from "../utils/i18n";

interface RulesModalProps {
  open: boolean;
  gameLanguage: GameLanguage;
  onClose: () => void;
}

export function RulesModal({ open, gameLanguage, onClose }: RulesModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const t = getTranslations(gameLanguage);

  return (
    <div
      dir={gameLanguage === "ar" ? "rtl" : "ltr"}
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
              {t.rulesTitle}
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
            <h3 className="font-semibold text-[#F7F2E7] mb-1">{t.rule1Title}</h3>
            <p>{t.rule1Body}</p>
          </div>

          <div>
            <h3 className="font-semibold text-[#F7F2E7] mb-1">{t.rule2Title}</h3>
            <p>{t.rule2Body}</p>
          </div>

          <div>
            <h3 className="font-semibold text-[#F7F2E7] mb-1">{t.rule3Title}</h3>
            <p>{t.rule3Body}</p>
            <ul className="list-disc ps-5 mt-2 space-y-1 text-[#B5A998]">
              <li>{t.rule3Li1}</li>
              <li>{t.rule3Li2}</li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-[#F7F2E7] mb-1">{t.rule4Title}</h3>
            <p>{t.rule4Body}</p>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-white/10 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#D4A34A] hover:bg-[#E2B45E] text-[#14100C] text-sm font-semibold transition-colors cursor-pointer"
          >
            {t.gotIt}
          </button>
        </div>
      </div>
    </div>
  );
}
