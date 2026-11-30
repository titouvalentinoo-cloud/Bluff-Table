import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface FateChamberPropProps {
  position: [number, number, number];
  rotationY?: number;
  strikes: number;
  eliminated: boolean;
  isActiveTurn: boolean;
}

/**
 * Vintage brass & blued-iron "Fate Chambers" cylinder prop sitting on the
 * tabletop in front of each player seat. Visually tracks 0..3 strikes with
 * glowing crimson spent chambers and a sculpted brass skull finial.
 */
export function FateChamberProp({
  position,
  rotationY = 0,
  strikes,
  eliminated,
  isActiveTurn
}: FateChamberPropProps) {
  const drumRef = useRef<THREE.Group>(null);
  const prevStrikesRef = useRef(strikes);
  const spinVelocityRef = useRef(0);

  useFrame((state, delta) => {
    if (!drumRef.current) return;

    if (strikes !== prevStrikesRef.current) {
      prevStrikesRef.current = strikes;
      // Trigger dramatic cylinder spin whenever a new strike lands
      spinVelocityRef.current = 12;
    }

    if (spinVelocityRef.current > 0.05) {
      drumRef.current.rotation.y += spinVelocityRef.current * delta;
      spinVelocityRef.current = THREE.MathUtils.damp(spinVelocityRef.current, 0, 3.2, delta);
    } else if (isActiveTurn && !eliminated) {
      // Subtle ominous slow rotation while active player is deciding
      drumRef.current.rotation.y += delta * 0.25;
    }

    // Subtle vibration when on 2/3 strikes (last life!)
    if (strikes === 2 && !eliminated) {
      drumRef.current.position.x = Math.sin(state.clock.elapsedTime * 34) * 0.0018;
    } else {
      drumRef.current.position.x = 0;
    }
  });

  // 6 chamber slots around the iron cylinder; first 3 map cleanly to strikes 1, 2, 3
  const chambers = [0, 1, 2, 3, 4, 5];

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Hexagonal Tarnished Brass Base Plate sitting flush at y=0 (tabletop 0.78) */}
      <mesh position={[0, 0.012, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.088, 0.098, 0.024, 6]} />
        <meshStandardMaterial color="#9E793B" roughness={0.34} metalness={0.86} />
      </mesh>

      {/* Rotating Blued-Iron Fate Cylinder Assembly */}
      <group ref={drumRef} position={[0, 0.024, 0]}>
        {/* Main Fluted Iron Cylinder */}
        <mesh position={[0, 0.048, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.068, 0.072, 0.096, 18]} />
          <meshStandardMaterial color="#27292D" roughness={0.36} metalness={0.88} />
        </mesh>

        {/* Brass Mid-Band Ring */}
        <mesh position={[0, 0.048, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.071, 0.007, 8, 24]} />
          <meshStandardMaterial color="#C89D4E" roughness={0.26} metalness={0.92} />
        </mesh>

        {/* 6 Chamber Bores / Spent Strike Cartridges */}
        {chambers.map((idx) => {
          const angle = (idx / 6) * Math.PI * 2;
          const r = 0.044;
          const isStruck = idx < strikes * 2 && idx % 2 === 0;
          return (
            <group key={idx} position={[Math.cos(angle) * r, 0.098, Math.sin(angle) * r]}>
              {/* Chamber rim */}
              <mesh>
                <cylinderGeometry args={[0.013, 0.013, 0.008, 10]} />
                <meshStandardMaterial
                  color={isStruck ? "#DC2626" : "#121316"}
                  emissive={isStruck ? "#EF4444" : "#000000"}
                  emissiveIntensity={isStruck ? 2.2 : 0}
                  roughness={isStruck ? 0.25 : 0.7}
                  metalness={isStruck ? 0.3 : 0.8}
                />
              </mesh>
            </group>
          );
        })}

        {/* Central Brass Spindle & Miniature Iron Skull Finial */}
        <mesh position={[0, 0.114, 0]} castShadow>
          <cylinderGeometry args={[0.016, 0.022, 0.036, 12]} />
          <meshStandardMaterial color="#B98D43" roughness={0.28} metalness={0.9} />
        </mesh>
        {/* Cranium */}
        <mesh position={[0, 0.146, 0]} castShadow>
          <sphereGeometry args={[0.024, 12, 12]} />
          <meshStandardMaterial
            color={eliminated ? "#5C1B1B" : "#C9B799"}
            emissive={eliminated ? "#991B1B" : "#000000"}
            emissiveIntensity={eliminated ? 1.1 : 0}
            roughness={0.48}
            metalness={0.25}
          />
        </mesh>
        {/* Jaw */}
        <mesh position={[0, 0.128, 0.008]}>
          <boxGeometry args={[0.022, 0.014, 0.022]} />
          <meshStandardMaterial color={eliminated ? "#4C1515" : "#B8A688"} roughness={0.55} />
        </mesh>
      </group>

      {/* Subtle Strike Ember Glow on Tabletop */}
      {strikes > 0 && (
        <pointLight
          position={[0, 0.18, 0]}
          intensity={eliminated ? 0.55 : strikes * 0.22}
          distance={0.65}
          color="#EF4444"
        />
      )}
    </group>
  );
}
