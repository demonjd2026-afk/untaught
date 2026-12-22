"use client";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { DemoCentre } from "@/lib/demo";
import { riseAt } from "@/lib/rise";

/**
 * Three report-card boxes. Lifting them shows one slab per skill, in teaching
 * order. Slab height is the engine's measured rise for that skill, and colour
 * says whether it has been taught yet. Nothing here is decorative data.
 */
export interface StageProps {
  centres: DemoCentre[];
  open: boolean;
  lesson: number;
  dark: boolean;
  still: boolean;
  hover: number | null;
  onHover: (i: number | null) => void;
  onReady: () => void;
  onPick: (i: number) => void;
}

const SLAB = { w: 0.3, gap: 0.45, depth: 1.5 };
const POINTS_PER_UNIT = 17;
const LID = { w: 4, h: 2.7, d: 2.1 };

const PALETTE = {
  dark: { taught: "#6a45ff", untaught: "#d07f0c", base: "#2b1c5c", lid: "#e9e2ff", ink: "#3b1fa0", grid: "#6d55c8", floor: "#150c31" },
  light: { taught: "#5b34c4", untaught: "#d27a08", base: "#e4ddfa", lid: "#ffffff", ink: "#4a27a8", grid: "#b9aee6", floor: "#f5f2ff" },
};
type Colors = (typeof PALETTE)["dark"];

export default function Stage(props: StageProps) {
  return (
    <Canvas
      frameloop="demand"
      shadows="percentage"
      dpr={[1, 1.8]}
      camera={{ position: [0, 5.2, 19], fov: 20 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
      onCreated={() => requestAnimationFrame(props.onReady)}
    >
      <Scene {...props} />
    </Canvas>
  );
}

function Scene({ centres, open, lesson, dark, still, hover, onHover, onPick }: StageProps) {
  const c = dark ? PALETTE.dark : PALETTE.light;
  const { viewport, invalidate, camera, size } = useThree();
  const aim = useRef({ x: 0, y: 0 });

  useEffect(() => invalidate(), [invalidate, open, lesson, dark, size]);
  useEffect(() => {
    if (still) return;
    const move = (e: PointerEvent) => {
      aim.current = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 };
      invalidate();
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, [invalidate, still]);

  useFrame((state, dt) => {
    const x = aim.current.x * 1.6;
    const y = 5.2 - aim.current.y * 0.8;
    const d = Math.min(dt, 0.05);
    camera.position.x = THREE.MathUtils.damp(camera.position.x, x, 3, d);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, y, 3, d);
    camera.lookAt(0, 1.7, 0);
    if (Math.abs(camera.position.x - x) + Math.abs(camera.position.y - y) > 0.004) state.invalidate();
  });

  const step = viewport.width / 3;
  const scale = Math.min(1.26, step / 5.4);
  return (
    <>
      <ambientLight intensity={dark ? 0.35 : 1.5} />
      <directionalLight position={[-5, 9, 7]} intensity={dark ? 2.2 : 2.4} castShadow shadow-mapSize={[2048, 2048]} shadow-radius={6} shadow-bias={-0.0004}>
        <orthographicCamera attach="shadow-camera" args={[-14, 14, 8, -6, 0.5, 30]} />
      </directionalLight>
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={3} position={[0, 6, 4]} scale={[14, 3, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[-8, 2, 2]} rotation-y={Math.PI / 2} scale={[8, 4, 1]} color="#c9b8ff" />
        <Lightformer form="rect" intensity={1.2} position={[8, 2, 1]} rotation-y={-Math.PI / 2} scale={[8, 4, 1]} color="#ffd9a0" />
      </Environment>
      <Floor c={c} />
      {centres.map((centre, i) => (
        <group key={centre.name} position={[(i - 1) * step, 0, 0]} scale={scale}>
          <group rotation-y={-0.4 - Math.atan2((i - 1) * step, 19)}>
            <Tray centre={centre} open={open} lesson={lesson} c={c} still={still} delay={i * 0.16} hover={hover === i} onHover={(on) => onHover(on ? i : null)} onPick={() => onPick(i)} />
          </group>
        </group>
      ))}
    </>
  );
}

function Tray({ centre, open, lesson, c, still, delay, hover, onHover, onPick }: { centre: DemoCentre; open: boolean; lesson: number; c: Colors; still: boolean; delay: number; hover: boolean; onHover: (on: boolean) => void; onPick: () => void }) {
  const lid = useRef<THREE.Group>(null);
  const slabs = useRef<(THREE.Mesh | null)[]>([]);
  const wait = useRef(0.1 + delay); // boxes land one after another on arrival
  const tone = useMemo(() => ({ taught: new THREE.Color(c.taught), untaught: new THREE.Color(c.untaught), now: new THREE.Color() }), [c]);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [hover, invalidate]);
  useEffect(() => {
    wait.current = open ? delay : 0;
  }, [open, delay]);

  useFrame((state, dt) => {
    const d = still ? 10 : Math.min(dt, 0.05);
    let busy = false;
    if (wait.current > 0 && !still) {
      wait.current -= d;
      busy = true;
    } else if (lid.current) {
      const target = open ? 3.6 : hover ? 0.32 : 0;
      const y = THREE.MathUtils.damp(lid.current.position.y, target, open ? 3.4 : 8, d);
      lid.current.position.y = y;
      lid.current.rotation.x = -y * 0.09;
      const fade = 1 - THREE.MathUtils.smoothstep(y, 0.9, 2.6);
      lid.current.visible = fade > 0.02;
      lid.current.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | undefined;
        if (m) m.opacity = fade;
      });
      if (Math.abs(y - target) > 0.004) busy = true;
    }
    slabs.current.forEach((mesh, slot) => {
      if (!mesh) return;
      const h = Math.max(0.05, riseAt(centre.rise, slot, lesson) / POINTS_PER_UNIT);
      const now = THREE.MathUtils.damp(mesh.scale.y, h, 9, d);
      mesh.scale.y = now;
      mesh.position.y = 0.16 + now / 2;
      const m = mesh.material as THREE.MeshPhysicalMaterial;
      tone.now.copy(slot < lesson ? tone.taught : tone.untaught);
      m.color.lerp(tone.now, still ? 1 : 1 - Math.exp(-9 * d));
      m.emissive.copy(m.color);
      if (Math.abs(now - h) > 0.002 || Math.abs(m.color.r - tone.now.r) > 0.004) busy = true;
    });
    if (busy) state.invalidate();
  });

  return (
    <group onClick={(e) => { e.stopPropagation(); onPick(); }} onPointerOver={(e) => { e.stopPropagation(); onHover(true); }} onPointerOut={() => onHover(false)}>
      <RoundedBox args={[4.2, 0.16, 2.3]} radius={0.07} position={[0, 0.08, 0]} receiveShadow castShadow>
        <meshPhysicalMaterial color={c.base} roughness={0.35} clearcoat={0.7} />
      </RoundedBox>
      {centre.lessons.map((name, slot) => (
        <mesh key={name} ref={(m) => { slabs.current[slot] = m; }} position={[(slot - 3.5) * SLAB.gap, 0.2, 0]} scale={[1, 0.05, 1]} castShadow receiveShadow>
          <boxGeometry args={[SLAB.w, 1, SLAB.depth]} />
          <meshPhysicalMaterial color={c.untaught} emissiveIntensity={0.16} roughness={0.16} clearcoat={1} clearcoatRoughness={0.1} />
        </mesh>
      ))}
      <group ref={lid} position-y={still ? 0 : 2.4}>
        <RoundedBox args={[LID.w, LID.h, LID.d]} radius={0.16} smoothness={5} position={[0, LID.h / 2 + 0.17, 0]} castShadow>
          <meshPhysicalMaterial color={c.lid} roughness={0.42} clearcoat={0.5} transparent />
        </RoundedBox>
        <Card centre={centre} ink={c.ink} />
      </group>
    </group>
  );
}

/** The report card printed on the front of each box. */
function Card({ centre, ink }: { centre: DemoCentre; ink: string }) {
  const invalidate = useThree((s) => s.invalidate);
  const [map, setMap] = useState<THREE.CanvasTexture | null>(null);
  useEffect(() => {
    let live = true;
    let made: THREE.CanvasTexture | null = null;
    const hand = '400 92px "Playwrite VN Variable"';
    const text = '600 190px "Be Vietnam Pro"';
    void Promise.allSettled([document.fonts.load(hand, centre.name), document.fonts.load(text, "74")]).then(() => {
      if (!live) return;
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 660;
      const g = canvas.getContext("2d");
      if (!g) return;
      g.strokeStyle = g.fillStyle = ink;
      g.lineWidth = 7;
      g.strokeRect(28, 28, 968, 604);
      g.lineWidth = 2.5;
      g.strokeRect(46, 46, 932, 568);
      g.font = `${hand}, cursive`;
      g.fillText(centre.name, 100, 220);
      g.font = `${text}, sans-serif`;
      g.fillText(String(centre.first), 96, 490);
      g.textAlign = "right";
      g.fillText(String(centre.last), 928, 490);
      g.lineWidth = 9;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(400, 424);
      g.lineTo(620, 424);
      g.moveTo(584, 388);
      g.lineTo(622, 424);
      g.lineTo(584, 460);
      g.stroke();
      g.textAlign = "left";
      g.font = '500 44px "Be Vietnam Pro", sans-serif';
      g.fillText("First quiz", 100, 564);
      g.textAlign = "right";
      g.fillText("Last quiz", 924, 564);
      made = new THREE.CanvasTexture(canvas);
      made.colorSpace = THREE.SRGBColorSpace;
      made.anisotropy = 8;
      setMap(made);
      invalidate();
    });
    return () => {
      live = false;
      made?.dispose();
    };
  }, [centre, ink, invalidate]);
  if (!map) return null;
  return (
    <mesh position={[0, LID.h / 2 + 0.17, LID.d / 2 + 0.006]}>
      <planeGeometry args={[3.72, 2.4]} />
      <meshBasicMaterial map={map} transparent toneMapped={false} />
    </mesh>
  );
}

/** Notebook ruling that fades out, plus a soft shadow catcher. */
function Floor({ c }: { c: Colors }) {
  const uniforms = useMemo(() => ({ ink: { value: new THREE.Color(c.grid) } }), [c]);
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]}>
        <planeGeometry args={[60, 40]} />
        <shaderMaterial
          key={c.grid}
          transparent
          depthWrite={false}
          uniforms={uniforms}
          vertexShader="varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }"
          fragmentShader={`
            uniform vec3 ink; varying vec2 p;
            float rule(float v, float s){ float d = abs(fract(v / s - 0.5) - 0.5) * s; return 1.0 - smoothstep(0.0, fwidth(v) * 1.4, d); }
            void main(){
              float big = max(rule(p.x, 1.0), rule(p.y, 1.0));
              float fine = rule(p.y, 0.25) * 0.35;
              float fade = smoothstep(17.0, 3.0, length(p * vec2(0.8, 1.5))) * smoothstep(-6.2, -2.5, p.y);
              gl_FragColor = vec4(ink, max(big, fine) * fade * 0.5);
              #include <colorspace_fragment>
            }`}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.002, 0]} receiveShadow>
        <planeGeometry args={[60, 40]} />
        <shadowMaterial transparent opacity={0.34} color={c.floor === "#f5f2ff" ? "#3b1fa0" : "#000000"} />
      </mesh>
    </>
  );
}
