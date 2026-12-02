import { useCallback, useEffect, useState } from "react";

export type GraphicsQuality = "low" | "medium" | "high";
export type TargetFps = 30 | 60 | 90;
export type GameLanguage = "en" | "ar";
export type VoiceLanguage = "en" | "ar" | "off";
export type BarStyle = "modern" | "classic";
export type CameraMode = "locked" | "free";
export type TimeOfDayMode = "morning" | "night";

export interface GraphicsSettings {
  quality: GraphicsQuality;
  fps: TargetFps;
  gameLanguage: GameLanguage;
  voiceLanguage: VoiceLanguage;
  barStyle: BarStyle;
  cameraMode: CameraMode;
  lightingEnabled: boolean;
  timeMode: TimeOfDayMode;
}

const STORAGE_KEY = "bluff_table_graphics_v1";

export const DEFAULT_GRAPHICS_SETTINGS: GraphicsSettings = {
  quality: "medium",
  fps: 60,
  gameLanguage: "en",
  voiceLanguage: "en",
  barStyle: "modern",
  cameraMode: "locked",
  lightingEnabled: true,
  timeMode: "night"
};

const listeners = new Set<(next: GraphicsSettings) => void>();

export function loadGraphicsSettings(): GraphicsSettings {
  if (typeof window === "undefined") return DEFAULT_GRAPHICS_SETTINGS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_GRAPHICS_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GraphicsSettings>;
    const quality: GraphicsQuality =
      parsed.quality === "low" || parsed.quality === "medium" || parsed.quality === "high"
        ? parsed.quality
        : "medium";
    const fps: TargetFps =
      parsed.fps === 30 || parsed.fps === 60 || parsed.fps === 90 ? parsed.fps : 60;
    const gameLanguage: GameLanguage =
      parsed.gameLanguage === "ar" || parsed.gameLanguage === "en" ? parsed.gameLanguage : "en";
    const voiceLanguage: VoiceLanguage =
      parsed.voiceLanguage === "ar" ||
      parsed.voiceLanguage === "en" ||
      parsed.voiceLanguage === "off"
        ? parsed.voiceLanguage
        : "en";
    const barStyle: BarStyle =
      parsed.barStyle === "classic" || parsed.barStyle === "modern"
        ? parsed.barStyle
        : "modern";
    const cameraMode: CameraMode =
      parsed.cameraMode === "free" || parsed.cameraMode === "locked"
        ? parsed.cameraMode
        : "locked";
    const lightingEnabled: boolean =
      typeof parsed.lightingEnabled === "boolean" ? parsed.lightingEnabled : true;
    const timeMode: TimeOfDayMode =
      parsed.timeMode === "morning" || parsed.timeMode === "night"
        ? parsed.timeMode
        : "night";
    return {
      quality,
      fps,
      gameLanguage,
      voiceLanguage,
      barStyle,
      cameraMode,
      lightingEnabled,
      timeMode
    };
  } catch {
    return DEFAULT_GRAPHICS_SETTINGS;
  }
}

export function saveGraphicsSettings(next: GraphicsSettings): void {
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  }
  listeners.forEach((fn) => fn(next));
}

export function useGraphicsSettings() {
  const [settings, setSettings] = useState<GraphicsSettings>(() => loadGraphicsSettings());

  useEffect(() => {
    const onUpdate = (next: GraphicsSettings) => setSettings(next);
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const setQuality = useCallback((quality: GraphicsQuality) => {
    const next: GraphicsSettings = { ...loadGraphicsSettings(), quality };
    saveGraphicsSettings(next);
  }, []);

  const setFps = useCallback((fps: TargetFps) => {
    const next: GraphicsSettings = { ...loadGraphicsSettings(), fps };
    saveGraphicsSettings(next);
  }, []);

  const setGameLanguage = useCallback((gameLanguage: GameLanguage) => {
    const next: GraphicsSettings = { ...loadGraphicsSettings(), gameLanguage };
    saveGraphicsSettings(next);
  }, []);

  const setVoiceLanguage = useCallback((voiceLanguage: VoiceLanguage) => {
    const next: GraphicsSettings = { ...loadGraphicsSettings(), voiceLanguage };
    saveGraphicsSettings(next);
  }, []);

  const setBarStyle = useCallback((barStyle: BarStyle) => {
    const next: GraphicsSettings = { ...loadGraphicsSettings(), barStyle };
    saveGraphicsSettings(next);
  }, []);

  const setCameraMode = useCallback((cameraMode: CameraMode) => {
    const next: GraphicsSettings = { ...loadGraphicsSettings(), cameraMode };
    saveGraphicsSettings(next);
  }, []);

  const setLightingEnabled = useCallback((lightingEnabled: boolean) => {
    const next: GraphicsSettings = { ...loadGraphicsSettings(), lightingEnabled };
    saveGraphicsSettings(next);
  }, []);

  const setTimeMode = useCallback((timeMode: TimeOfDayMode) => {
    const next: GraphicsSettings = { ...loadGraphicsSettings(), timeMode };
    saveGraphicsSettings(next);
  }, []);

  return {
    settings,
    setQuality,
    setFps,
    setGameLanguage,
    setVoiceLanguage,
    setBarStyle,
    setCameraMode,
    setLightingEnabled,
    setTimeMode
  };
}
