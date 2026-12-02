import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { Billboard, Html, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { SkeletonUtils } from "three-stdlib";
import type { SeatId, SeatPlayer, TargetRank } from "../../types/game";
import type { GameLanguage } from "../../utils/graphicsSettings";
import { formatRankLocalized, getTranslations } from "../../utils/i18n";
import { getCardBackTexture } from "./textures";

export type CharacterArchetype = "braidedWoman" | "pilotWoman" | "robedMan" | "maleAlt";

export const SEAT_AVATAR_URLS: Record<SeatId, string> = {
  0: "/models/male_character_avatar%203.glb",
  1: "/models/female_character_avatar%201.glb",
  2: "/models/female_character_avatar%202.glb",
  3: "/models/male_character_avatar%202.glb"
};

export function getArchetypeForSeat(seatIndex: SeatId): CharacterArchetype {
  switch (seatIndex) {
    case 0:
      return "maleAlt";
    case 1:
      return "braidedWoman";
    case 2:
      return "pilotWoman";
    case 3:
      return "robedMan";
  }
}

const MODEL_URLS: Record<CharacterArchetype, string> = {
  maleAlt: SEAT_AVATAR_URLS[0],
  braidedWoman: SEAT_AVATAR_URLS[1],
  pilotWoman: SEAT_AVATAR_URLS[2],
  robedMan: SEAT_AVATAR_URLS[3]
};

interface OpponentCharacterProps {
  seat: SeatPlayer;
  archetype: CharacterArchetype;
  position: [number, number, number];
  rotationY: number;
  isActiveTurn: boolean;
  isLobby: boolean;
  secondsLeft: number;
  lastPlayAt: number;
  isFlinching: boolean;
  tauntText: string | null;
  activeClaim?: { count: number; rank: TargetRank } | null;
  gameLanguage?: GameLanguage;
}

interface RigHandle {
  clone: THREE.Object3D;
  skeletons: THREE.Skeleton[];
  bones: {
    hips?: THREE.Bone;
    spine?: THREE.Bone;
    spine1?: THREE.Bone;
    spine2?: THREE.Bone;
    neck?: THREE.Bone;
    head?: THREE.Bone;
    leftUpLeg?: THREE.Bone;
    rightUpLeg?: THREE.Bone;
    leftLeg?: THREE.Bone;
    rightLeg?: THREE.Bone;
    leftArm?: THREE.Bone;
    leftForeArm?: THREE.Bone;
    leftHand?: THREE.Bone;
    leftHandIndex1?: THREE.Bone;
    leftHandIndex2?: THREE.Bone;
    leftHandMiddle1?: THREE.Bone;
    leftHandMiddle2?: THREE.Bone;
    leftHandRing1?: THREE.Bone;
    leftHandRing2?: THREE.Bone;
    leftHandPinky1?: THREE.Bone;
    leftHandPinky2?: THREE.Bone;
    leftHandThumb1?: THREE.Bone;
    leftHandThumb2?: THREE.Bone;
    rightArm?: THREE.Bone;
    rightForeArm?: THREE.Bone;
  };
  rest: Record<string, THREE.Euler>;
  signs: {
    upLegForwardX: number;
    legDownX: number;
  };
  scale: number;
  yOffset: number;
  handCardScale: number;
}

class AvatarErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();

function findBone(root: THREE.Object3D, name: string): THREE.Bone | undefined {
  const exact = root.getObjectByName(name);
  if (exact && (exact as THREE.Bone).isBone) return exact as THREE.Bone;
  let found: THREE.Bone | undefined;
  root.traverse((obj) => {
    if (!found && (obj as THREE.Bone).isBone && obj.name.endsWith(name)) {
      found = obj as THREE.Bone;
    }
  });
  return found;
}

function calibrateSeatedRig(sourceScene: THREE.Object3D): RigHandle {
  const clone = SkeletonUtils.clone(sourceScene);
  const skeletonSet = new Set<THREE.Skeleton>();

  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      const skinned = obj as THREE.SkinnedMesh;
      if (skinned.isSkinnedMesh && skinned.skeleton) {
        skeletonSet.add(skinned.skeleton);
      }
    }
  });

  const bones: RigHandle["bones"] = {
    hips: findBone(clone, "Hips"),
    spine: findBone(clone, "Spine"),
    spine1: findBone(clone, "Spine1"),
    spine2: findBone(clone, "Spine2"),
    neck: findBone(clone, "Neck"),
    head: findBone(clone, "Head"),
    leftUpLeg: findBone(clone, "LeftUpLeg"),
    rightUpLeg: findBone(clone, "RightUpLeg"),
    leftLeg: findBone(clone, "LeftLeg"),
    rightLeg: findBone(clone, "RightLeg"),
    leftArm: findBone(clone, "LeftArm"),
    leftForeArm: findBone(clone, "LeftForeArm"),
    leftHand: findBone(clone, "LeftHand") ?? findBone(clone, "LeftHandMiddle1"),
    leftHandIndex1: findBone(clone, "LeftHandIndex1"),
    leftHandIndex2: findBone(clone, "LeftHandIndex2"),
    leftHandMiddle1: findBone(clone, "LeftHandMiddle1"),
    leftHandMiddle2: findBone(clone, "LeftHandMiddle2"),
    leftHandRing1: findBone(clone, "LeftHandRing1"),
    leftHandRing2: findBone(clone, "LeftHandRing2"),
    leftHandPinky1: findBone(clone, "LeftHandPinky1"),
    leftHandPinky2: findBone(clone, "LeftHandPinky2"),
    leftHandThumb1: findBone(clone, "LeftHandThumb1"),
    leftHandThumb2: findBone(clone, "LeftHandThumb2"),
    rightArm: findBone(clone, "RightArm"),
    rightForeArm: findBone(clone, "RightForeArm")
  };

  const rest: Record<string, THREE.Euler> = {};
  (Object.entries(bones) as Array<[string, THREE.Bone | undefined]>).forEach(([key, bone]) => {
    if (bone) rest[key] = bone.rotation.clone();
  });

  // Measure standing height so every RPM avatar scales cleanly (~1.15 around 2.02m)
  const box = new THREE.Box3().setFromObject(clone);
  const standingHeight = box.max.y - box.min.y;
  const scale = standingHeight > 0.2 ? 2.02 / standingHeight : 1.15;

  // Calibrate leg bone rotation signs against this rig's local axes
  let upLegForwardX = 1.4;
  if (bones.leftUpLeg && bones.leftLeg) {
    const r = rest.leftUpLeg;
    bones.leftUpLeg.rotation.set(r.x + 1.4, r.y, r.z);
    clone.updateMatrixWorld(true);
    bones.leftUpLeg.getWorldPosition(_pA);
    bones.leftLeg.getWorldPosition(_pB);
    const zPlus = _pB.z - _pA.z;

    bones.leftUpLeg.rotation.set(r.x - 1.4, r.y, r.z);
    clone.updateMatrixWorld(true);
    bones.leftUpLeg.getWorldPosition(_pA);
    bones.leftLeg.getWorldPosition(_pB);
    const zMinus = _pB.z - _pA.z;

    upLegForwardX = zPlus >= zMinus ? 1.4 : -1.4;
    bones.leftUpLeg.rotation.set(r.x + upLegForwardX, r.y, r.z);
  }

  let legDownX = -1.4;
  if (bones.leftLeg) {
    const foot = findBone(clone, "LeftFoot") ?? bones.leftLeg.children[0];
    if (foot) {
      const r = rest.leftLeg;
      bones.leftLeg.rotation.set(r.x + 1.4, r.y, r.z);
      clone.updateMatrixWorld(true);
      bones.leftLeg.getWorldPosition(_pA);
      foot.getWorldPosition(_pB);
      const yPlus = _pB.y - _pA.y;

      bones.leftLeg.rotation.set(r.x - 1.4, r.y, r.z);
      clone.updateMatrixWorld(true);
      bones.leftLeg.getWorldPosition(_pA);
      foot.getWorldPosition(_pB);
      const yMinus = _pB.y - _pA.y;

      legDownX = yPlus <= yMinus ? 1.4 : -1.4;
    }
  }

  // Apply initial seated leg & arm posture
  if (bones.leftUpLeg && rest.leftUpLeg) {
    bones.leftUpLeg.rotation.set(rest.leftUpLeg.x + upLegForwardX, rest.leftUpLeg.y + 0.08, rest.leftUpLeg.z);
  }
  if (bones.rightUpLeg && rest.rightUpLeg) {
    bones.rightUpLeg.rotation.set(rest.rightUpLeg.x + upLegForwardX, rest.rightUpLeg.y - 0.08, rest.rightUpLeg.z);
  }
  if (bones.leftLeg && rest.leftLeg) {
    bones.leftLeg.rotation.set(rest.leftLeg.x + legDownX, rest.leftLeg.y, rest.leftLeg.z);
  }
  if (bones.rightLeg && rest.rightLeg) {
    bones.rightLeg.rotation.set(rest.rightLeg.x + legDownX, rest.rightLeg.y, rest.rightLeg.z);
  }
  if (bones.leftArm) bones.leftArm.rotation.set(-0.92, 0.18, 0.55);
  if (bones.leftForeArm) bones.leftForeArm.rotation.set(-1.05, 0.42, 0.72);
  if (bones.rightArm) bones.rightArm.rotation.set(-0.52, 0, -1.05);
  if (bones.rightForeArm) bones.rightForeArm.rotation.set(-0.48, 0, 0);

  // Position hips below the 0.78m table surface so shoulders sit comfortably above the table edge
  clone.updateMatrixWorld(true);
  let yOffset = -0.58;
  if (bones.hips) {
    bones.hips.getWorldPosition(_pA);
    yOffset = 0.42 - _pA.y * scale;
  }

  let handCardScale = 1 / scale;
  if (bones.leftHand) {
    bones.leftHand.getWorldScale(_pB);
    if (_pB.y > 0.0001) {
      handCardScale = 1 / (_pB.y * scale);
    }
  }

  return {
    clone,
    skeletons: Array.from(skeletonSet),
    bones,
    rest,
    signs: {
      upLegForwardX,
      legDownX
    },
    scale,
    yOffset,
    handCardScale
  };
}

function LoadedRpmCharacter({
  archetype,
  seat,
  isActiveTurn,
  isLobby,
  lastPlayAt,
  isFlinching,
  tauntText
}: {
  archetype: CharacterArchetype;
  seat: SeatPlayer;
  isActiveTurn: boolean;
  isLobby: boolean;
  lastPlayAt: number;
  isFlinching: boolean;
  tauntText: string | null;
  activeClaim?: { count: number; rank: TargetRank } | null;
  gameLanguage?: GameLanguage;
}) {
  const { scene } = useGLTF(MODEL_URLS[archetype]);
  const rig = useMemo(() => calibrateSeatedRig(scene), [scene]);
  const cardBackTex = useMemo(() => getCardBackTexture(4), []);

  const playAnimRef = useRef(0);
  const prevPlayAtRef = useRef(lastPlayAt);
  const flinchTimerRef = useRef(0);
  const prevFlinchRef = useRef(isFlinching);

  // Parent fanned 3D gold-backed cards directly to the cloned LeftHand bone
  const isFinished = Boolean(seat.finishRank);
  const visibleCards =
    seat.eliminated || isFinished ? 0 : isLobby ? 3 : Math.max(0, Math.min(seat.cardCount, 8));

  const cardFanGroup = useMemo(() => {
    const group = new THREE.Group();
    group.position.set(0.015, 0.085, 0.042);
    group.rotation.set(0.28, 0.16, -0.14);
    group.scale.setScalar(rig.handCardScale);

    const cardGeo = new THREE.BoxGeometry(0.125, 0.182, 0.0045);
    const cardMat = new THREE.MeshStandardMaterial({
      map: cardBackTex,
      roughness: 0.38,
      metalness: 0.18
    });

    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(cardGeo, cardMat);
      mesh.castShadow = true;
      group.add(mesh);
    }

    return group;
  }, [cardBackTex, rig.handCardScale]);

  useEffect(() => {
    const hand = rig.bones.leftHand;
    if (!hand) return;
    hand.add(cardFanGroup);
    return () => {
      hand.remove(cardFanGroup);
    };
  }, [rig, cardFanGroup]);

  useEffect(() => {
    cardFanGroup.visible = visibleCards > 0;
    const mid = (visibleCards - 1) / 2;
    cardFanGroup.children.forEach((child, i) => {
      child.visible = i < visibleCards;
      if (child.visible) {
        const offset = i - mid;
        child.position.set(offset * 0.038, Math.abs(offset) * -0.007, i * 0.0045);
        child.rotation.set(0, 0, -offset * 0.18);
      }
    });
  }, [cardFanGroup, visibleCards]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const seatIndex = seat.seatId;
    const { bones, rest, signs, skeletons } = rig;

    if (lastPlayAt && lastPlayAt !== prevPlayAtRef.current) {
      prevPlayAtRef.current = lastPlayAt;
      playAnimRef.current = 1.0;
    }
    if (isFlinching && !prevFlinchRef.current) {
      flinchTimerRef.current = 1.0;
    }
    prevFlinchRef.current = isFlinching;

    if (playAnimRef.current > 0) {
      playAnimRef.current = Math.max(0, playAnimRef.current - delta * 1.65);
    }
    if (flinchTimerRef.current > 0) {
      flinchTimerRef.current = Math.max(0, flinchTimerRef.current - delta * 0.65);
    }

    const isPlaying = playAnimRef.current > 0.01;
    const isCaughtLying = isFlinching || flinchTimerRef.current > 0.05;
    const flinchWave = flinchTimerRef.current > 0.05 ? Math.sin(flinchTimerRef.current * Math.PI) : 0;
    const tossWave = isPlaying ? Math.sin(playAnimRef.current * Math.PI) : 0;

    // 1. Seated legs (~1.4 rad forward thighs, ~1.4 rad bent-down shins)
    if (bones.leftUpLeg && rest.leftUpLeg) {
      bones.leftUpLeg.rotation.set(
        rest.leftUpLeg.x + signs.upLegForwardX,
        rest.leftUpLeg.y + 0.08,
        rest.leftUpLeg.z
      );
    }
    if (bones.rightUpLeg && rest.rightUpLeg) {
      bones.rightUpLeg.rotation.set(
        rest.rightUpLeg.x + signs.upLegForwardX,
        rest.rightUpLeg.y - 0.08,
        rest.rightUpLeg.z
      );
    }
    if (bones.leftLeg && rest.leftLeg) {
      bones.leftLeg.rotation.set(rest.leftLeg.x + signs.legDownX, rest.leftLeg.y, rest.leftLeg.z);
    }
    if (bones.rightLeg && rest.rightLeg) {
      bones.rightLeg.rotation.set(rest.rightLeg.x + signs.legDownX, rest.rightLeg.y, rest.rightLeg.z);
    }

    // 2. Clearly noticeable breathing on Spine1 / Spine2 + turn lean + recoil
    const breath = Math.sin(t * 2.0 + seatIndex) * 0.05;
    const leanX = seat.eliminated
      ? 0.2
      : isCaughtLying
        ? -0.38 * Math.max(flinchWave, 0.45)
        : isActiveTurn
          ? 0.16
          : 0.04;

    if (bones.spine && rest.spine) {
      bones.spine.rotation.x = THREE.MathUtils.damp(
        bones.spine.rotation.x,
        rest.spine.x + leanX * 0.45,
        6,
        delta
      );
    }
    if (bones.spine1 && rest.spine1) {
      bones.spine1.rotation.x = THREE.MathUtils.damp(
        bones.spine1.rotation.x,
        rest.spine1.x + leanX * 0.35 + breath,
        7,
        delta
      );
    }
    if (bones.spine2 && rest.spine2) {
      bones.spine2.rotation.x = THREE.MathUtils.damp(
        bones.spine2.rotation.x,
        rest.spine2.x + leanX * 0.25 + breath * 0.9,
        7,
        delta
      );
    }

    // 3. Clearly noticeable head glances on Neck / Head (or thoughtful card-check tilt when bot is thinking)
    const isBotThinking = isActiveTurn && seat.isBot && !isLobby && !seat.finishRank && !seat.eliminated;
    const glanceYaw = seat.eliminated
      ? 0
      : isCaughtLying
        ? Math.sin(t * 26) * 0.24
        : isBotThinking
          ? -0.2 + Math.sin(t * 1.4 + seatIndex) * 0.1
          : Math.sin(t * 0.9 + seatIndex * 2) * 0.14;

    const headPitch = seat.eliminated
      ? 0.42
      : isCaughtLying
        ? -0.34 * Math.max(flinchWave, 0.45)
        : isBotThinking
          ? 0.28 + Math.sin(t * 1.8 + seatIndex) * 0.05
          : (isActiveTurn ? 0.14 : 0.05) + Math.sin(t * 1.1 + seatIndex) * 0.04;

    const headTiltZ = isBotThinking ? Math.sin(t * 1.3 + seatIndex) * 0.08 : 0;

    if (bones.neck && rest.neck) {
      bones.neck.rotation.y = THREE.MathUtils.damp(
        bones.neck.rotation.y,
        rest.neck.y + glanceYaw * 0.45,
        5,
        delta
      );
      bones.neck.rotation.x = THREE.MathUtils.damp(
        bones.neck.rotation.x,
        rest.neck.x + headPitch * 0.4,
        5,
        delta
      );
    }
    if (bones.head && rest.head) {
      bones.head.rotation.y = THREE.MathUtils.damp(
        bones.head.rotation.y,
        rest.head.y + glanceYaw * 0.85,
        5,
        delta
      );
      bones.head.rotation.x = THREE.MathUtils.damp(
        bones.head.rotation.x,
        rest.head.x + headPitch * 0.65 + (tauntText ? Math.sin(t * 10) * 0.05 : 0),
        5,
        delta
      );
      bones.head.rotation.z = THREE.MathUtils.damp(
        bones.head.rotation.z,
        rest.head.z + headTiltZ,
        5,
        delta
      );
    }

    // 4. LeftArm, LeftForeArm & LeftHand fingers posed to grip cards above table rim
    if (bones.leftArm) {
      bones.leftArm.rotation.set(-0.92 + Math.sin(t * 2.0 + seatIndex) * 0.03, 0.18, 0.55);
    }
    if (bones.leftForeArm) {
      bones.leftForeArm.rotation.set(-1.05, 0.42, 0.72);
    }

    // Curl left fingers slightly to grip the bottom edge of the fanned cards
    const curl1 = 0.52;
    const curl2 = 0.72;
    if (bones.leftHandIndex1 && rest.leftHandIndex1) bones.leftHandIndex1.rotation.x = rest.leftHandIndex1.x + curl1;
    if (bones.leftHandIndex2 && rest.leftHandIndex2) bones.leftHandIndex2.rotation.x = rest.leftHandIndex2.x + curl2;
    if (bones.leftHandMiddle1 && rest.leftHandMiddle1) bones.leftHandMiddle1.rotation.x = rest.leftHandMiddle1.x + curl1;
    if (bones.leftHandMiddle2 && rest.leftHandMiddle2) bones.leftHandMiddle2.rotation.x = rest.leftHandMiddle2.x + curl2;
    if (bones.leftHandRing1 && rest.leftHandRing1) bones.leftHandRing1.rotation.x = rest.leftHandRing1.x + curl1;
    if (bones.leftHandRing2 && rest.leftHandRing2) bones.leftHandRing2.rotation.x = rest.leftHandRing2.x + curl2;
    if (bones.leftHandPinky1 && rest.leftHandPinky1) bones.leftHandPinky1.rotation.x = rest.leftHandPinky1.x + curl1;
    if (bones.leftHandPinky2 && rest.leftHandPinky2) bones.leftHandPinky2.rotation.x = rest.leftHandPinky2.x + curl2;
    if (bones.leftHandThumb1 && rest.leftHandThumb1) bones.leftHandThumb1.rotation.z = rest.leftHandThumb1.z - 0.35;
    if (bones.leftHandThumb2 && rest.leftHandThumb2) bones.leftHandThumb2.rotation.z = rest.leftHandThumb2.z - 0.35;

    // 5. RightArm & RightForeArm extended toward table rim, reaching forward when playing
    if (bones.rightArm) {
      const targetArmX = seat.eliminated
        ? -0.25
        : isCaughtLying
          ? -0.85 * Math.max(flinchWave, 0.4)
          : -0.52 - tossWave * 0.65;
      const targetArmZ = -1.05 + (isCaughtLying ? 0.3 * Math.max(flinchWave, 0.4) : 0);
      bones.rightArm.rotation.x = THREE.MathUtils.damp(bones.rightArm.rotation.x, targetArmX, 9, delta);
      bones.rightArm.rotation.z = THREE.MathUtils.damp(bones.rightArm.rotation.z, targetArmZ, 9, delta);
      bones.rightArm.rotation.y = 0;
    }
    if (bones.rightForeArm) {
      const targetForeX = seat.eliminated
        ? -0.3
        : isCaughtLying
          ? -1.2
          : -0.48 - tossWave * 0.45;
      bones.rightForeArm.rotation.x = THREE.MathUtils.damp(
        bones.rightForeArm.rotation.x,
        targetForeX,
        9,
        delta
      );
    }

    // 6. Update skinned mesh skeletons so LeftHand & cardFanGroup stay 100% locked
    rig.clone.updateMatrixWorld(true);
    for (let i = 0; i < skeletons.length; i++) {
      skeletons[i].update();
    }
  });

  return (
    <primitive
      object={rig.clone}
      position={[0, rig.yOffset, 0.04]}
      scale={rig.scale}
    />
  );
}

function FallbackSilhouette({ seat }: { seat: SeatPlayer }) {
  return (
    <group position={[0, 0.65, 0]}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.18, 0.15, 0.5, 10]} />
        <meshStandardMaterial color={seat.eliminated ? "#2E1C1A" : "#3E2719"} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.66, 0]} castShadow>
        <sphereGeometry args={[0.13, 12, 12]} />
        <meshStandardMaterial color="#8A6852" roughness={0.75} />
      </mesh>
    </group>
  );
}

export function OpponentCharacter({
  seat,
  archetype,
  position,
  rotationY,
  isActiveTurn,
  isLobby,
  secondsLeft,
  lastPlayAt,
  isFlinching,
  tauntText,
  activeClaim,
  gameLanguage = "en"
}: OpponentCharacterProps) {
  const t = getTranslations(gameLanguage);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <AvatarErrorBoundary fallback={<FallbackSilhouette seat={seat} />}>
        <Suspense fallback={<FallbackSilhouette seat={seat} />}>
          <LoadedRpmCharacter
            archetype={archetype}
            seat={seat}
            isActiveTurn={isActiveTurn}
            isLobby={isLobby}
            lastPlayAt={lastPlayAt}
            isFlinching={isFlinching}
            tauntText={tauntText}
          />
        </Suspense>
      </AvatarErrorBoundary>

      {/* Camera-Facing Square Claim Plaque Above Character's Head */}
      {activeClaim && (
        <Billboard
          follow={true}
          lockX={false}
          lockY={false}
          lockZ={false}
          position={[0, 2.04, 0]}
        >
          <Html center distanceFactor={4.4} zIndexRange={[14, 0]} style={{ pointerEvents: "none" }}>
            <div
              className="w-[70px] h-[70px] rounded-xl bg-[#FAF8F2] border-2 border-[#1A1512] shadow-[0_8px_22px_rgba(0,0,0,0.8)] flex items-center justify-center gap-1 select-none"
              aria-label={`Claimed ${activeClaim.count} ${activeClaim.rank}`}
            >
              <span className="font-mono-tabular text-2xl font-black leading-none text-[#111111]">
                {activeClaim.count}
              </span>
              <span className="font-display text-2xl font-black leading-none text-[#DC2626]">
                {activeClaim.rank}
              </span>
            </div>
          </Html>
        </Billboard>
      )}

      {/* Compact 3D Speech Bubble beside Character's Head/Shoulder */}
      {tauntText && (
        <Html
          position={[0.38, 1.48, 0.08]}
          center
          distanceFactor={4.5}
          zIndexRange={[12, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div
            dir={gameLanguage === "ar" ? "rtl" : "ltr"}
            className="relative max-w-[122px] px-2 py-1 rounded-xl bg-[#FAF8F2]/96 text-[#14100C] text-[10.5px] leading-tight font-bold shadow-lg border border-[#D4A34A]/85 text-center break-words select-none"
          >
            <span>{tauntText}</span>
            {/* Tiny pointer tail aimed toward the character's mouth */}
            <span
              aria-hidden="true"
              className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-0 h-0 border-y-[4px] border-y-transparent border-r-[6px] border-r-[#FAF8F2]"
            />
          </div>
        </Html>
      )}

      {/* Compact Floating 3D Nameplate & Card-Count Tag Above Character's Head */}
      <Html
        position={[0, 1.7, 0]}
        center
        distanceFactor={4.5}
        zIndexRange={[10, 0]}
        style={{ pointerEvents: "none" }}
      >
        <div className="flex flex-col items-center select-none">
          <div
            dir={gameLanguage === "ar" ? "rtl" : "ltr"}
            className={`px-2 py-0.5 rounded-lg border text-center whitespace-nowrap transition-all ${
              seat.finishRank
                ? "bg-[#193322]/92 border-[#4ADE80]/60 text-[#BBF7D0] shadow-md"
                : isActiveTurn
                  ? "bg-[#241B11]/95 border-[#F1C974] text-[#F7F2E7] shadow-[0_0_14px_rgba(241,201,116,0.55)]"
                  : "bg-[#120F0D]/88 border-white/15 text-[#E5DDD0] shadow-md"
            }`}
          >
            <div className="text-[11px] font-bold tracking-wide flex items-center justify-center gap-1.5 leading-tight">
              <span>{seat.username}</span>
              {!seat.isBot && (
                <span className="px-1 py-px rounded bg-[#D4A34A]/20 border border-[#D4A34A]/45 text-[9px] font-semibold text-[#F1C974]">
                  P{seat.seatId + 1}
                </span>
              )}
              {seat.finishRank ? (
                <span className="font-mono-tabular text-[10px] text-[#86EFAC]">
                  {formatRankLocalized(seat.finishRank, gameLanguage)}
                </span>
              ) : !isLobby ? (
                <span className="font-mono-tabular text-[10px] text-[#F1C974]">
                  {seat.cardCount} {seat.cardCount === 1 ? t.cardWord : t.cardsWord}
                </span>
              ) : null}
            </div>
            {isLobby ? (
              <div
                className={`text-[9px] font-medium leading-tight ${
                  seat.ready ? "text-[#86EFAC]" : "text-[#A69A8A]"
                }`}
              >
                {seat.ready ? t.ready : t.wait}
              </div>
            ) : isActiveTurn ? (
              <div className="text-[9px] font-mono-tabular font-bold text-[#F1C974] flex items-center justify-center gap-1 leading-tight">
                <span>{seat.isBot ? t.thinking : t.acting}</span>
                {seat.isBot ? (
                  <span className="inline-flex tracking-widest animate-pulse">•••</span>
                ) : (
                  <span>· {secondsLeft}s</span>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </Html>
    </group>
  );
}

useGLTF.preload(MODEL_URLS.braidedWoman);
useGLTF.preload(MODEL_URLS.pilotWoman);
useGLTF.preload(MODEL_URLS.robedMan);
useGLTF.preload(MODEL_URLS.maleAlt);
