import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { SeatId } from "../../types/game";
import type { BarStyle, GraphicsQuality, TimeOfDayMode } from "../../utils/graphicsSettings";
import {
  getFloorWoodTexture,
  getSaloonWallTexture,
  getSheetMusicTexture,
  getWoodTableTexture
} from "./textures";

interface PubEnvironmentProps {
  isSoftwareGl: boolean;
  mySeatIndex: SeatId;
  quality: GraphicsQuality;
  barStyle?: BarStyle;
  lightingEnabled?: boolean;
  timeMode?: TimeOfDayMode;
}

function SaloonChair({
  position,
  rotationY
}: {
  position: [number, number, number];
  rotationY: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Warm oak seat slab */}
      <mesh position={[0, 0.46, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.52, 0.055, 0.5]} />
        <meshStandardMaterial color="#4B2B17" roughness={0.78} metalness={0.04} />
      </mesh>
      {/* Four turned legs flush on floor */}
      {[
        [-0.21, 0.23, -0.2],
        [0.21, 0.23, -0.2],
        [-0.21, 0.23, 0.2],
        [0.21, 0.23, 0.2]
      ].map((pos, idx) => (
        <mesh key={idx} position={pos as [number, number, number]} castShadow>
          <cylinderGeometry args={[0.026, 0.022, 0.46, 8]} />
          <meshStandardMaterial color="#361E10" roughness={0.84} />
        </mesh>
      ))}
      {/* Backrest posts */}
      <mesh position={[-0.21, 0.78, -0.22]} castShadow>
        <cylinderGeometry args={[0.024, 0.026, 0.64, 8]} />
        <meshStandardMaterial color="#361E10" roughness={0.82} />
      </mesh>
      <mesh position={[0.21, 0.78, -0.22]} castShadow>
        <cylinderGeometry args={[0.024, 0.026, 0.64, 8]} />
        <meshStandardMaterial color="#361E10" roughness={0.82} />
      </mesh>
      {/* Curved-look frontier slats */}
      <mesh position={[0, 0.98, -0.22]} castShadow>
        <boxGeometry args={[0.46, 0.12, 0.04]} />
        <meshStandardMaterial color="#52301A" roughness={0.76} />
      </mesh>
      <mesh position={[0, 0.75, -0.22]} castShadow>
        <boxGeometry args={[0.44, 0.08, 0.035]} />
        <meshStandardMaterial color="#452715" roughness={0.8} />
      </mesh>
    </group>
  );
}

/**
 * Upright Wooden Frontier Saloon Piano with keys, brass pedals, stool, and sheet music.
 */
function UprightSaloonPiano({
  position,
  rotationY,
  sheetTex
}: {
  position: [number, number, number];
  rotationY: number;
  sheetTex: THREE.CanvasTexture;
}) {
  const blackKeyOffsets = [-0.56, -0.44, -0.22, -0.1, 0.02, 0.24, 0.36, 0.54];
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Main Tall Mahogany Upright Case */}
      <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.56, 1.44, 0.46]} />
        <meshStandardMaterial color="#3D2112" roughness={0.62} metalness={0.08} />
      </mesh>
      {/* Decorative Crown Molding Top Lid */}
      <mesh position={[0, 1.46, 0.02]} castShadow>
        <boxGeometry args={[1.64, 0.07, 0.52]} />
        <meshStandardMaterial color="#4E2B17" roughness={0.54} />
      </mesh>
      {/* Recessed Front Upper Panel with Brass Trim */}
      <mesh position={[0, 1.16, 0.235]}>
        <boxGeometry args={[1.38, 0.42, 0.025]} />
        <meshStandardMaterial color="#2D170C" roughness={0.7} />
      </mesh>
      {/* Keyboard Console Shelf */}
      <mesh position={[0, 0.74, 0.33]} castShadow>
        <boxGeometry args={[1.54, 0.1, 0.32]} />
        <meshStandardMaterial color="#482715" roughness={0.58} />
      </mesh>
      {/* Two Console Support Legs */}
      <mesh position={[-0.68, 0.37, 0.42]}>
        <cylinderGeometry args={[0.036, 0.03, 0.74, 10]} />
        <meshStandardMaterial color="#361C0E" roughness={0.72} />
      </mesh>
      <mesh position={[0.68, 0.37, 0.42]}>
        <cylinderGeometry args={[0.036, 0.03, 0.74, 10]} />
        <meshStandardMaterial color="#361C0E" roughness={0.72} />
      </mesh>
      {/* Ivory White Keybed */}
      <mesh position={[0, 0.805, 0.35]}>
        <boxGeometry args={[1.36, 0.032, 0.18]} />
        <meshStandardMaterial color="#F2E9D6" roughness={0.35} />
      </mesh>
      {/* Ebony Black Sharp Keys */}
      {blackKeyOffsets.map((kx, idx) => (
        <mesh key={idx} position={[kx, 0.825, 0.31]}>
          <boxGeometry args={[0.045, 0.024, 0.1]} />
          <meshStandardMaterial color="#171412" roughness={0.38} />
        </mesh>
      ))}
      {/* Brass Foot Pedals */}
      {[-0.1, 0.1].map((px, i) => (
        <mesh key={i} position={[px, 0.06, 0.27]} rotation={[0.25, 0, 0]}>
          <boxGeometry args={[0.045, 0.02, 0.12]} />
          <meshStandardMaterial color="#D4A34A" roughness={0.28} metalness={0.88} />
        </mesh>
      ))}
      {/* Music Rack Ledge & Open Sheet Music */}
      <mesh position={[0, 0.93, 0.26]}>
        <boxGeometry args={[0.66, 0.024, 0.07]} />
        <meshStandardMaterial color="#59331C" roughness={0.58} />
      </mesh>
      <mesh position={[0, 1.07, 0.255]} rotation={[-0.14, 0, 0]}>
        <planeGeometry args={[0.52, 0.34]} />
        <meshStandardMaterial map={sheetTex} roughness={0.85} />
      </mesh>
      {/* Warm Brass Candle Sconce on Piano Top */}
      <group position={[0.58, 1.5, 0.12]}>
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[0.055, 0.065, 0.08, 12]} />
          <meshStandardMaterial color="#C89B45" roughness={0.3} metalness={0.88} />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.022, 0.024, 0.1, 10]} />
          <meshStandardMaterial color="#F3E7CC" roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.19, 0]}>
          <sphereGeometry args={[0.022, 8, 8]} />
          <meshStandardMaterial color="#FFF3C4" emissive="#FFAE34" emissiveIntensity={3.2} />
        </mesh>
      </group>
      {/* Wooden Piano Stool */}
      <group position={[0, 0, 0.82]}>
        <mesh position={[0, 0.48, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.2, 0.055, 16]} />
          <meshStandardMaterial color="#4A2916" roughness={0.68} />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.045, 0.07, 0.46, 10]} />
          <meshStandardMaterial color="#311A0E" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.18, 0.22, 0.06, 12]} />
          <meshStandardMaterial color="#2A160B" roughness={0.85} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Ornate Hanging Frontier Wall Shield / Crest with brass border and central emblem.
 */
function WallCrestShield({
  position,
  rotationY = 0
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Dark Oak Shield Backing */}
      <mesh castShadow>
        <cylinderGeometry args={[0.32, 0.24, 0.045, 6]} />
        <meshStandardMaterial color="#311B0F" roughness={0.72} metalness={0.08} />
      </mesh>
      {/* Brushed Brass Shield Rim */}
      <mesh position={[0, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.28, 0.024, 8, 6]} />
        <meshStandardMaterial color="#C89B45" roughness={0.28} metalness={0.88} />
      </mesh>
      {/* Crossed Brass Frontier Swords / Bars */}
      <mesh position={[0, 0, 0.03]} rotation={[0, 0, 0.72]}>
        <boxGeometry args={[0.04, 0.44, 0.018]} />
        <meshStandardMaterial color="#B5893C" roughness={0.3} metalness={0.88} />
      </mesh>
      <mesh position={[0, 0, 0.03]} rotation={[0, 0, -0.72]}>
        <boxGeometry args={[0.04, 0.44, 0.018]} />
        <meshStandardMaterial color="#B5893C" roughness={0.3} metalness={0.88} />
      </mesh>
      {/* Center Embossed Brass Medallion */}
      <mesh position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.095, 0.11, 0.026, 14]} />
        <meshStandardMaterial color="#E0B45A" roughness={0.24} metalness={0.92} />
      </mesh>
    </group>
  );
}

/**
 * Glowing Vintage Brass Oil Lantern resting near the center of the card table.
 */
function TableOilLantern({ position }: { position: [number, number, number] }) {
  const flameRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const flicker = 1 + Math.sin(t * 9.5) * 0.07 + Math.sin(t * 21) * 0.04;
    if (flameRef.current) {
      flameRef.current.scale.set(1, flicker, 1);
    }
    if (lightRef.current) {
      lightRef.current.intensity = 1.95 * flicker;
    }
  });

  return (
    <group position={position}>
      {/* Brass Fuel Reservoir Base flush at y=0 (tabletop 0.78) */}
      <mesh position={[0, 0.032, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.075, 0.092, 0.064, 18]} />
        <meshStandardMaterial color="#B88A3C" roughness={0.28} metalness={0.9} />
      </mesh>
      {/* Decorative Brass Collar */}
      <mesh position={[0, 0.07, 0]}>
        <cylinderGeometry args={[0.058, 0.068, 0.022, 16]} />
        <meshStandardMaterial color="#8F6728" roughness={0.35} metalness={0.86} />
      </mesh>
      {/* Protective Brass Side Guards */}
      {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, i) => (
        <mesh
          key={i}
          position={[Math.cos(ang) * 0.066, 0.145, Math.sin(ang) * 0.066]}
        >
          <cylinderGeometry args={[0.0045, 0.0045, 0.14, 6]} />
          <meshStandardMaterial color="#9E7430" roughness={0.32} metalness={0.88} />
        </mesh>
      ))}
      {/* Warm Translucent Glass Chimney */}
      <mesh position={[0, 0.145, 0]} renderOrder={2}>
        <cylinderGeometry args={[0.048, 0.056, 0.135, 16]} />
        <meshStandardMaterial
          color="#FFE7BA"
          emissive="#FF9C2A"
          emissiveIntensity={0.45}
          roughness={0.18}
          transparent
          opacity={0.44}
          depthWrite={false}
        />
      </mesh>
      {/* Flickering Inner Flame */}
      <mesh ref={flameRef} position={[0, 0.128, 0]}>
        <coneGeometry args={[0.019, 0.056, 10]} />
        <meshStandardMaterial
          color="#FFF7D6"
          emissive="#FFAD33"
          emissiveIntensity={4.5}
          roughness={0.1}
        />
      </mesh>
      {/* Brass Lantern Cap & Vent */}
      <mesh position={[0, 0.222, 0]} castShadow>
        <coneGeometry args={[0.072, 0.045, 16]} />
        <meshStandardMaterial color="#B88A3C" roughness={0.28} metalness={0.9} />
      </mesh>
      {/* Hanging Bail Ring */}
      <mesh position={[0, 0.258, 0]} rotation={[0, 0.4, 0]}>
        <torusGeometry args={[0.024, 0.0045, 8, 16]} />
        <meshStandardMaterial color="#C89B45" roughness={0.26} metalness={0.92} />
      </mesh>
      {/* Warm Local Tabletop Glow */}
      <pointLight
        ref={lightRef}
        position={[0, 0.17, 0]}
        intensity={1.95}
        distance={2.8}
        decay={1.8}
        color="#FFAE45"
      />
    </group>
  );
}

/**
 * Glowing Amber / Emerald Saloon Glass Bottle
 */
function SaloonBottle({
  position,
  color,
  emissive = "#000000",
  emissiveIntensity = 0,
  height = 0.28
}: {
  position: [number, number, number];
  color: string;
  emissive?: string;
  emissiveIntensity?: number;
  height?: number;
}) {
  return (
    <group position={position}>
      <mesh position={[0, height * 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.042, 0.045, height * 0.72, 12]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity}
          roughness={0.18}
          metalness={0.15}
        />
      </mesh>
      <mesh position={[0, height * 0.82, 0]}>
        <cylinderGeometry args={[0.015, 0.024, height * 0.32, 10]} />
        <meshStandardMaterial
          color={color}
          emissive={emissive}
          emissiveIntensity={emissiveIntensity * 0.6}
          roughness={0.2}
          metalness={0.15}
        />
      </mesh>
      <mesh position={[0, height * 0.99, 0]}>
        <cylinderGeometry args={[0.017, 0.017, 0.026, 8]} />
        <meshStandardMaterial color="#C89B45" roughness={0.32} metalness={0.78} />
      </mesh>
    </group>
  );
}

/**
 * Warm Hanging Pendant Lamp over the Back Bar Counter
 */
function BarPendantLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.84, 6]} />
        <meshStandardMaterial color="#2A2018" roughness={0.5} metalness={0.8} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <coneGeometry args={[0.17, 0.14, 16, 1, true]} />
        <meshStandardMaterial
          color="#9E6F2E"
          roughness={0.34}
          metalness={0.78}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh position={[0, -0.04, 0]}>
        <sphereGeometry args={[0.045, 10, 10]} />
        <meshStandardMaterial color="#FFF3CC" emissive="#FFB84D" emissiveIntensity={3.4} />
      </mesh>
    </group>
  );
}

/**
 * Scattered & Stacked Vintage Saloon Poker Chips on the Card Table
 */
function TablePokerChips() {
  const stacks = [
    { x: 0.42, z: 0.28, count: 4, colors: ["#B91C1C", "#B91C1C", "#EFE6D4", "#1F2937"] },
    { x: 0.51, z: 0.21, count: 3, colors: ["#D4A34A", "#1F2937", "#B91C1C"] },
    { x: -0.45, z: 0.26, count: 3, colors: ["#EFE6D4", "#1E3A5F", "#1E3A5F"] },
    { x: 0.36, z: -0.34, count: 4, colors: ["#1F2937", "#D4A34A", "#B91C1C", "#EFE6D4"] },
    { x: -0.44, z: -0.38, count: 2, colors: ["#B91C1C", "#EFE6D4"] }
  ];

  const singles = [
    { x: 0.3, z: 0.36, color: "#B91C1C" },
    { x: 0.46, z: 0.36, color: "#EFE6D4" },
    { x: -0.34, z: 0.35, color: "#D4A34A" },
    { x: 0.25, z: -0.42, color: "#1E3A5F" },
    { x: -0.18, z: 0.4, color: "#B91C1C" }
  ];

  return (
    <group position={[0, 0.78, 0]}>
      {stacks.map((stack, sIdx) => (
        <group key={sIdx} position={[stack.x, 0, stack.z]}>
          {Array.from({ length: stack.count }).map((_, cIdx) => (
            <mesh
              key={cIdx}
              position={[(cIdx % 2) * 0.002, 0.0055 + cIdx * 0.0095, 0]}
              castShadow
              receiveShadow
            >
              <cylinderGeometry args={[0.028, 0.028, 0.009, 14]} />
              <meshStandardMaterial color={stack.colors[cIdx % stack.colors.length]} roughness={0.48} />
            </mesh>
          ))}
        </group>
      ))}
      {singles.map((chip, idx) => (
        <mesh key={idx} position={[chip.x, 0.005, chip.z]} castShadow receiveShadow>
          <cylinderGeometry args={[0.028, 0.028, 0.009, 14]} />
          <meshStandardMaterial color={chip.color} roughness={0.48} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Warm Dusty Volumetric Light Beams & Floating Dust Motes in the Frontier Saloon
 */
function VolumetricSaloonBeams() {
  const dustRef = useRef<THREE.Points>(null);

  const dustPositions = useMemo(() => {
    const count = 90;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 5.2 - 2.6;
      arr[i * 3 + 1] = 0.85 + Math.abs(Math.sin(i * 78.233)) * 2.2;
      arr[i * 3 + 2] = (Math.cos(i * 37.719) * 23421.631 % 1) * 5.0 - 2.6;
    }
    return arr;
  }, []);

  useFrame((state) => {
    if (dustRef.current) {
      dustRef.current.rotation.y = state.clock.elapsedTime * 0.025;
      dustRef.current.position.y = Math.sin(state.clock.elapsedTime * 0.4) * 0.06;
    }
  });

  return (
    <group>
      {/* Overhead Table Lamp Volumetric Warm Dust Cone */}
      <mesh position={[0, 1.72, 0]} renderOrder={3}>
        <coneGeometry args={[1.45, 1.95, 24, 1, true]} />
        <meshBasicMaterial
          color="#FFBD66"
          transparent
          opacity={0.048}
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Angled High-Window Frontier Sun/Dust Shafts */}
      <mesh position={[-1.4, 2.15, -1.6]} rotation={[0.18, 0.35, -0.48]} renderOrder={3}>
        <coneGeometry args={[0.92, 3.6, 20, 1, true]} />
        <meshBasicMaterial
          color="#FFCC80"
          transparent
          opacity={0.036}
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <mesh position={[1.7, 2.2, -1.8]} rotation={[0.15, -0.28, 0.44]} renderOrder={3}>
        <coneGeometry args={[0.85, 3.4, 20, 1, true]} />
        <meshBasicMaterial
          color="#FFC06B"
          transparent
          opacity={0.032}
          depthWrite={false}
          side={THREE.DoubleSide}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Subtle Drifting Warm Dust Motes */}
      <points ref={dustRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[dustPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#FFE2AD"
          size={0.022}
          transparent
          opacity={0.42}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}

export function PubEnvironment({
  isSoftwareGl,
  mySeatIndex,
  quality,
  barStyle = "modern",
  lightingEnabled = true,
  timeMode = "night"
}: PubEnvironmentProps) {
  const { gl, scene } = useThree();
  const shadowsEnabled = lightingEnabled && !isSoftwareGl && quality !== "low";
  const shadowMapSize = quality === "high" ? 2048 : 1024;
  const isClassic = barStyle === "classic";
  const isMorning = timeMode === "morning";

  // Procedural RoomEnvironment reflection map for rich brass, gold, and bottle highlights
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = quality === "high" ? 0.56 : quality === "medium" ? 0.48 : 0.4;
    pmrem.dispose();

    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, scene, quality]);

  const maxAniso = useMemo(() => {
    if (isSoftwareGl || quality === "low") return 1;
    const cap = gl.capabilities.getMaxAnisotropy();
    return quality === "high" ? Math.min(8, cap) : Math.min(4, cap);
  }, [gl, isSoftwareGl, quality]);

  const woodTex = useMemo(() => getWoodTableTexture(maxAniso), [maxAniso]);
  const saloonWallTex = useMemo(() => getSaloonWallTexture(maxAniso), [maxAniso]);
  const floorTex = useMemo(() => getFloorWoodTexture(maxAniso), [maxAniso]);
  const sheetTex = useMemo(() => getSheetMusicTexture(maxAniso), [maxAniso]);

  const backBarBottles = useMemo(
    () => [
      { x: -1.25, y: 1.52, color: "#D97706", emissive: "#B45309", h: 0.3 },
      { x: -1.04, y: 1.52, color: "#2F6F3E", emissive: "#166534", h: 0.28 },
      { x: -0.84, y: 1.52, color: "#991B1B", emissive: "#7F1D1D", h: 0.31 },
      { x: -0.52, y: 1.52, color: "#EA580C", emissive: "#C2410C", h: 0.27 },
      { x: -0.32, y: 1.52, color: "#D97706", emissive: "#92400E", h: 0.32 },
      { x: 0.08, y: 1.52, color: "#B45309", emissive: "#92400E", h: 0.28 },
      { x: 0.3, y: 1.52, color: "#2D6A3E", emissive: "#166534", h: 0.3 },
      { x: 0.54, y: 1.52, color: "#D97706", emissive: "#B45309", h: 0.26 },
      { x: 0.88, y: 1.52, color: "#9A3412", emissive: "#7C2D12", h: 0.3 },
      { x: 1.12, y: 1.52, color: "#CA8A04", emissive: "#A16207", h: 0.28 },
      // Upper glowing bar shelf
      { x: -1.1, y: 2.04, color: "#D97706", emissive: "#B45309", h: 0.27 },
      { x: -0.68, y: 2.04, color: "#2D6A3E", emissive: "#15803D", h: 0.3 },
      { x: -0.22, y: 2.04, color: "#B91C1C", emissive: "#991B1B", h: 0.29 },
      { x: 0.24, y: 2.04, color: "#EAB308", emissive: "#CA8A04", h: 0.27 },
      { x: 0.72, y: 2.04, color: "#2D6A3E", emissive: "#166534", h: 0.31 },
      { x: 1.14, y: 2.04, color: "#D97706", emissive: "#B45309", h: 0.26 }
    ],
    []
  );

  return (
    <group>
      {/* Bar Backdrop & Fog (Morning daylight vs Moody Night) */}
      <color
        attach="background"
        args={[isMorning ? "#2C2016" : isClassic ? "#16100C" : "#100B0A"]}
      />
      <fogExp2
        attach="fog"
        args={[
          isMorning ? "#2C2016" : isClassic ? "#16100C" : "#100B0A",
          isMorning ? 0.042 : isClassic ? 0.075 : 0.088
        ]}
      />

      {lightingEnabled ? (
        <>
          {/* Full Dynamic Lighting Rig: Morning Daylight vs Moody Night */}
          <hemisphereLight
            args={[
              isMorning ? "#FFF2D6" : "#3D4866",
              isMorning ? "#5A402A" : "#181422",
              isMorning ? 1.25 : quality === "low" ? 0.95 : 0.68
            ]}
          />
          <ambientLight
            color={isMorning ? "#FFF2D6" : "#2A3550"}
            intensity={isMorning ? 0.45 : quality === "low" ? 0.55 : 0.38}
          />

          {/* Morning Sun / Window Daylight Streaming In */}
          {isMorning && (
            <directionalLight
              position={[3.6, 4.4, 2.8]}
              intensity={1.85}
              color="#FFF2D6"
              castShadow={shadowsEnabled}
              shadow-mapSize-width={shadowMapSize}
              shadow-mapSize-height={shadowMapSize}
              shadow-bias={-0.0004}
            />
          )}

          {/* Main Overhead Hanging Brass Saloon Lamp Spotlight */}
          <spotLight
            position={[0, 2.6, 0.14]}
            angle={0.98}
            penumbra={0.68}
            intensity={isMorning ? 5.2 : quality === "low" ? 11.4 : 11.0}
            distance={11}
            decay={1.4}
            color={isMorning ? "#FFE4B5" : "#FFAA44"}
            castShadow={shadowsEnabled}
            shadow-mapSize-width={shadowMapSize}
            shadow-mapSize-height={shadowMapSize}
            shadow-bias={-0.0004}
            shadow-normalBias={0.025}
          />

          {/* Warm Back-Bar Pendant Illumination */}
          <pointLight
            position={[-1.1, 2.25, -3.55]}
            intensity={isMorning ? 1.1 : 2.6}
            distance={6.5}
            color="#FFAA44"
          />
          <pointLight
            position={[1.1, 2.25, -3.55]}
            intensity={isMorning ? 1.1 : 2.6}
            distance={6.5}
            color="#FFAA44"
          />

          {/* Warm Left Piano Sconce Accent */}
          <pointLight
            position={[-3.3, 1.9, -0.9]}
            intensity={isMorning ? 0.8 : 1.8}
            distance={5.2}
            color="#FFAA44"
          />

          {/* Subtle Side Rim Light for Natural Character Separation */}
          <directionalLight
            position={[-3.8, 3.0, 2.4]}
            intensity={isMorning ? 0.7 : 0.55}
            color={isMorning ? "#FFF2D6" : "#6F82B8"}
          />
        </>
      ) : (
        <>
          {/* Lighting OFF: Basic flat ambient visibility for maximum FPS */}
          <hemisphereLight
            args={[
              isMorning ? "#FFF6E5" : "#D6DFEE",
              isMorning ? "#5A4532" : "#282230",
              isMorning ? 1.5 : 1.25
            ]}
          />
          <ambientLight
            color={isMorning ? "#FFF2D6" : "#BCC8E0"}
            intensity={isMorning ? 0.9 : 0.8}
          />
        </>
      )}

      {/* Hanging Overhead Brass Saloon Chandelier Lamp */}
      <group position={[0, 2.68, 0]}>
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.016, 0.016, 1.3, 8]} />
          <meshStandardMaterial color="#3A2A1B" roughness={0.45} metalness={0.85} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <cylinderGeometry args={[0.065, 0.085, 0.14, 14]} />
          <meshStandardMaterial color="#B5893C" roughness={0.3} metalness={0.88} />
        </mesh>
        <mesh position={[0, 0, 0]} castShadow={shadowsEnabled}>
          <coneGeometry args={[0.4, 0.25, 24, 1, true]} />
          <meshStandardMaterial
            color="#8B6328"
            roughness={0.38}
            metalness={0.78}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, -0.05, 0]}>
          <sphereGeometry args={[0.08, 14, 14]} />
          <meshStandardMaterial
            color="#FFF5D6"
            emissive="#FFAA44"
            emissiveIntensity={lightingEnabled ? (isMorning ? 1.5 : 3.5) : 0.4}
            roughness={0.15}
          />
        </mesh>
      </group>

      {/* Warm Dusty Volumetric Light Beams */}
      <VolumetricSaloonBeams />

      {/* ==================================================================== */}
      {/* HEAVY PLANK-WOOD ROUND CARD TABLE (Surface y = 0.78, Radius = 1.32)  */}
      {/* ==================================================================== */}
      <group position={[0, 0, 0]}>
        {/* Heavy Plank Tabletop Slab */}
        <mesh position={[0, 0.74, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.32, 1.32, 0.085, 48]} />
          <meshStandardMaterial map={woodTex} roughness={0.74} metalness={0.04} />
        </mesh>

        {/* Thick Beveled Timber Outer Trim Rim */}
        <mesh position={[0, 0.745, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <torusGeometry args={[1.32, 0.052, 12, 48]} />
          <meshStandardMaterial color="#3D2212" roughness={0.56} metalness={0.06} />
        </mesh>

        {/* Worn Painted Inner Card Ring */}
        <mesh position={[0, 0.783, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[0.47, 0.515, 48]} />
          <meshStandardMaterial
            color="#F2E9D8"
            roughness={0.9}
            transparent
            opacity={0.7}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        {/* Heavy Frontier Timber Pedestal & Legs */}
        <mesh position={[0, 0.66, 0]}>
          <cylinderGeometry args={[1.1, 1.05, 0.09, 32]} />
          <meshStandardMaterial color="#2D180C" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.18, 0.25, 0.62, 16]} />
          <meshStandardMaterial color="#341C0F" roughness={0.82} />
        </mesh>
        {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((ang, i) => (
          <mesh
            key={i}
            position={[Math.cos(ang) * 0.36, 0.06, Math.sin(ang) * 0.36]}
            rotation={[0, -ang, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[0.7, 0.12, 0.13]} />
            <meshStandardMaterial color="#2B170C" roughness={0.86} />
          </mesh>
        ))}

        {/* Glowing Vintage Brass Oil Lantern near Center of Table */}
        <TableOilLantern position={[-0.31, 0.78, -0.22]} />

        {/* Scattered & Stacked Poker Chips around the Card Pile */}
        <TablePokerChips />

        {/* Amber Glass Saloon Bottles & Whiskey Tumbler on Table */}
        <SaloonBottle
          position={[0.78, 0.78, 0.48]}
          color="#C26410"
          emissive="#7C2D12"
          emissiveIntensity={0.4}
          height={0.25}
        />
        <SaloonBottle
          position={[-0.82, 0.78, -0.52]}
          color="#A64E0C"
          emissive="#6E280E"
          emissiveIntensity={0.35}
          height={0.27}
        />
        <SaloonBottle
          position={[0.68, 0.78, -0.66]}
          color="#2D5A36"
          emissive="#14532D"
          emissiveIntensity={0.25}
          height={0.24}
        />
      </group>

      {/* ==================================================================== */}
      {/* FOUR WOODEN SALOON CHAIRS                                            */}
      {/* ==================================================================== */}
      <SaloonChair position={[0, 0, -1.9]} rotationY={0} />
      <SaloonChair position={[-1.74, 0, -0.5]} rotationY={Math.PI * 0.4} />
      <SaloonChair position={[1.74, 0, -0.5]} rotationY={-Math.PI * 0.4} />
      <SaloonChair position={[0, 0, 1.58]} rotationY={Math.PI} />

      {/* ==================================================================== */}
      {/* BAR ROOM INTERIOR: /models/background_old_bar.glb + FALLBACK         */}
      {/* Rotated around [0, 0, 0] by mySeatIndex * (Math.PI / 2) so each     */}
      {/* chair looks toward its corresponding side of the bar room.           */}
      {/* ==================================================================== */}
      <group rotation={[0, mySeatIndex * (Math.PI / 2), 0]}>
        {isClassic ? (
          <ProceduralSaloonInterior
            saloonWallTex={saloonWallTex}
            floorTex={floorTex}
            sheetTex={sheetTex}
            backBarBottles={backBarBottles}
          />
        ) : (
          <EnvModelErrorBoundary
            fallback={
              <ProceduralSaloonInterior
                saloonWallTex={saloonWallTex}
                floorTex={floorTex}
                sheetTex={sheetTex}
                backBarBottles={backBarBottles}
              />
            }
          >
            <Suspense
              fallback={
                <ProceduralSaloonInterior
                  saloonWallTex={saloonWallTex}
                  floorTex={floorTex}
                  sheetTex={sheetTex}
                  backBarBottles={backBarBottles}
                />
              }
            >
              <LoadedOldBarModel shadowsEnabled={shadowsEnabled} />
            </Suspense>
          </EnvModelErrorBoundary>
        )}
      </group>
    </group>
  );
}

class EnvModelErrorBoundary extends Component<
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

const OLD_BAR_MODEL_URL = "/models/background_old_bar.glb";

function LoadedOldBarModel({ shadowsEnabled }: { shadowsEnabled: boolean }) {
  const { scene } = useGLTF(OLD_BAR_MODEL_URL);

  const prepared = useMemo(() => {
    const clone = scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());

    // Scale generously so the entire bar interior surrounds the table & all 3 seats
    const maxHoriz = Math.max(size.x, size.z);
    const minHoriz = Math.min(size.x, size.z);
    const scale =
      maxHoriz > 0.01
        ? Math.max(12.0 / maxHoriz, minHoriz > 0.01 ? 10.5 / minHoriz : 1)
        : 1;

    // Shift further RIGHT (+X) and BACKWARD (-Z) so the right-side bar wall
    // and window sit completely outside Seat 3's chair without cutting across
    // the table. Keep all meshes visible with DoubleSide materials.
    const offset: [number, number, number] = [
      -center.x * scale + 2.1,
      -box.min.y * scale + 0.02,
      -center.z * scale - 1.9
    ];

    clone.position.set(offset[0], offset[1], offset[2]);
    clone.scale.setScalar(scale);

    clone.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.visible = true;
        mesh.castShadow = shadowsEnabled;
        mesh.receiveShadow = shadowsEnabled;

        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((mat) => {
            if (mat) {
              mat.side = THREE.DoubleSide;
              mat.needsUpdate = true;
            }
          });
        } else if (mesh.material) {
          mesh.material.side = THREE.DoubleSide;
          mesh.material.needsUpdate = true;
        }
      }
    });

    return clone;
  }, [scene, shadowsEnabled]);

  return <primitive object={prepared} />;
}

function ProceduralSaloonInterior({
  saloonWallTex,
  floorTex,
  sheetTex,
  backBarBottles
}: {
  saloonWallTex: THREE.CanvasTexture;
  floorTex: THREE.CanvasTexture;
  sheetTex: THREE.CanvasTexture;
  backBarBottles: Array<{
    x: number;
    y: number;
    color: string;
    emissive: string;
    h: number;
  }>;
}) {
  return (
    <group>
      {/* Plank Floor */}
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[11, 11]} />
        <meshStandardMaterial map={floorTex} roughness={0.88} />
      </mesh>

      {/* Warm Timber Ceiling & Heavy Beams */}
      <mesh position={[0, 4.1, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[11, 11]} />
        <meshStandardMaterial color="#23140B" roughness={0.92} />
      </mesh>
      {[-2.2, 0, 2.2].map((z, idx) => (
        <mesh key={idx} position={[0, 3.9, z]}>
          <boxGeometry args={[10.5, 0.26, 0.28]} />
          <meshStandardMaterial color="#361E10" roughness={0.86} />
        </mesh>
      ))}

      {/* Four Warm Wood-Paneled Saloon Walls */}
      <mesh position={[0, 2.05, -4.4]} receiveShadow>
        <planeGeometry args={[10.5, 4.3]} />
        <meshStandardMaterial map={saloonWallTex} roughness={0.86} />
      </mesh>
      <mesh position={[-4.55, 2.05, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[10.5, 4.3]} />
        <meshStandardMaterial map={saloonWallTex} roughness={0.86} />
      </mesh>
      <mesh position={[4.55, 2.05, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[10.5, 4.3]} />
        <meshStandardMaterial map={saloonWallTex} roughness={0.86} />
      </mesh>
      <mesh position={[0, 2.05, 4.6]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[10.5, 4.3]} />
        <meshStandardMaterial map={saloonWallTex} roughness={0.86} />
      </mesh>

      {/* Left Wall: Upright Wooden Piano with Sheet Music */}
      <UprightSaloonPiano position={[-4.2, 0, -0.9]} rotationY={Math.PI / 2} sheetTex={sheetTex} />

      {/* Center-Back Wall: Saloon Bar Counter, Glowing Bottles & Pendants */}
      <group position={[0, 0, -4.0]}>
        <mesh position={[0, 0.56, 0.24]} receiveShadow>
          <boxGeometry args={[3.8, 1.12, 0.68]} />
          <meshStandardMaterial color="#3D2212" roughness={0.78} />
        </mesh>
        <mesh position={[0, 1.14, 0.28]}>
          <boxGeometry args={[3.96, 0.08, 0.78]} />
          <meshStandardMaterial color="#5A331B" roughness={0.44} metalness={0.08} />
        </mesh>
        <mesh position={[0, 0.14, 0.64]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.022, 0.022, 3.6, 10]} />
          <meshStandardMaterial color="#C89B45" roughness={0.28} metalness={0.9} />
        </mesh>
        <mesh position={[0, 1.5, -0.14]}>
          <boxGeometry args={[3.1, 0.06, 0.36]} />
          <meshStandardMaterial color="#462815" roughness={0.72} />
        </mesh>
        <mesh position={[0, 2.02, -0.14]}>
          <boxGeometry args={[3.1, 0.06, 0.36]} />
          <meshStandardMaterial color="#462815" roughness={0.72} />
        </mesh>
        <mesh position={[0, 1.88, -0.34]}>
          <boxGeometry args={[3.28, 1.44, 0.06]} />
          <meshStandardMaterial color="#2A180D" roughness={0.55} metalness={0.18} />
        </mesh>
        <mesh position={[0, 1.88, -0.3]}>
          <planeGeometry args={[3.04, 1.24]} />
          <meshStandardMaterial color="#4A321F" roughness={0.22} metalness={0.68} />
        </mesh>
        {backBarBottles.map((b, i) => (
          <SaloonBottle
            key={i}
            position={[b.x, b.y, -0.09]}
            color={b.color}
            emissive={b.emissive}
            emissiveIntensity={0.65}
            height={b.h}
          />
        ))}
        <BarPendantLamp position={[-1.25, 2.74, 0.25]} />
        <BarPendantLamp position={[0, 2.74, 0.25]} />
        <BarPendantLamp position={[1.25, 2.74, 0.25]} />
      </group>

      {/* Hanging Frontier Wall Shields & Crests */}
      <WallCrestShield position={[-2.75, 2.28, -4.32]} rotationY={0} />
      <WallCrestShield position={[2.75, 2.28, -4.32]} rotationY={0} />
      <WallCrestShield position={[4.46, 2.25, -1.25]} rotationY={-Math.PI / 2} />
      <WallCrestShield position={[4.46, 2.25, 0.65]} rotationY={-Math.PI / 2} />
      <WallCrestShield position={[-4.46, 2.35, 1.15]} rotationY={Math.PI / 2} />
    </group>
  );
}

useGLTF.preload(OLD_BAR_MODEL_URL);
