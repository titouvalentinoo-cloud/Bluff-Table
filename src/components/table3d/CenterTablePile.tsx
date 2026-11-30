import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Card, ChallengeResult, LastPlay, SeatId } from "../../types/game";
import { isCardValidForTarget } from "../../utils/deck";
import { getCardBackTexture, getCardFaceTexture } from "./textures";

interface CenterTablePileProps {
  tablePileCount: number;
  lastPlay: LastPlay | null;
  challengeResult: ChallengeResult | null;
  isRevealPhase: boolean;
  seatLayout: { bottom: SeatId; left: SeatId; top: SeatId; right: SeatId };
}

function getSeatOrigin(
  seatId: SeatId,
  layout: { bottom: SeatId; left: SeatId; top: SeatId; right: SeatId }
): [number, number, number] {
  if (seatId === layout.bottom) return [0.15, 0.96, 0.95];
  if (seatId === layout.left) return [-0.95, 0.96, 0];
  if (seatId === layout.top) return [0, 0.96, -0.95];
  return [0.95, 0.96, 0];
}

function RevealFlipCard({
  card,
  index,
  total,
  valid,
  flipped,
  cardBackTex
}: {
  card: Card;
  index: number;
  total: number;
  valid: boolean;
  flipped: boolean;
  cardBackTex: THREE.CanvasTexture;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const faceTex = useMemo(() => getCardFaceTexture(card.rank, card.suit, 8), [card.rank, card.suit]);

  const materials = useMemo(() => {
    const edgeMat = new THREE.MeshStandardMaterial({
      color: flipped ? (valid ? "#F1C974" : "#EF4444") : "#E5D9C3",
      emissive: flipped ? (valid ? "#C89B45" : "#DC2626") : "#000000",
      emissiveIntensity: flipped ? 0.6 : 0,
      roughness: 0.45
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.34,
      metalness: 0.04,
      emissive: flipped && !valid ? new THREE.Color("#7F1D1D") : new THREE.Color("#000000"),
      emissiveIntensity: flipped && !valid ? 0.25 : 0
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: cardBackTex,
      roughness: 0.4,
      metalness: 0.18
    });
    return [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat];
  }, [faceTex, cardBackTex, flipped, valid]);

  const mid = (total - 1) / 2;
  const targetX = (index - mid) * 0.24;

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const hoverBob = Math.sin(state.clock.elapsedTime * 3 + index) * 0.012;
    groupRef.current.position.x = THREE.MathUtils.damp(groupRef.current.position.x, targetX, 7, delta);
    groupRef.current.position.y = THREE.MathUtils.damp(
      groupRef.current.position.y,
      1.12 + hoverBob,
      6,
      delta
    );
    groupRef.current.position.z = THREE.MathUtils.damp(groupRef.current.position.z, 0.22, 6, delta);

    // Dramatic 180-degree Y flip from face-down (Math.PI) to face-up facing viewer (0)
    const targetRotY = flipped ? 0 : Math.PI;
    groupRef.current.rotation.y = THREE.MathUtils.damp(groupRef.current.rotation.y, targetRotY, 6, delta);
    groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, -0.22, 6, delta);
  });

  return (
    <group ref={groupRef} position={[0, 0.8, 0]} rotation={[Math.PI / 2, Math.PI, 0]}>
      <mesh material={materials} castShadow>
        <boxGeometry args={[0.19, 0.272, 0.006]} />
      </mesh>
    </group>
  );
}

export function CenterTablePile({
  tablePileCount,
  lastPlay,
  challengeResult,
  isRevealPhase,
  seatLayout
}: CenterTablePileProps) {
  const cardBackTex = useMemo(() => getCardBackTexture(8), []);
  const flyingGroupRef = useRef<THREE.Group>(null);
  const flyProgressRef = useRef(1);
  const lastPlayedAtRef = useRef<number>(0);
  const flyStartRef = useRef<[number, number, number]>([0, 0.95, 0]);
  const [revealFlipped, setRevealFlipped] = useState(false);

  // Trigger flying card animation whenever a fresh play hits the pile
  useEffect(() => {
    if (!lastPlay || lastPlay.playedAt === lastPlayedAtRef.current) return;
    lastPlayedAtRef.current = lastPlay.playedAt;
    flyStartRef.current = getSeatOrigin(lastPlay.seatId, seatLayout);
    flyProgressRef.current = 0;
  }, [lastPlay, seatLayout]);

  // Staggered dramatic 3D card flip when entering Reveal Phase
  useEffect(() => {
    if (!isRevealPhase || !challengeResult) {
      setRevealFlipped(false);
      return;
    }
    setRevealFlipped(false);
    const timer = window.setTimeout(() => setRevealFlipped(true), 240);
    return () => window.clearTimeout(timer);
  }, [isRevealPhase, challengeResult?.resolvedAt]);

  useFrame((_, delta) => {
    if (!flyingGroupRef.current) return;
    if (flyProgressRef.current < 1) {
      flyProgressRef.current = Math.min(1, flyProgressRef.current + delta * 3.2);
      const p = flyProgressRef.current;
      const eased = 1 - Math.pow(1 - p, 3);
      const [sx, sy, sz] = flyStartRef.current;

      flyingGroupRef.current.visible = true;
      flyingGroupRef.current.position.set(
        THREE.MathUtils.lerp(sx, 0, eased),
        THREE.MathUtils.lerp(sy, 0.81, eased) + Math.sin(p * Math.PI) * 0.18,
        THREE.MathUtils.lerp(sz, 0, eased)
      );
      flyingGroupRef.current.rotation.y = eased * Math.PI * 1.2;
    } else {
      flyingGroupRef.current.visible = false;
    }
  });

  const staticCount = Math.min(tablePileCount, 14);

  return (
    <group>
      {/* Stacked Face-Down Cards inside the Painted White Center Ring */}
      {!isRevealPhase &&
        Array.from({ length: staticCount }).map((_, idx) => {
          const rotY = ((idx * 37) % 100) * 0.045 - 2.2;
          const offX = Math.sin(idx * 2.1) * 0.065;
          const offZ = Math.cos(idx * 1.7) * 0.065;
          return (
            <mesh
              key={idx}
              position={[offX, 0.786 + idx * 0.0042, offZ]}
              rotation={[-Math.PI / 2, 0, rotY]}
              castShadow
              receiveShadow
            >
              <boxGeometry args={[0.145, 0.205, 0.0038]} />
              <meshStandardMaterial map={cardBackTex} roughness={0.42} metalness={0.16} />
            </mesh>
          );
        })}

      {/* Flying Tossed Cards Arc */}
      <group ref={flyingGroupRef} visible={false}>
        {Array.from({ length: Math.min(lastPlay?.count ?? 1, 3) }).map((_, i) => (
          <mesh
            key={i}
            position={[i * 0.022, i * 0.005, 0]}
            rotation={[-Math.PI / 2, 0, i * 0.14]}
          >
            <boxGeometry args={[0.145, 0.205, 0.004]} />
            <meshStandardMaterial map={cardBackTex} roughness={0.42} metalness={0.16} />
          </mesh>
        ))}
      </group>

      {/* Dramatic 3D Floating Card-Flip Reveal on CALL LIAR! */}
      {isRevealPhase && challengeResult && (
        <group>
          <pointLight
            position={[0, 1.35, 0.45]}
            intensity={2.4}
            distance={2.6}
            color={challengeResult.wasBluff ? "#F87171" : "#F4CE74"}
          />
          {challengeResult.cards.map((card, idx) => (
            <RevealFlipCard
              key={card.id}
              card={card}
              index={idx}
              total={challengeResult.cards.length}
              valid={isCardValidForTarget(card, challengeResult.targetRank)}
              flipped={revealFlipped}
              cardBackTex={cardBackTex}
            />
          ))}
        </group>
      )}
    </group>
  );
}
