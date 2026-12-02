import { useEffect, useMemo, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Card, RoomState, SeatId, SeatPlayer } from "../../types/game";
import { getOccupiedSeats } from "../../utils/deck";
import type { GraphicsSettings, TargetFps } from "../../utils/graphicsSettings";
import { CenterTablePile } from "./CenterTablePile";
import { FirstPersonHands } from "./FirstPersonHands";
import { getArchetypeForSeat, OpponentCharacter } from "./OpponentCharacter";
import { PubEnvironment } from "./PubEnvironment";

interface BluffTableSceneProps {
  room: RoomState;
  mySeat: SeatPlayer | null;
  myHand: Card[];
  selectedIds: string[];
  canSelectCards: boolean;
  onToggleCard: (cardId: string) => void;
  seatLayout: { bottom: SeatId; left: SeatId; top: SeatId; right: SeatId };
  secondsLeft: number;
  lookOffset: { yaw: number; pitch: number };
  zoomLevel: 1 | 2;
  inspectCards: boolean;
  playAnimTrigger: number;
  slamAnimTrigger: number;
  activeTaunt: { seatId: SeatId; text: string } | null;
  graphicsSettings: GraphicsSettings;
}

/**
 * Throttles the Three.js frameloop="demand" render loop strictly to the user's
 * selected target frame rate (30, 60, or 90 FPS) via a rAF delta accumulator.
 */
function FrameRateLimiter({ fps }: { fps: TargetFps }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    const intervalMs = 1000 / fps;
    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;

    // Kick initial frame immediately
    invalidate();

    const tick = (now: number) => {
      const dt = Math.min(100, now - lastTime);
      lastTime = now;
      accumulator += dt;

      if (accumulator >= intervalMs) {
        accumulator %= intervalMs;
        invalidate();
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [fps, invalidate]);

  return null;
}

function detectSoftwareGl(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return true;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

const RELATIVE_CHAIR_SLOTS: Record<
  1 | 2 | 3,
  {
    charPos: [number, number, number];
    charRotY: number;
  }
> = {
  1: {
    charPos: [-1.72, 0, -0.49],
    charRotY: Math.PI * 0.4
  },
  2: {
    charPos: [0, 0, -1.88],
    charRotY: 0
  },
  3: {
    charPos: [1.72, 0, -0.49],
    charRotY: -Math.PI * 0.4
  }
};

export function BluffTableScene({
  room,
  mySeat,
  myHand,
  selectedIds,
  canSelectCards,
  onToggleCard,
  seatLayout,
  secondsLeft,
  lookOffset,
  zoomLevel,
  inspectCards,
  playAnimTrigger,
  slamAnimTrigger,
  activeTaunt,
  graphicsSettings
}: BluffTableSceneProps) {
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);
  const [contextLost, setContextLost] = useState(false);

  // Clean up pointer cursor on unmount
  useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
    };
  }, []);

  if (contextLost) {
    return (
      <div className="absolute inset-0 bg-[#0D0B0A] flex flex-col items-center justify-center gap-3 text-center px-6">
        <p className="font-display text-xl font-bold text-[#F7F2E7]">
          Restoring 3D Pub Viewport...
        </p>
        <p className="text-xs text-[#A69A8A]">
          WebGL context was interrupted. Waiting for graphics driver recovery.
        </p>
      </div>
    );
  }

  const isRevealPhase = room.phase === "reveal";
  const isLobby = room.phase === "lobby";
  const mySeatIndex: SeatId = mySeat ? mySeat.seatId : 0;
  const activeTurnRelativeSeat: 0 | 1 | 2 | 3 | null =
    room.phase === "playing" && room.turnSeatId !== null
      ? (((room.turnSeatId - mySeatIndex + 4) % 4) as 0 | 1 | 2 | 3)
      : null;
  const opponents = getOccupiedSeats(room.seats).filter((s) => s.seatId !== mySeatIndex);

  const { quality, fps, lightingEnabled, timeMode } = graphicsSettings;
  const dpr: [number, number] | number = isSoftwareGl
    ? 1
    : quality === "low"
      ? [0.85, 1]
      : quality === "medium"
        ? [1, 1.35]
        : [1, 2];
  const shadowsProp: boolean | "percentage" | "soft" =
    !lightingEnabled || isSoftwareGl || quality === "low"
      ? false
      : quality === "medium"
        ? "percentage"
        : "soft";
  const antialias = !isSoftwareGl && quality !== "low";

  return (
    <div className="absolute inset-0 w-full h-full">
      <Canvas
        key={quality}
        frameloop="demand"
        shadows={shadowsProp}
        dpr={dpr}
        camera={{ fov: 58, near: 0.08, far: 30, position: [0, 1.26, 1.56] }}
        gl={{
          antialias,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: quality === "low" ? 1.15 : 1.08
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          const dom = gl.domElement;
          dom.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          dom.addEventListener("webglcontextrestored", () => {
            setContextLost(false);
          });
        }}
      >
        <FrameRateLimiter fps={fps} />

        {/* Bar Environment rotated per viewer's chair index */}
        <PubEnvironment
          isSoftwareGl={isSoftwareGl}
          mySeatIndex={mySeatIndex}
          quality={quality}
          barStyle={graphicsSettings.barStyle}
          lightingEnabled={lightingEnabled}
          timeMode={timeMode}
        />

        {/* Three Opponents positioned by relativeSeat = (seatId - mySeatIndex + 4) % 4 */}
        {opponents.map((seat) => {
          const relativeSeat = ((seat.seatId - mySeatIndex + 4) % 4) as 1 | 2 | 3;
          const slot = RELATIVE_CHAIR_SLOTS[relativeSeat];
          if (!slot) return null;

          const isActive = room.phase === "playing" && room.turnSeatId === seat.seatId;
          const lastPlayAt =
            room.lastPlay && room.lastPlay.seatId === seat.seatId ? room.lastPlay.playedAt : 0;
          const isFlinching =
            isRevealPhase &&
            room.challengeResult !== null &&
            room.challengeResult.loserSeatId === seat.seatId;
          const seatTaunt =
            activeTaunt && activeTaunt.seatId === seat.seatId ? activeTaunt.text : null;
          const activeClaim =
            room.phase === "playing" &&
            room.lastPlay &&
            room.lastPlay.seatId === seat.seatId
              ? {
                  count: room.lastPlay.claimedCount ?? room.lastPlay.count,
                  rank: room.lastPlay.claimedRank
                }
              : null;

          return (
            <OpponentCharacter
              key={seat.seatId}
              seat={seat}
              archetype={getArchetypeForSeat(seat.seatId)}
              position={slot.charPos}
              rotationY={slot.charRotY}
              isActiveTurn={isActive}
              isLobby={isLobby}
              secondsLeft={secondsLeft}
              lastPlayAt={lastPlayAt}
              isFlinching={isFlinching}
              tauntText={seatTaunt}
              activeClaim={activeClaim}
              gameLanguage={graphicsSettings.gameLanguage}
            />
          );
        })}

        {/* Center White Ring Face-Down Pile + Dramatic 3D Card-Flip Reveal */}
        <CenterTablePile
          tablePileCount={room.tablePileCount}
          lastPlay={room.lastPlay}
          challengeResult={room.challengeResult}
          isRevealPhase={isRevealPhase}
          seatLayout={seatLayout}
        />

        {/* First-Person Seated Camera + 3D Left Hand Card Fan + 3D Right Hand */}
        <FirstPersonHands
          mySeatIndex={mySeatIndex}
          myHand={myHand}
          selectedIds={selectedIds}
          canSelectCards={canSelectCards}
          onToggleCard={onToggleCard}
          lookOffset={lookOffset}
          zoomLevel={zoomLevel}
          inspectCards={inspectCards}
          playAnimTrigger={playAnimTrigger}
          slamAnimTrigger={slamAnimTrigger}
          isRevealPhase={isRevealPhase}
          eliminated={Boolean(mySeat?.eliminated)}
          cameraMode={graphicsSettings.cameraMode}
          activeTurnRelativeSeat={activeTurnRelativeSeat}
          isChoosingCards={canSelectCards && selectedIds.length > 0}
        />
      </Canvas>
    </div>
  );
}
