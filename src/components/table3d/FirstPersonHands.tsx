import {
  Component,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
  type RefObject
} from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { SkeletonUtils } from "three-stdlib";
import type { Card, SeatId } from "../../types/game";
import type { CameraMode } from "../../utils/graphicsSettings";
import { SEAT_AVATAR_URLS } from "./OpponentCharacter";
import { getCardBackTexture, getCardFaceTexture } from "./textures";

interface FirstPersonHandsProps {
  mySeatIndex: SeatId;
  myHand: Card[];
  selectedIds: string[];
  canSelectCards: boolean;
  onToggleCard: (cardId: string) => void;
  lookOffset: { yaw: number; pitch: number };
  zoomLevel: 1 | 2;
  inspectCards: boolean;
  playAnimTrigger: number;
  slamAnimTrigger: number;
  isRevealPhase: boolean;
  eliminated: boolean;
  cameraMode?: CameraMode;
  activeTurnRelativeSeat?: 0 | 1 | 2 | 3 | null;
  isChoosingCards?: boolean;
}

const _targetLookAt = new THREE.Vector3();
const _baseCamPos = new THREE.Vector3();
const _curLookAt = new THREE.Vector3(0, 1.0, -0.35);
const _pA = new THREE.Vector3();
const _pB = new THREE.Vector3();

class PlayerAvatarErrorBoundary extends Component<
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

interface InteractiveHandCardProps {
  card: Card;
  index: number;
  total: number;
  selected: boolean;
  canSelect: boolean;
  onToggle: (cardId: string) => void;
  cardBackTex: THREE.CanvasTexture;
}

function InteractiveHandCard({
  card,
  index,
  total,
  selected,
  canSelect,
  onToggle,
  cardBackTex
}: InteractiveHandCardProps) {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const tapStartRef = useRef<{ x: number; y: number } | null>(null);

  const faceTex = useMemo(() => getCardFaceTexture(card.rank, card.suit, 8), [card.rank, card.suit]);

  const mid = (total - 1) / 2;
  const offset = index - mid;
  const baseX = offset * 0.082;
  const baseY = -Math.abs(offset) * 0.015;
  const baseZ = index * 0.007;
  const baseRotZ = -offset * 0.135;

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const liftY = selected ? 0.092 : hovered && canSelect ? 0.035 : 0;
    const pushZ = selected ? 0.04 : hovered && canSelect ? 0.016 : 0;
    const tiltX = selected ? -0.09 : 0;

    groupRef.current.position.x = THREE.MathUtils.damp(groupRef.current.position.x, baseX, 11, delta);
    groupRef.current.position.y = THREE.MathUtils.damp(
      groupRef.current.position.y,
      baseY + liftY,
      12,
      delta
    );
    groupRef.current.position.z = THREE.MathUtils.damp(
      groupRef.current.position.z,
      baseZ + pushZ,
      12,
      delta
    );
    groupRef.current.rotation.z = THREE.MathUtils.damp(
      groupRef.current.rotation.z,
      baseRotZ,
      10,
      delta
    );
    groupRef.current.rotation.x = THREE.MathUtils.damp(groupRef.current.rotation.x, tiltX, 10, delta);
  });

  const materials = useMemo(() => {
    const edgeMat = new THREE.MeshStandardMaterial({
      color: selected ? "#F1C974" : "#E5D9C3",
      roughness: 0.65
    });
    const frontMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.36,
      metalness: 0.04,
      emissive: selected
        ? new THREE.Color("#D4A34A")
        : hovered
          ? new THREE.Color("#523C18")
          : new THREE.Color("#000000"),
      emissiveIntensity: selected ? 0.24 : hovered ? 0.14 : 0
    });
    const backMat = new THREE.MeshStandardMaterial({
      map: cardBackTex,
      roughness: 0.42,
      metalness: 0.18
    });
    return [edgeMat, edgeMat, edgeMat, edgeMat, frontMat, backMat];
  }, [faceTex, cardBackTex, selected, hovered]);

  return (
    <group
      ref={groupRef}
      position={[baseX, baseY, baseZ]}
      rotation={[0, 0, baseRotZ]}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (canSelect) {
          setHovered(true);
          document.body.style.cursor = "pointer";
        }
      }}
      onPointerOut={() => {
        setHovered(false);
        tapStartRef.current = null;
        document.body.style.cursor = "auto";
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (canSelect) {
          tapStartRef.current = { x: e.clientX, y: e.clientY };
        }
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        if (!canSelect || !tapStartRef.current) return;
        const dx = e.clientX - tapStartRef.current.x;
        const dy = e.clientY - tapStartRef.current.y;
        tapStartRef.current = null;
        if (Math.hypot(dx, dy) < 18) {
          onToggle(card.id);
        }
      }}
    >
      <mesh material={materials} castShadow>
        <boxGeometry args={[0.155, 0.224, 0.0045]} />
      </mesh>
    </group>
  );
}

/**
 * Integrates the 4th Ready Player Me character (/models/male_character_avatar 3.glb)
 * into the local player's seat (Seat 0 / front seat). Hides Neck & Head bones so the
 * seated first-person camera has zero obstruction while keeping real 3D shoulders,
 * torso, and animated arms aligned with the foreground card hand and table.
 */
const HEAD_AND_TORSO_PART_PATTERN =
  /head|hair|glass|eyewear|eye|teeth|tooth|neck|beard|mustache|brow|lash|face|hat|mask|ear|outfit|body|shoulder|spine/i;

function hasHiddenAncestor(obj: THREE.Object3D): boolean {
  let curr: THREE.Object3D | null = obj.parent;
  while (curr) {
    if (HEAD_AND_TORSO_PART_PATTERN.test(curr.name)) return true;
    curr = curr.parent;
  }
  return false;
}

function FirstPersonPlayerAvatar({
  mySeatIndex,
  inspectCards,
  eliminated,
  playProgressRef,
  slamProgressRef
}: {
  mySeatIndex: SeatId;
  inspectCards: boolean;
  eliminated: boolean;
  playProgressRef: MutableRefObject<number>;
  slamProgressRef: MutableRefObject<number>;
}) {
  const { scene } = useGLTF(SEAT_AVATAR_URLS[mySeatIndex]);

  const rig = useMemo(() => {
    const clone = SkeletonUtils.clone(scene);

    clone.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        // Hide head, hair, glasses, eyes, teeth, and torso/outfit/shoulder meshes
        // so only hands (if separate) remain and zero wedges block the bottom view.
        const isHiddenMesh =
          HEAD_AND_TORSO_PART_PATTERN.test(obj.name) || hasHiddenAncestor(obj);
        if (isHiddenMesh) {
          mesh.visible = false;
          mesh.castShadow = false;
        } else {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
        }
      }
      if ((obj as THREE.Bone).isBone && /head|neck|eye|jaw|teeth|hair|glass/i.test(obj.name)) {
        obj.scale.setScalar(0.0001);
      }
    });

    const bones = {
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
      rightArm: findBone(clone, "RightArm"),
      rightForeArm: findBone(clone, "RightForeArm")
    };

    const rest: Record<string, THREE.Euler> = {};
    (Object.entries(bones) as Array<[string, THREE.Bone | undefined]>).forEach(([k, b]) => {
      if (b) rest[k] = b.rotation.clone();
    });

    // Hide head & neck so the first-person eye-level camera never clips inside the avatar's head
    if (bones.neck) bones.neck.scale.setScalar(0.0001);
    if (bones.head) bones.head.scale.setScalar(0.0001);

    const box = new THREE.Box3().setFromObject(clone);
    const standingHeight = box.max.y - box.min.y;
    const scale = standingHeight > 0.2 ? 2.08 / standingHeight : 1.18;

    // Calibrate leg and arm bone signs
    let upLegForwardX = -1.45;
    if (bones.leftUpLeg && bones.leftLeg) {
      const r = rest.leftUpLeg;
      bones.leftUpLeg.rotation.set(r.x + 1.45, r.y, r.z);
      clone.updateMatrixWorld(true);
      bones.leftUpLeg.getWorldPosition(_pA);
      bones.leftLeg.getWorldPosition(_pB);
      const zPlus = _pB.z - _pA.z;

      bones.leftUpLeg.rotation.set(r.x - 1.45, r.y, r.z);
      clone.updateMatrixWorld(true);
      bones.leftUpLeg.getWorldPosition(_pA);
      bones.leftLeg.getWorldPosition(_pB);
      const zMinus = _pB.z - _pA.z;

      upLegForwardX = zPlus >= zMinus ? 1.45 : -1.45;
      bones.leftUpLeg.rotation.set(r.x + upLegForwardX, r.y, r.z);
    }

    let legDownX = 1.45;
    if (bones.leftLeg) {
      const foot = findBone(clone, "LeftFoot") ?? bones.leftLeg.children[0];
      if (foot) {
        const r = rest.leftLeg;
        bones.leftLeg.rotation.set(r.x + 1.45, r.y, r.z);
        clone.updateMatrixWorld(true);
        bones.leftLeg.getWorldPosition(_pA);
        foot.getWorldPosition(_pB);
        const yPlus = _pB.y - _pA.y;

        bones.leftLeg.rotation.set(r.x - 1.45, r.y, r.z);
        clone.updateMatrixWorld(true);
        bones.leftLeg.getWorldPosition(_pA);
        foot.getWorldPosition(_pB);
        const yMinus = _pB.y - _pA.y;

        legDownX = yPlus <= yMinus ? 1.45 : -1.45;
      }
    }

    let leftArmDownZ = -1.12;
    if (bones.leftArm && bones.leftForeArm) {
      const r = rest.leftArm;
      bones.leftArm.rotation.set(r.x, r.y, r.z + 1.12);
      clone.updateMatrixWorld(true);
      bones.leftArm.getWorldPosition(_pA);
      bones.leftForeArm.getWorldPosition(_pB);
      const yPlus = _pB.y - _pA.y;

      bones.leftArm.rotation.set(r.x, r.y, r.z - 1.12);
      clone.updateMatrixWorld(true);
      bones.leftArm.getWorldPosition(_pA);
      bones.leftForeArm.getWorldPosition(_pB);
      const yMinus = _pB.y - _pA.y;

      leftArmDownZ = yPlus <= yMinus ? 1.12 : -1.12;
    }

    let rightArmDownZ = 1.12;
    if (bones.rightArm && bones.rightForeArm) {
      const r = rest.rightArm;
      bones.rightArm.rotation.set(r.x, r.y, r.z + 1.12);
      clone.updateMatrixWorld(true);
      bones.rightArm.getWorldPosition(_pA);
      bones.rightForeArm.getWorldPosition(_pB);
      const yPlus = _pB.y - _pA.y;

      bones.rightArm.rotation.set(r.x, r.y, r.z - 1.12);
      clone.updateMatrixWorld(true);
      bones.rightArm.getWorldPosition(_pA);
      bones.rightForeArm.getWorldPosition(_pB);
      const yMinus = _pB.y - _pA.y;

      rightArmDownZ = yPlus <= yMinus ? 1.12 : -1.12;
    }

    // Apply seated leg posture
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

    clone.updateMatrixWorld(true);
    let yOffset = -0.44;
    if (bones.hips) {
      bones.hips.getWorldPosition(_pA);
      yOffset = 0.52 - _pA.y * scale;
    }

    return {
      clone,
      bones,
      rest,
      signs: { leftArmDownZ, rightArmDownZ },
      scale,
      yOffset
    };
  }, [scene]);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const { bones, rest, signs } = rig;
    const tossWave = Math.sin(playProgressRef.current * Math.PI);
    const slamWave = Math.sin(slamProgressRef.current * Math.PI);

    const breath = Math.sin(t * 1.45) * 0.016;
    if (bones.spine1 && rest.spine1) {
      bones.spine1.rotation.x = THREE.MathUtils.damp(bones.spine1.rotation.x, rest.spine1.x + breath, 6, delta);
    }

    // Left arm & forearm hold the foreground card fan
    if (bones.leftArm && rest.leftArm) {
      const targetArmX = eliminated ? rest.leftArm.x + 0.15 : rest.leftArm.x + (inspectCards ? 0.65 : 0.52);
      const targetArmY = rest.leftArm.y + (inspectCards ? 0.22 : 0.06);
      bones.leftArm.rotation.x = THREE.MathUtils.damp(bones.leftArm.rotation.x, targetArmX, 8, delta);
      bones.leftArm.rotation.y = THREE.MathUtils.damp(bones.leftArm.rotation.y, targetArmY, 8, delta);
      bones.leftArm.rotation.z = THREE.MathUtils.damp(
        bones.leftArm.rotation.z,
        rest.leftArm.z + signs.leftArmDownZ,
        8,
        delta
      );
    }
    if (bones.leftForeArm && rest.leftForeArm) {
      const targetForeX = eliminated ? rest.leftForeArm.x - 0.35 : rest.leftForeArm.x - (inspectCards ? 1.15 : 0.92);
      bones.leftForeArm.rotation.x = THREE.MathUtils.damp(bones.leftForeArm.rotation.x, targetForeX, 8, delta);
      bones.leftForeArm.rotation.y = THREE.MathUtils.damp(bones.leftForeArm.rotation.y, rest.leftForeArm.y + 0.25, 8, delta);
    }

    // Right arm & forearm hover near table edge, sweep forward to play, or slam on CALL LIAR!
    if (bones.rightArm && rest.rightArm) {
      const targetArmX = rest.rightArm.x + 0.42 + tossWave * 0.58 + slamWave * 0.28;
      const targetArmZ = rest.rightArm.z + signs.rightArmDownZ - slamWave * 0.15;
      bones.rightArm.rotation.x = THREE.MathUtils.damp(bones.rightArm.rotation.x, targetArmX, 12, delta);
      bones.rightArm.rotation.z = THREE.MathUtils.damp(bones.rightArm.rotation.z, targetArmZ, 12, delta);
    }
    if (bones.rightForeArm && rest.rightForeArm) {
      const targetForeX = rest.rightForeArm.x - 0.84 + tossWave * 0.48 - slamWave * 0.3;
      bones.rightForeArm.rotation.x = THREE.MathUtils.damp(bones.rightForeArm.rotation.x, targetForeX, 12, delta);
    }
  });

  return (
    <primitive
      object={rig.clone}
      position={[0, rig.yOffset - 0.22, 1.94]}
      rotation={[0, Math.PI, 0]}
      scale={rig.scale}
    />
  );
}

function ProceduralFallbackArms({
  leftRigRef,
  rightRigRef
}: {
  leftRigRef: RefObject<THREE.Group | null>;
  rightRigRef: RefObject<THREE.Group | null>;
}) {
  return (
    <group>
      {/* Fallback Left Forearm */}
      {leftRigRef.current && null}
      <group position={[-0.28, 0.94, 1.12]} rotation={[-0.28, 0.32, -0.06]}>
        <mesh position={[-0.14, -0.24, 0.18]} rotation={[0.52, -0.28, -0.45]} castShadow>
          <cylinderGeometry args={[0.056, 0.072, 0.42, 12]} />
          <meshStandardMaterial color="#231D19" roughness={0.86} />
        </mesh>
      </group>
      {/* Fallback Right Forearm */}
      {rightRigRef.current && null}
      <group position={[0.38, 0.86, 1.16]} rotation={[-0.18, -0.35, 0.08]}>
        <mesh position={[0.12, -0.1, 0.24]} rotation={[1.05, 0.22, 0.35]} castShadow>
          <cylinderGeometry args={[0.056, 0.072, 0.44, 12]} />
          <meshStandardMaterial color="#231D19" roughness={0.86} />
        </mesh>
      </group>
    </group>
  );
}

export function FirstPersonHands({
  mySeatIndex,
  myHand,
  selectedIds,
  canSelectCards,
  onToggleCard,
  lookOffset,
  zoomLevel,
  inspectCards,
  playAnimTrigger,
  slamAnimTrigger,
  isRevealPhase,
  eliminated,
  cameraMode = "locked",
  activeTurnRelativeSeat = null,
  isChoosingCards = false
}: FirstPersonHandsProps) {
  const { camera } = useThree();
  const leftRigRef = useRef<THREE.Group>(null);
  const rightRigRef = useRef<THREE.Group>(null);
  const tossedCardRef = useRef<THREE.Mesh>(null);

  const playProgressRef = useRef(0);
  const prevPlayTriggerRef = useRef(playAnimTrigger);
  const slamProgressRef = useRef(0);
  const prevSlamTriggerRef = useRef(slamAnimTrigger);

  const cardBackTex = useMemo(() => getCardBackTexture(8), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const perspCam = camera as THREE.PerspectiveCamera;

    // Trigger right-arm sweep forward when playing cards
    if (playAnimTrigger !== prevPlayTriggerRef.current) {
      prevPlayTriggerRef.current = playAnimTrigger;
      playProgressRef.current = 1.0;
    }
    if (playProgressRef.current > 0) {
      playProgressRef.current = Math.max(0, playProgressRef.current - delta * 1.9);
    }

    // Trigger right-arm table slam when calling LIAR
    if (slamAnimTrigger !== prevSlamTriggerRef.current) {
      prevSlamTriggerRef.current = slamAnimTrigger;
      slamProgressRef.current = 1.0;
    }
    if (slamProgressRef.current > 0) {
      slamProgressRef.current = Math.max(0, slamProgressRef.current - delta * 2.1);
    }

    // ======================================================================
    // SEATED EYE-LEVEL FIRST-PERSON CAMERA (FOV 58, BREATHING, FREE-LOOK)
    // ======================================================================
    const breatheY = Math.sin(t * 1.45) * 0.01;
    const breatheX = Math.cos(t * 0.72) * 0.005;

    const slamShake =
      slamProgressRef.current > 0.3 && slamProgressRef.current < 0.7
        ? Math.sin(t * 75) * 0.02
        : 0;

    const effectiveInspect =
      inspectCards || (cameraMode === "locked" && isChoosingCards && !isRevealPhase);

    let targetFov = 58;
    let camZ = 1.56;
    let baseCamY = 1.26;
    let yaw = 0;
    let pitch = -0.14;

    if (cameraMode === "free") {
      targetFov = isRevealPhase ? 46 : zoomLevel === 2 ? 32 : inspectCards ? 50 : 58;
      camZ = zoomLevel === 2 ? 1.38 : inspectCards ? 1.52 : 1.56;
      baseCamY = inspectCards ? 1.22 : 1.26;
      yaw = isRevealPhase ? 0 : inspectCards ? -0.16 : lookOffset.yaw;
      pitch = isRevealPhase ? -0.18 : inspectCards ? -0.44 : -0.14 + lookOffset.pitch;
    } else if (isRevealPhase) {
      targetFov = 46;
      camZ = 1.56;
      baseCamY = 1.26;
      yaw = 0;
      pitch = -0.18;
    } else if (zoomLevel === 2) {
      targetFov = 32;
      camZ = 1.38;
      baseCamY = 1.26;
      yaw = 0;
      pitch = -0.14;
    } else if (effectiveInspect) {
      targetFov = 50;
      camZ = 1.52;
      baseCamY = 1.22;
      yaw = -0.14;
      pitch = -0.38;
    } else if (activeTurnRelativeSeat === 1) {
      targetFov = 54;
      camZ = 1.54;
      baseCamY = 1.26;
      yaw = -0.64;
      pitch = -0.07;
    } else if (activeTurnRelativeSeat === 2) {
      targetFov = 54;
      camZ = 1.54;
      baseCamY = 1.26;
      yaw = 0;
      pitch = -0.07;
    } else if (activeTurnRelativeSeat === 3) {
      targetFov = 54;
      camZ = 1.54;
      baseCamY = 1.26;
      yaw = 0.64;
      pitch = -0.07;
    }

    if (Math.abs(perspCam.fov - targetFov) > 0.05) {
      perspCam.fov = THREE.MathUtils.damp(perspCam.fov, targetFov, 7, delta);
      perspCam.updateProjectionMatrix();
    }

    const camY = baseCamY + breatheY + slamShake;
    _baseCamPos.set(breatheX, camY, camZ);
    camera.position.lerp(_baseCamPos, 1 - Math.exp(-7 * delta));

    const lookDist = 2.0;
    _targetLookAt.set(
      camera.position.x + Math.sin(yaw) * lookDist,
      camera.position.y + Math.sin(pitch) * lookDist,
      camera.position.z - Math.cos(yaw) * lookDist
    );
    _curLookAt.lerp(_targetLookAt, 1 - Math.exp(-9 * delta));
    camera.lookAt(_curLookAt);

    // ======================================================================
    // FOREGROUND PRIVATE CARD FAN (ALIGNED WITH AVATAR LEFT HAND)
    // ======================================================================
    if (leftRigRef.current) {
      const targetLX = effectiveInspect ? -0.1 : -0.28;
      const targetLY =
        (eliminated ? 0.62 : effectiveInspect ? 1.0 : 0.94) + Math.sin(t * 1.45) * 0.006;
      const targetLZ = effectiveInspect ? 1.15 : 1.12;
      const targetRotX = effectiveInspect ? -0.18 : -0.26;
      const targetRotY = effectiveInspect ? 0.14 : 0.34;

      leftRigRef.current.position.x = THREE.MathUtils.damp(
        leftRigRef.current.position.x,
        targetLX,
        8,
        delta
      );
      leftRigRef.current.position.y = THREE.MathUtils.damp(
        leftRigRef.current.position.y,
        targetLY,
        8,
        delta
      );
      leftRigRef.current.position.z = THREE.MathUtils.damp(
        leftRigRef.current.position.z,
        targetLZ,
        8,
        delta
      );
      leftRigRef.current.rotation.x = THREE.MathUtils.damp(
        leftRigRef.current.rotation.x,
        targetRotX,
        8,
        delta
      );
      leftRigRef.current.rotation.y = THREE.MathUtils.damp(
        leftRigRef.current.rotation.y,
        targetRotY,
        8,
        delta
      );
    }

    // ======================================================================
    // FOREGROUND RIGHT-HAND TOSSED CARD PACKET TRACKER
    // ======================================================================
    if (rightRigRef.current) {
      const tossArc = Math.sin(playProgressRef.current * Math.PI);
      const slamWave = Math.sin(slamProgressRef.current * Math.PI);

      const targetRX = 0.38 - tossArc * 0.38 - slamWave * 0.14;
      const targetRY =
        0.86 +
        Math.sin(t * 1.55 + 1.2) * 0.006 +
        tossArc * 0.12 -
        (slamProgressRef.current > 0.35 && slamProgressRef.current < 0.75 ? 0.1 : -slamWave * 0.1);
      const targetRZ = 1.14 - tossArc * 0.76 - slamWave * 0.2;

      rightRigRef.current.position.x = THREE.MathUtils.damp(
        rightRigRef.current.position.x,
        targetRX,
        12,
        delta
      );
      rightRigRef.current.position.y = THREE.MathUtils.damp(
        rightRigRef.current.position.y,
        targetRY,
        14,
        delta
      );
      rightRigRef.current.position.z = THREE.MathUtils.damp(
        rightRigRef.current.position.z,
        targetRZ,
        12,
        delta
      );
    }

    if (tossedCardRef.current) {
      tossedCardRef.current.visible = playProgressRef.current > 0.28;
    }
  });

  return (
    <group>
      {/* 4th Character Model (Seat 0 / Local First-Person Player: male_character_avatar 3.glb) */}
      <PlayerAvatarErrorBoundary
        fallback={<ProceduralFallbackArms leftRigRef={leftRigRef} rightRigRef={rightRigRef} />}
      >
        <Suspense
          fallback={<ProceduralFallbackArms leftRigRef={leftRigRef} rightRigRef={rightRigRef} />}
        >
          <FirstPersonPlayerAvatar
            mySeatIndex={mySeatIndex}
            inspectCards={inspectCards}
            eliminated={eliminated}
            playProgressRef={playProgressRef}
            slamProgressRef={slamProgressRef}
          />
        </Suspense>
      </PlayerAvatarErrorBoundary>

      {/* Interactive 3D Fanned Private Cards + Forearm/Hand at Lower-Left */}
      <group ref={leftRigRef} position={[-0.28, 0.94, 1.12]} rotation={[-0.26, 0.34, -0.06]}>
        {/* Slim Forearm & Gloved Hand cradling card fan */}
        <mesh position={[-0.12, -0.22, 0.16]} rotation={[0.52, -0.28, -0.45]} castShadow>
          <cylinderGeometry args={[0.045, 0.056, 0.36, 12]} />
          <meshStandardMaterial color="#211B17" roughness={0.86} />
        </mesh>
        <mesh position={[0, -0.085, -0.01]} castShadow>
          <boxGeometry args={[0.095, 0.082, 0.058]} />
          <meshStandardMaterial color="#181412" roughness={0.58} metalness={0.08} />
        </mesh>
        <mesh position={[0.048, -0.055, 0.036]} rotation={[0.25, -0.3, -0.55]} castShadow>
          <capsuleGeometry args={[0.014, 0.058, 6, 10]} />
          <meshStandardMaterial color="#C89B7B" roughness={0.74} />
        </mesh>

        {!eliminated && myHand.length > 0 && (
          <group position={[0.02, 0.05, 0.012]}>
            {myHand.map((card, idx) => (
              <InteractiveHandCard
                key={card.id}
                card={card}
                index={idx}
                total={myHand.length}
                selected={selectedIds.includes(card.id)}
                canSelect={canSelectCards}
                onToggle={onToggleCard}
                cardBackTex={cardBackTex}
              />
            ))}
          </group>
        )}
      </group>

      {/* Lower-Right Hand & Tossed Card Packet (Visible during Play Cards sweep) */}
      <group ref={rightRigRef} position={[0.38, 0.86, 1.14]}>
        <mesh position={[0.1, -0.09, 0.2]} rotation={[1.05, 0.22, 0.35]} castShadow>
          <cylinderGeometry args={[0.044, 0.056, 0.36, 12]} />
          <meshStandardMaterial color="#211B17" roughness={0.86} />
        </mesh>
        <mesh position={[0, 0, -0.01]} castShadow>
          <boxGeometry args={[0.09, 0.048, 0.1]} />
          <meshStandardMaterial color="#181412" roughness={0.58} metalness={0.08} />
        </mesh>
        <mesh
          ref={tossedCardRef}
          visible={false}
          position={[-0.02, -0.02, -0.14]}
          rotation={[Math.PI / 2, 0, 0.12]}
        >
          <boxGeometry args={[0.14, 0.2, 0.008]} />
          <meshStandardMaterial map={cardBackTex} roughness={0.4} metalness={0.15} />
        </mesh>
      </group>
    </group>
  );
}

useGLTF.preload(SEAT_AVATAR_URLS[0]);
