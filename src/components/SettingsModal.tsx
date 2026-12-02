import { useEffect } from "react";
import { Camera, Gauge, Globe, Moon, Palette, Sliders, Sun, Volume2, X } from "lucide-react";
import type {
  BarStyle,
  CameraMode,
  GameLanguage,
  GraphicsQuality,
  GraphicsSettings,
  TargetFps,
  TimeOfDayMode,
  VoiceLanguage
} from "../utils/graphicsSettings";
import { getTranslations } from "../utils/i18n";

interface SettingsModalProps {
  open: boolean;
  settings: GraphicsSettings;
  onChangeQuality: (quality: GraphicsQuality) => void;
  onChangeFps: (fps: TargetFps) => void;
  onChangeGameLanguage: (lang: GameLanguage) => void;
  onChangeVoiceLanguage: (lang: VoiceLanguage) => void;
  onChangeBarStyle: (barStyle: BarStyle) => void;
  onChangeCameraMode: (cameraMode: CameraMode) => void;
  onChangeLightingEnabled: (enabled: boolean) => void;
  onChangeTimeMode: (mode: TimeOfDayMode) => void;
  onClose: () => void;
}

const FPS_OPTIONS: Array<{ value: TargetFps; label: string }> = [
  { value: 30, label: "30 FPS" },
  { value: 60, label: "60 FPS" },
  { value: 90, label: "90 FPS" }
];

export function SettingsModal({
  open,
  settings,
  onChangeQuality,
  onChangeFps,
  onChangeGameLanguage,
  onChangeVoiceLanguage,
  onChangeBarStyle,
  onChangeCameraMode,
  onChangeLightingEnabled,
  onChangeTimeMode,
  onClose
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const t = getTranslations(settings.gameLanguage);
  const isRtl = settings.gameLanguage === "ar";

  const qualityOptions: Array<{
    value: GraphicsQuality;
    label: string;
    description: string;
  }> = [
    { value: "low", label: t.qualityLow, description: t.qualityLowDesc },
    { value: "medium", label: t.qualityMedium, description: t.qualityMediumDesc },
    { value: "high", label: t.qualityHigh, description: t.qualityHighDesc }
  ];

  const activeQualityMeta =
    qualityOptions.find((q) => q.value === settings.quality) ?? qualityOptions[1];

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-[#171311] border border-[#D4A34A]/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <Sliders className="w-5 h-5 text-[#D4A34A] shrink-0" />
            <h2 id="settings-modal-title" className="font-display text-xl font-bold text-[#F7F2E7]">
              {t.settingsTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-lg text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5 transition-colors cursor-pointer touch-manipulation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Game Language */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#D4A34A]" />
              <label className="text-sm font-semibold text-[#F7F2E7]">
                {t.gameLanguageLabel}
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-[#0E0B0A] border border-white/10">
              {(
                [
                  { value: "en", label: t.langEnglish },
                  { value: "ar", label: t.langArabic }
                ] as const
              ).map((opt) => {
                const active = settings.gameLanguage === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeGameLanguage(opt.value)}
                    aria-pressed={active}
                    className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                      active
                        ? "bg-[#D4A34A] text-[#14100C] shadow-md"
                        : "text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Voice Language */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-[#D4A34A]" />
              <label className="text-sm font-semibold text-[#F7F2E7]">
                {t.voiceLanguageLabel}
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-[#0E0B0A] border border-white/10">
              {(
                [
                  { value: "en", label: t.langEnglish },
                  { value: "ar", label: t.langArabic },
                  { value: "off", label: t.voiceOff }
                ] as const
              ).map((opt) => {
                const active = settings.voiceLanguage === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeVoiceLanguage(opt.value)}
                    aria-pressed={active}
                    className={`py-2.5 px-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                      active
                        ? "bg-[#D4A34A] text-[#14100C] shadow-md"
                        : "text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Camera Look Mode Segmented Controls */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-[#D4A34A]" />
              <label className="text-sm font-semibold text-[#F7F2E7]">{t.cameraModeLabel}</label>
            </div>
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-[#0E0B0A] border border-white/10">
              {(
                [
                  { value: "locked", label: t.cameraLocked },
                  { value: "free", label: t.cameraFreeLook }
                ] as const
              ).map((opt) => {
                const active = settings.cameraMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeCameraMode(opt.value)}
                    aria-pressed={active}
                    className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                      active
                        ? "bg-[#D4A34A] text-[#14100C] shadow-md"
                        : "text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#9C8F7F]">{t.cameraModeDesc}</p>
          </div>

          {/* Bar Style / Room Theme Segmented Controls */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#D4A34A]" />
              <label className="text-sm font-semibold text-[#F7F2E7]">{t.barStyleLabel}</label>
            </div>
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-[#0E0B0A] border border-white/10">
              {(
                [
                  { value: "modern", label: t.barStyleModern },
                  { value: "classic", label: t.barStyleClassic }
                ] as const
              ).map((opt) => {
                const active = settings.barStyle === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeBarStyle(opt.value)}
                    aria-pressed={active}
                    className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                      active
                        ? "bg-[#D4A34A] text-[#14100C] shadow-md"
                        : "text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#9C8F7F]">{t.barStyleDesc}</p>
          </div>

          {/* Graphics Quality Segmented Controls */}
          <div className="space-y-2.5">
            <label className="block text-sm font-semibold text-[#F7F2E7]">
              {t.graphicsQuality}
            </label>
            <div className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-[#0E0B0A] border border-white/10">
              {qualityOptions.map((opt) => {
                const active = settings.quality === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeQuality(opt.value)}
                    aria-pressed={active}
                    className={`py-2.5 px-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                      active
                        ? "bg-[#D4A34A] text-[#14100C] shadow-md"
                        : "text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#B5A998] leading-relaxed">{activeQualityMeta.description}</p>
          </div>

          {/* Lighting (ON / OFF) inside Graphics section */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-[#D4A34A]" />
              <label className="text-sm font-semibold text-[#F7F2E7]">{t.lightingLabel}</label>
            </div>
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-[#0E0B0A] border border-white/10">
              {(
                [
                  { value: true, label: t.lightingOn },
                  { value: false, label: t.lightingOff }
                ] as const
              ).map((opt) => {
                const active = settings.lightingEnabled === opt.value;
                return (
                  <button
                    key={String(opt.value)}
                    type="button"
                    onClick={() => onChangeLightingEnabled(opt.value)}
                    aria-pressed={active}
                    className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                      active
                        ? "bg-[#D4A34A] text-[#14100C] shadow-md"
                        : "text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#9C8F7F]">{t.lightingDesc}</p>
          </div>

          {/* Mode (Morning / Night) */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-[#D4A34A]" />
              <label className="text-sm font-semibold text-[#F7F2E7]">{t.timeModeLabel}</label>
            </div>
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-[#0E0B0A] border border-white/10">
              {(
                [
                  { value: "morning", label: t.timeModeMorning },
                  { value: "night", label: t.timeModeNight }
                ] as const
              ).map((opt) => {
                const active = settings.timeMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeTimeMode(opt.value)}
                    aria-pressed={active}
                    className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                      active
                        ? "bg-[#D4A34A] text-[#14100C] shadow-md"
                        : "text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#9C8F7F]">{t.timeModeDesc}</p>
          </div>

          {/* Frame Rate (FPS) Segmented Controls */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <Gauge className="w-4 h-4 text-[#D4A34A]" />
              <label className="text-sm font-semibold text-[#F7F2E7]">{t.frameRate}</label>
            </div>
            <div className="grid grid-cols-3 gap-2 p-1.5 rounded-xl bg-[#0E0B0A] border border-white/10">
              {FPS_OPTIONS.map((opt) => {
                const active = settings.fps === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeFps(opt.value)}
                    aria-pressed={active}
                    className={`py-2.5 px-3 rounded-lg font-mono-tabular text-xs sm:text-sm font-bold transition-colors cursor-pointer touch-manipulation whitespace-nowrap ${
                      active
                        ? "bg-[#D4A34A] text-[#14100C] shadow-md"
                        : "text-[#B5A998] hover:text-[#F7F2E7] hover:bg-white/5"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#9C8F7F]">{t.fpsDesc}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/10 flex items-center justify-between gap-4">
          <span className="text-xs text-[#9C8F7F]">{t.savedAuto}</span>
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-[#D4A34A] hover:bg-[#E2B45E] text-[#14100C] text-sm font-bold transition-colors cursor-pointer touch-manipulation"
          >
            {t.done}
          </button>
        </div>
      </div>
    </div>
  );
}
