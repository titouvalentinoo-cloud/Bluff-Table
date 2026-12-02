import { useEffect, useState } from "react";
import { AuthScreen } from "./components/AuthScreen";
import { GameTable } from "./components/GameTable";
import { LeaderboardModal } from "./components/LeaderboardModal";
import { LobbyScreen } from "./components/LobbyScreen";
import { RulesModal } from "./components/RulesModal";
import { SettingsModal } from "./components/SettingsModal";
import { subscribeToAuth } from "./services/gameService";
import type { UserProfile } from "./types/game";
import { useGraphicsSettings } from "./utils/graphicsSettings";
import { soundEngine } from "./utils/sound";

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [activeRoomCode, setActiveRoomCode] = useState<string | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const {
    settings: graphicsSettings,
    setQuality,
    setFps,
    setGameLanguage,
    setVoiceLanguage,
    setBarStyle,
    setCameraMode,
    setLightingEnabled,
    setTimeMode
  } = useGraphicsSettings();

  useEffect(() => {
    const unsub = subscribeToAuth((nextProfile) => {
      setProfile(nextProfile);
      setAuthReady(true);
      if (!nextProfile) {
        setActiveRoomCode(null);
      }
    });
    return unsub;
  }, []);

  function handleToggleMute() {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0D0B0A] text-[#F5EFE6] flex items-center justify-center">
        <div className="text-center space-y-2">
          <p className="font-display text-2xl font-bold text-[#F7F2E7]">Bluff Table</p>
          <p className="text-xs text-[#9C8F7F]">Setting the table...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return <AuthScreen gameLanguage={graphicsSettings.gameLanguage} />;
  }

  return (
    <>
      {activeRoomCode ? (
        <GameTable
          roomCode={activeRoomCode}
          profile={profile}
          muted={muted}
          graphicsSettings={graphicsSettings}
          onToggleMute={handleToggleMute}
          onOpenRules={() => setRulesOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onExitRoom={() => setActiveRoomCode(null)}
        />
      ) : (
        <LobbyScreen
          profile={profile}
          muted={muted}
          gameLanguage={graphicsSettings.gameLanguage}
          onToggleMute={handleToggleMute}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          onOpenRules={() => setRulesOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onEnterRoom={(code) => setActiveRoomCode(code)}
        />
      )}

      <LeaderboardModal
        open={leaderboardOpen}
        currentUid={profile.uid}
        gameLanguage={graphicsSettings.gameLanguage}
        onClose={() => setLeaderboardOpen(false)}
      />

      <RulesModal
        open={rulesOpen}
        gameLanguage={graphicsSettings.gameLanguage}
        onClose={() => setRulesOpen(false)}
      />

      <SettingsModal
        open={settingsOpen}
        settings={graphicsSettings}
        onChangeQuality={setQuality}
        onChangeFps={setFps}
        onChangeGameLanguage={setGameLanguage}
        onChangeVoiceLanguage={setVoiceLanguage}
        onChangeBarStyle={setBarStyle}
        onChangeCameraMode={setCameraMode}
        onChangeLightingEnabled={setLightingEnabled}
        onChangeTimeMode={setTimeMode}
        onClose={() => setSettingsOpen(false)}
      />
    </>
  );
}
