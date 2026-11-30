import { useEffect, useState } from "react";
import { RefreshCw, Trophy, X } from "lucide-react";
import { fetchLeaderboard } from "../services/gameService";
import type { LeaderboardEntry } from "../types/game";
import type { GameLanguage } from "../utils/graphicsSettings";
import { getTranslations } from "../utils/i18n";

interface LeaderboardModalProps {
  open: boolean;
  currentUid: string;
  gameLanguage: GameLanguage;
  onClose: () => void;
}

export function LeaderboardModal({
  open,
  currentUid,
  gameLanguage,
  onClose
}: LeaderboardModalProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadBoard() {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchLeaderboard();
      setEntries(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load leaderboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    loadBoard();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const t = getTranslations(gameLanguage);
  const isRtl = gameLanguage === "ar";

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="leaderboard-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl bg-[#171311] border border-[#D4A34A]/25 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-[#D4A34A] shrink-0" />
            <h2 id="leaderboard-title" className="font-display text-xl font-bold text-[#F7F2E7]">
              {t.top20Title}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadBoard}
              disabled={loading}
              aria-label="Refresh leaderboard"
              className="p-2 rounded-lg text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close leaderboard"
              className="p-2 rounded-lg text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-6 py-4">
          {loading && entries.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#9C8F7F]">{t.loadingStandings}</div>
          ) : error ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm text-[#FCA5A5]">{error}</p>
              <button
                type="button"
                onClick={loadBoard}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-[#26201B] text-[#F7F2E7] hover:bg-[#332A23] transition-colors cursor-pointer"
              >
                {t.tryAgain}
              </button>
            </div>
          ) : entries.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#9C8F7F]">{t.noRankedPlayers}</div>
          ) : (
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-xs font-medium text-[#9C8F7F]">
                  <th className="py-3 pe-3 w-14 text-start">{t.colRank}</th>
                  <th className="py-3 px-3 text-start">{t.colPlayer}</th>
                  <th className="py-3 px-3 text-end">{t.colRecord}</th>
                  <th className="py-3 ps-3 text-end">{t.colPoints}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {entries.map((entry, idx) => {
                  const isMe = entry.uid === currentUid;
                  const rank = idx + 1;
                  return (
                    <tr
                      key={entry.uid}
                      className={isMe ? "bg-[#D4A34A]/10" : "hover:bg-white/[0.02]"}
                    >
                      <td className="py-3 pe-3 font-mono-tabular font-semibold">
                        <span
                          className={
                            rank === 1
                              ? "text-[#F1C974]"
                              : rank === 2
                                ? "text-[#D4D4D8]"
                                : rank === 3
                                  ? "text-[#CD8B5B]"
                                  : "text-[#8E8172]"
                          }
                        >
                          #{rank}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium text-[#F7F2E7]">
                        <span>{entry.username}</span>
                        {isMe && (
                          <span className="ms-2 text-xs font-normal text-[#D4A34A]">
                            {t.youTag}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-end font-mono-tabular text-[#B5A998]">
                        {entry.wins}W / {entry.losses}L
                      </td>
                      <td className="py-3 ps-3 text-end font-mono-tabular font-semibold text-[#F1C974]">
                        {entry.points.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
