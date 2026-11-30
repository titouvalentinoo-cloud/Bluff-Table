import { useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, KeyRound, Mail, User, Zap } from "lucide-react";
import { isFirebaseConfigured } from "../firebaseConfig";
import {
  loginOrRegisterEmail,
  loginOrRegisterUsername,
  signInAsQuickGuest
} from "../services/gameService";

const TAVERN_BG_SRC = "/src/assets/images/tavern_backdrop_1795980711021.jpg";

type AuthMethod = "username" | "email";
type AuthMode = "login" | "register";

export function AuthScreen() {
  const [method, setMethod] = useState<AuthMethod>("username");
  const [mode, setMode] = useState<AuthMode>("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (method === "username") {
        await loginOrRegisterUsername(mode, username, password);
      } else {
        await loginOrRegisterEmail(mode, email, password, displayName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickGuest() {
    setError(null);
    setGuestLoading(true);
    try {
      await signInAsQuickGuest();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Guest sign-in failed.");
    } finally {
      setGuestLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#0D0B0A] text-[#F5EFE6] flex flex-col">
      {/* Atmospheric Tavern Backdrop */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <img
          src={TAVERN_BG_SRC}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-40"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0D0B0A]/95 via-[#0D0B0A]/80 to-[#0D0B0A]/92" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0D0B0A] via-transparent to-[#0D0B0A]/70" />
      </div>

      {/* Main Content Container */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-6 py-10 lg:py-16 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          {/* Left Column: Brand & Game Overview */}
          <div className="lg:col-span-7 flex flex-col justify-center space-y-8">
            <div className="space-y-4">
              <p className="text-sm font-medium tracking-widest text-[#D4A34A]">
                4-Player Online Tavern Card Game
              </p>
              <h1
                className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#F7F2E7] leading-[1.08]"
                style={{ textWrap: "balance" }}
              >
                Bluff Table
              </h1>
              <p className="text-base sm:text-lg text-[#C7BCAE] max-w-xl leading-relaxed">
                Twenty cards in the deck, four seats around the felt, and three strikes between
                survival and elimination. Play honest or sell the lie—just do not get caught when
                the cards flip.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-[#D4A34A]/15">
              <div>
                <p className="font-mono-tabular text-xl font-semibold text-[#F7F2E7]">20 Cards</p>
                <p className="text-sm text-[#A69A8A] mt-1">
                  6 Kings, 6 Queens, 6 Aces, and 2 Wild Jokers dealt 5 per seat.
                </p>
              </div>
              <div>
                <p className="font-mono-tabular text-xl font-semibold text-[#F7F2E7]">3 Strikes</p>
                <p className="text-sm text-[#A69A8A] mt-1">
                  Call a bluff to expose a liar—or take the strike if they played clean.
                </p>
              </div>
              <div>
                <p className="font-mono-tabular text-xl font-semibold text-[#F7F2E7]">+100 Pts</p>
                <p className="text-sm text-[#A69A8A] mt-1">
                  Last player standing claims the table pot and climbs the Top 20 board.
                </p>
              </div>
            </div>
          </div>

          {/* Right Column: Auth Card */}
          <div className="lg:col-span-5 flex flex-col justify-center">
            <div className="w-full bg-[#171311]/95 border border-[#D4A34A]/20 rounded-2xl p-6 sm:p-8 shadow-2xl">
              <div className="flex items-center justify-between gap-4 mb-6">
                <h2 className="font-display text-2xl font-bold text-[#F7F2E7]">
                  {mode === "login" ? "Take Your Seat" : "Create Account"}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === "login" ? "register" : "login");
                    setError(null);
                  }}
                  className="text-sm font-medium text-[#D4A34A] hover:text-[#E8BD6B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {mode === "login" ? "Need an account?" : "Have an account?"}
                </button>
              </div>

              {/* Auth Method Segmented Switcher */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#0E0B0A] border border-white/5 rounded-xl mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setMethod("username");
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    method === "username"
                      ? "bg-[#26201B] text-[#F7F2E7] shadow-sm"
                      : "text-[#9C8F7F] hover:text-[#E5DDD0]"
                  }`}
                >
                  <User className="w-4 h-4 shrink-0" />
                  <span>Username</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMethod("email");
                    setError(null);
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    method === "email"
                      ? "bg-[#26201B] text-[#F7F2E7] shadow-sm"
                      : "text-[#9C8F7F] hover:text-[#E5DDD0]"
                  }`}
                >
                  <Mail className="w-4 h-4 shrink-0" />
                  <span>Email</span>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {method === "username" ? (
                  <div>
                    <label
                      htmlFor="auth-username"
                      className="block text-sm font-medium text-[#D5C9B8] mb-1.5"
                    >
                      Username
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#8E8172] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-username"
                        type="text"
                        required
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="e.g. AceShark"
                        className="w-full pl-10 pr-4 py-2.5 bg-[#0E0B0A] border border-white/10 rounded-xl text-[#F7F2E7] placeholder:text-[#6D6256] focus:outline-none focus:border-[#D4A34A] transition-colors"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div>
                      <label
                        htmlFor="auth-email"
                        className="block text-sm font-medium text-[#D5C9B8] mb-1.5"
                      >
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#8E8172] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full pl-10 pr-4 py-2.5 bg-[#0E0B0A] border border-white/10 rounded-xl text-[#F7F2E7] placeholder:text-[#6D6256] focus:outline-none focus:border-[#D4A34A] transition-colors"
                        />
                      </div>
                    </div>

                    {mode === "register" && (
                      <div>
                        <label
                          htmlFor="auth-displayname"
                          className="block text-sm font-medium text-[#D5C9B8] mb-1.5"
                        >
                          Table Name (optional)
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-[#8E8172] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="auth-displayname"
                            type="text"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="Displayed at the table"
                            className="w-full pl-10 pr-4 py-2.5 bg-[#0E0B0A] border border-white/10 rounded-xl text-[#F7F2E7] placeholder:text-[#6D6256] focus:outline-none focus:border-[#D4A34A] transition-colors"
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-[#D5C9B8] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#8E8172] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      className="w-full pl-10 pr-4 py-2.5 bg-[#0E0B0A] border border-white/10 rounded-xl text-[#F7F2E7] placeholder:text-[#6D6256] focus:outline-none focus:border-[#D4A34A] transition-colors"
                    />
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 p-3 rounded-xl bg-[#451414]/70 border border-[#EF4444]/40 text-sm text-[#FCA5A5]"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || guestLoading}
                  className="w-full py-3 px-5 rounded-xl bg-[#D4A34A] hover:bg-[#E2B45E] disabled:opacity-50 text-[#14100C] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {submitting
                      ? "Please wait..."
                      : mode === "login"
                        ? "Sign In"
                        : "Register & Enter Lobby"}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </form>

              {/* Divider */}
              <div className="relative my-6 flex items-center">
                <div className="flex-1 border-t border-white/10" />
                <span className="px-3 text-xs text-[#8E8172]">or jump straight in</span>
                <div className="flex-1 border-t border-white/10" />
              </div>

              {/* Quick Test Guest Button */}
              <button
                type="button"
                onClick={handleQuickGuest}
                disabled={submitting || guestLoading}
                className="w-full py-3 px-5 rounded-xl bg-[#251E19] hover:bg-[#312821] border border-[#D4A34A]/35 text-[#F5EFE6] font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-4 h-4 text-[#D4A34A] shrink-0" />
                <span>{guestLoading ? "Creating Guest Seat..." : "Quick Test Guest"}</span>
              </button>
              <p className="text-xs text-[#8E8172] text-center mt-2.5">
                Generates a random guest name per tab for instant 4-player testing.
              </p>

              {!isFirebaseConfigured && (
                <p className="mt-5 pt-4 border-t border-white/10 text-xs text-[#A89A88] leading-relaxed">
                  Multi-tab local sync is active because{" "}
                  <code className="font-mono-tabular text-[#D4A34A]">src/firebaseConfig.ts</code>{" "}
                  still has placeholder keys. Paste your Firebase Web App credentials there to
                  enable cross-device Firebase Realtime Database sync.
                </p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
