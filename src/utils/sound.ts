import type { CharacterGender, VoiceVariant } from "../types/game";

export type VoiceClipKey =
  | "you-lie"
  | "bury"
  | "truth-1"
  | "truth-2"
  | "bluff-1"
  | "bluff-2";

const VOICE_CLIP_FALLBACKS: Record<VoiceClipKey, { en: string; ar: string }> = {
  "you-lie": { en: "You lie!", ar: "تكدب!" },
  bury: { en: "Buried four of a kind!", ar: "تم دفن أربعة أوراق!" },
  "truth-1": { en: "I'm not lying!", ar: "أنا لا أكذب!" },
  "truth-2": { en: "I'm not lying!", ar: "أنا لا أكذب!" },
  "bluff-1": { en: "I'm definitely lying!", ar: "أنا أكذب بالتأكيد!" },
  "bluff-2": { en: "I'm definitely lying!", ar: "أنا أكذب بالتأكيد!" }
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
  }

  public playCardSelect(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public playCardSnap(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.09);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playCallLiar(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const freqs = [185, 220, 277.18];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, now + idx * 0.04);
      gain.gain.setValueAtTime(0.05, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + 0.48);
    });
  }

  public playStrike(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.28);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playVictory(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392.0, 493.88, 587.33, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.09, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.38);
    });
  }

  public playTableSlam(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playTaunt(): void {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(330, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.08);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  private speakWithSynthesis(
    speechText: string,
    voiceLanguage: "en" | "ar",
    pitch = 1.0,
    rate = 1.05
  ): void {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(speechText);
      utter.lang = voiceLanguage === "ar" ? "ar-SA" : "en-US";
      utter.pitch = pitch;
      utter.rate = rate;
      utter.volume = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voiceLanguage === "ar"
          ? voices.find((v) => v.lang.toLowerCase().startsWith("ar"))
          : voices.find(
              (v) =>
                v.lang.toLowerCase().startsWith("en-us") ||
                v.lang.toLowerCase().startsWith("en-gb") ||
                v.lang.toLowerCase().startsWith("en")
            );
      if (preferred) {
        utter.voice = preferred;
      }
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis errors on restricted webviews
    }
  }

  public playVoiceClip(
    clipKey: VoiceClipKey,
    voiceLanguage: "en" | "ar" | "off",
    fallbackText?: string
  ): void {
    if (this.muted || voiceLanguage === "off" || typeof window === "undefined") return;

    const audioSrc = `./sounds/${voiceLanguage}/${clipKey}.mp3`;
    const speechText = fallbackText ?? VOICE_CLIP_FALLBACKS[clipKey][voiceLanguage];
    const speakFallback = () =>
      this.speakWithSynthesis(
        speechText,
        voiceLanguage,
        clipKey === "you-lie" ? 0.85 : 1.0,
        clipKey === "you-lie" ? 1.12 : 1.05
      );

    try {
      const audio = new Audio(audioSrc);
      audio.volume = 0.95;
      audio.onerror = () => speakFallback();
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => speakFallback());
      }
    } catch {
      speakFallback();
    }
  }

  public playLiarVoice(
    voiceLanguage: "en" | "ar" | "off",
    options?: {
      gender?: CharacterGender;
      avatarUrl?: string;
      variant?: VoiceVariant;
    }
  ): void {
    if (this.muted || voiceLanguage === "off" || typeof window === "undefined") return;

    const gender: CharacterGender =
      options?.gender ??
      (options?.avatarUrl?.toLowerCase().includes("female") ? "female" : "male");
    const variant: VoiceVariant = options?.variant ?? (Math.random() < 0.5 ? "A" : "B");
    const otherVariant: VoiceVariant = variant === "A" ? "B" : "A";
    const otherGender: CharacterGender = gender === "female" ? "male" : "female";
    const otherLang: "en" | "ar" = voiceLanguage === "ar" ? "en" : "ar";

    const candidates = [
      `./sounds/${voiceLanguage}/liar_${gender}_${variant}_${voiceLanguage}.mp3`,
      `./sounds/${voiceLanguage}/liar_${gender}_${otherVariant}_${voiceLanguage}.mp3`,
      `./sounds/${voiceLanguage}/liar_${otherGender}_${variant}_${voiceLanguage}.mp3`,
      `./sounds/${voiceLanguage}/liar_${otherGender}_${otherVariant}_${voiceLanguage}.mp3`,
      `./sounds/${otherLang}/liar_${gender}_${variant}_${otherLang}.mp3`,
      `./sounds/${otherLang}/liar_${gender}_${otherVariant}_${otherLang}.mp3`,
      `./sounds/${otherLang}/liar_${otherGender}_${variant}_${otherLang}.mp3`
    ];

    const tryCandidate = (index: number) => {
      if (index >= candidates.length) {
        this.playCallLiar();
        this.speakWithSynthesis(
          voiceLanguage === "ar" ? "تكدب!" : "You lie!",
          voiceLanguage,
          0.85,
          1.12
        );
        return;
      }

      let advanced = false;
      const advance = () => {
        if (advanced) return;
        advanced = true;
        tryCandidate(index + 1);
      };

      try {
        const audio = new Audio(candidates[index]);
        audio.volume = 0.95;
        audio.onerror = advance;
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(advance);
        }
      } catch {
        advance();
      }
    };

    tryCandidate(0);
  }
}

export const soundEngine = new SoundEngine();
