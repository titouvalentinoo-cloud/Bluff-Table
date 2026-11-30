import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  LogOut,
  Plus,
  Settings,
  Trophy,
  Users,
  Volume2,
  VolumeX
} from "lucide-react";
import { createRoom, joinRoom, logoutUser } from "../services/gameService";
import type { UserProfile } from "../types/game";
import type { GameLanguage } from "../utils/graphicsSettings";
import { getTranslations } from "../utils/i18n";

const TAVERN_BG_SRC = "/src/assets/images/tavern_backdrop_1795980711021.jpg";

interface LobbyScreenProps {
  profile: UserProfile;
  muted: boolean;
  gameLanguage: GameLanguage;
  onToggleMute: () => void;
  onOpenLeaderboard: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onEnterRoom: (roomCode: string) => void;
}

export function LobbyScreen({
  profile,
  muted,
  gameLanguage,
  onToggleMute,
  onOpenLeaderboard,
  onOpenRules,
  onOpenSettings,
  onEnterRoom
}: LobbyScreenProps) {
  const [joinCode, setJoinCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const totalMatches = profile.wins + profile.losses;
  const winRate = totalMatches > 0 ? Math.round((profile.wins / totalMatches) * 100) : 0;
  const t = getTranslations(gameLanguage);
  const isRtl = gameLanguage === "ar";

  async function handleCreateRoom() {
    setError(null);
    setCreating(true);
    try {
      const code = await createRoom(profile);
      onEnterRoom(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create room.");
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinRoom(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length !== 4) {
      setError("Enter a valid 4-letter room code.");
      return;
    }
    setJoining(true);
    try {
      const code = await joinRoom(cleaned, profile);
      onEnterRoom(code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join room.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className="relative min-h-screen flex flex-col bg-[#0D0B0A] text-[#F5EFE6]">
      {/* Subtle Tavern Background */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <img
          src={TAVERN_BG_SRC}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-25"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0D0B0A]/90 via-[#0D0B0A]/85 to-[#0D0B0A]" />
      </div>

      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="relative z-10 w-full border-b border-[#D4A34A]/15 bg-[#0D0B0A]/80 backdrop-blur-xs">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <span className="font-display text-xl font-bold tracking-wide text-[#F7F2E7] whitespace-nowrap shrink-0">
            {t.brand}
          </span>

          {/* Zone 2: Concise single-line navigation controls */}
          <nav className="flex items-center gap-6 text-sm font-medium text-[#C7BCAE]">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="flex items-center gap-1.5 hover:text-[#F1C974] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trophy className="w-4 h-4 shrink-0" />
              <span>{t.leaderboard}</span>
            </button>
            <button
              type="button"
              onClick={onOpenRules}
              className="flex items-center gap-1.5 hover:text-[#F1C974] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>{t.rules}</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open graphics and frame rate settings"
              className="flex items-center gap-1.5 hover:text-[#F1C974] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{t.settings}</span>
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? "Unmute sound effects" : "Mute sound effects"}
              className="flex items-center gap-1.5 hover:text-[#F1C974] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 shrink-0" />
              ) : (
                <Volume2 className="w-4 h-4 shrink-0" />
              )}
              <span className="hidden sm:inline">{muted ? t.muted : t.sound}</span>
            </button>
          </nav>

          {/* Zone 3: Single primary header action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => logoutUser()}
              className="px-4 py-2 rounded-lg border border-white/15 hover:border-white/30 text-xs font-medium text-[#E5DDD0] hover:text-white flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{t.signOut}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Lobby Content */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-6 py-10 flex flex-col justify-between gap-10">
        <div className="space-y-8">
          {/* Player Stats Strip (Clean unboxed typography with subtle dividers) */}
          <section
            aria-label="Player statistics"
            className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/10"
          >
            <div>
              <p className="text-xs font-medium tracking-wider text-[#D4A34A] mb-1.5">
                {t.seatedProfile}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#F7F2E7] tracking-tight">
                {profile.username}
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-sm text-[#A69A8A] mt-2">
                <span>{profile.isGuest ? t.guestSession : t.registeredMember}</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-6 sm:gap-10">
              <div>
                <p className="text-xs text-[#9C8F7F]">{t.points}</p>
                <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#F1C974] mt-0.5">
                  {profile.points.toLocaleString()}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#9C8F7F]">{t.winsLosses}</p>
                <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#F7F2E7] mt-0.5">
                  {profile.wins}
                  <span className="text-[#6D6256] mx-1">/</span>
                  {profile.losses}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#9C8F7F]">{t.winRate}</p>
                <p className="font-mono-tabular text-2xl sm:text-3xl font-bold text-[#F7F2E7] mt-0.5">
                  {winRate}%
                </p>
              </div>
            </div>
          </section>

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#451414]/75 border border-[#EF4444]/40 text-sm text-[#FCA5A5]"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Create & Join Room Grid */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Create 4-Player Room (Primary Focal Card) */}
            <div className="lg:col-span-7 bg-[#171311] border border-[#D4A34A]/25 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5 text-[#D4A34A]">
                  <Users className="w-5 h-5 shrink-0" />
                  <span className="text-sm font-semibold">{t.hostTable}</span>
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#F7F2E7]">
                  {t.openRoomTitle}
                </h2>
                <p className="text-sm sm:text-base text-[#B5A998] leading-relaxed max-w-xl">
                  {t.openRoomDesc}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={handleCreateRoom}
                  disabled={creating || joining}
                  className="px-6 py-3.5 rounded-xl bg-[#D4A34A] hover:bg-[#E2B45E] disabled:opacity-50 text-[#14100C] font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>{creating ? t.creatingRoom : t.createRoom}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  className="px-5 py-3.5 rounded-xl bg-[#241E1A] hover:bg-[#2F2721] border border-white/10 text-[#F5EFE6] font-medium text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trophy className="w-4 h-4 text-[#D4A34A] shrink-0" />
                  <span>{t.viewLeaderboard}</span>
                </button>
              </div>
            </div>

            {/* Join Existing Room by 4-Letter Code */}
            <div className="lg:col-span-5 bg-[#171311] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <p className="text-sm font-semibold text-[#C7BCAE]">{t.joinByCode}</p>
                <h2 className="font-display text-2xl font-bold text-[#F7F2E7]">
                  {t.enterTableTitle}
                </h2>
                <p className="text-sm text-[#A69A8A] leading-relaxed">{t.enterTableDesc}</p>
              </div>

              <form onSubmit={handleJoinRoom} className="space-y-4">
                <div>
                  <label htmlFor="room-code-input" className="sr-only">
                    4-letter room code
                  </label>
                  <input
                    id="room-code-input"
                    type="text"
                    maxLength={4}
                    dir="ltr"
                    value={joinCode}
                    onChange={(e) =>
                      setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, ""))
                    }
                    placeholder="KRAV"
                    className="w-full px-4 py-3.5 rounded-xl bg-[#0D0B0A] border border-white/15 focus:border-[#D4A34A] focus:outline-none text-center font-mono-tabular text-2xl tracking-[0.35em] font-bold text-[#F7F2E7] placeholder:text-[#4F473E] uppercase transition-colors"
                  />
                </div>
                <button
                  type="submit"
                  disabled={joining || creating || joinCode.length !== 4}
                  className="w-full py-3.5 px-5 rounded-xl bg-[#26201B] hover:bg-[#332A23] disabled:opacity-45 border border-[#D4A34A]/35 text-[#F7F2E7] font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{joining ? t.joiningTable : t.joinRoom}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </form>
            </div>
          </section>
        </div>

        {/* Bottom Lobby Monetization Container (Google AdSense / AdMob Ready) */}
        <aside
          aria-label="Advertisement banner slot"
          data-ad-slot="lobby-banner"
          className="w-full max-w-[728px] mx-auto min-h-[64px] sm:min-h-[90px] rounded-xl border border-dashed border-[#D4A34A]/30 bg-[#14110F]/80 px-4 py-3 flex flex-col items-center justify-center text-center"
        >
          <span className="font-mono-tabular text-xs font-medium text-[#B5A998]">
            320x50 / 728x90 Banner Ad Slot
          </span>
          <span className="text-[11px] text-[#7D7164] mt-0.5">
            Google AdSense / AdMob Banner Container
          </span>
        </aside>
      </main>
    </div>
  );
}
