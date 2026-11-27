"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { getMuscleTarget, MUSCLE_LABEL, rolesIn } from "@/lib/muscle-targets";
import { buildFromFrame } from "@/lib/figure-mesh";
import {
  VIEW_DIRECTION,
  figureFrame,
  getMotionClip,
  regionRoles,
  sampleClip,
  type FigureFrame,
  type PropKind,
  type V3,
} from "@/lib/motion-pose";
declare global {
  interface Window {
    __henglianMotion?: {
      renderer: string;
      ok: boolean;
      reason: string;
      phase: string;
      playing: boolean;
      speed: number;
      exerciseId: string;
      isometric: boolean;
      joints: number[];
      camera: number[];
      sample: number[];
      rafAlive: boolean;
    };
  }
}

export function MotionStage({
  exerciseId,
  name,
  reduced,
  onPhase,
  onFail,
}: {
  exerciseId: string;
  name: string;
  reduced: boolean;
  onPhase: (phase: string) => void;
  onFail: (reason: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [playing, setPlaying] = useState(!reduced);
  const [speed, setSpeed] = useState(1);
  const [phase, setPhase] = useState("起始态");
  const playingRef = useRef(playing);
  const speedRef = useRef(speed);
  const resetRef = useRef<() => void>(() => {});
  const onPhaseRef = useRef(onPhase);
  const onFailRef = useRef(onFail);
  playingRef.current = playing;
  speedRef.current = speed;
  onPhaseRef.current = onPhase;
  onFailRef.current = onFail;

  useEffect(() => {
    if (reduced) setPlaying(false);
  }, [reduced]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const clip = getMotionClip(exerciseId);
    if (!canvas) return;
    if (!clip) {
      setFailed("没有这个动作的三维参数");
      onFailRef.current("没有这个动作的三维参数");
      return;
    }
    let alive = true;
    let raf = 0;
    let renderer: MotionRenderer | null = null;
    const fail = (reason: string) => {
      if (!alive) return;
      setFailed(reason);
      onFailRef.current(reason);
      window.__henglianMotion = {
        renderer: "",
        ok: false,
        reason,
        phase: "起始态",
        playing: false,
        speed: 1,
        exerciseId,
        isometric: clip.isometric,
        joints: [],
        camera: [],
        sample: [],
        rafAlive: false,
      };
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      fail("显卡上下文中断");
      alive = false;
      cancelAnimationFrame(raf);
    };
    canvas.addEventListener("webglcontextlost", onLost);
    const stop = {
      current: () => {
        alive = false;
        cancelAnimationFrame(raf);
        canvas.removeEventListener("webglcontextlost", onLost);
      },
    };

    void (async () => {
      try {
        const THREE = await import("three");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        if (!alive) return;
        const gpu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "default" }) as MotionRenderer;
        renderer = gpu;
        const gl = gpu.getContext();
        if (!gl) {
          fail("浏览器没有提供 WebGL");
          return;
        }
        renderer.setClearColor(0x24282c, 1);
        renderer.setPixelRatio(1);
        renderer.shadowMap.enabled = true;
        const debug = gl.getExtension("WEBGL_debug_renderer_info");
        const rendererName = debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 40);
        const controls = new OrbitControls(camera, canvas);
        controls.enablePan = false;
        controls.minDistance = 1.15;
        controls.maxDistance = 6.5;
        const hemi = new THREE.HemisphereLight(0xd7dde6, 0x6a645c, 0.9);
        const sun = new THREE.DirectionalLight(0xfff2e4, 1.35);
        sun.position.set(2.2, 4.4, 2.4);
        sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024);
        const shadow = sun.shadow.camera;
        shadow.near = 0.2;
        shadow.far = 14;
        shadow.left = -2.6;
        shadow.right = 2.6;
        shadow.top = 2.6;
        shadow.bottom = -2.6;
        const fill = new THREE.DirectionalLight(0xc9d3df, 0.38);
        fill.position.set(-2.2, 2.4, -1.2);
        scene.add(hemi, sun, fill);
        const floor = new THREE.Mesh(
          new THREE.CircleGeometry(3.4, 48),
          new THREE.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.92, metalness: 0.02 }),
        );
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        scene.add(floor);
        const bodyMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, metalness: 0.03 });
        let geometry = new THREE.BufferGeometry();
        const body = new THREE.Mesh(geometry, bodyMaterial);
        body.castShadow = true;
        body.receiveShadow = true;
        scene.add(body);
        const metal = new THREE.MeshStandardMaterial({ color: 0x8e959c, metalness: 0.72, roughness: 0.28 });
        const plate = new THREE.MeshStandardMaterial({ color: 0x4e545a, metalness: 0.55, roughness: 0.38 });
        const supportMat = new THREE.MeshStandardMaterial({ color: 0x5c534c, roughness: 0.84 });
        const makeBell = () => {
          const group = new THREE.Group();
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 12), metal);
          bar.rotation.z = Math.PI / 2;
          group.add(bar);
          const plateGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.028, 16);
          for (const x of [-0.11, 0.11]) {
            const disc = new THREE.Mesh(plateGeo, plate);
            disc.rotation.z = Math.PI / 2;
            disc.position.x = x;
            group.add(disc);
          }
          group.traverse((child: { castShadow?: boolean; receiveShadow?: boolean }) => {
            child.castShadow = true;
            child.receiveShadow = true;
          });
          scene.add(group);
          return group;
        };
        const leftBell = makeBell();
        const rightBell = makeBell();
        const hipBell = makeBell();
        const towel = new THREE.Mesh(new THREE.BoxGeometry(1, 0.02, 0.05), new THREE.MeshStandardMaterial({ color: 0xd7d2c8, roughness: 0.9 }));
        const bench = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.55), supportMat);
        const wall = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.55, 0.08), new THREE.MeshStandardMaterial({ color: 0x4a5160, roughness: 0.88 }));
        const mat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.025, 1.55), new THREE.MeshStandardMaterial({ color: 0x2f5c4e, roughness: 0.9 }));
        for (const mesh of [towel, bench, wall, mat]) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          scene.add(mesh);
        }
        const roles = regionRoles(exerciseId);
        const home = { position: new THREE.Vector3(), target: new THREE.Vector3() };
        const fit = () => {
          const box = new THREE.Box3();
          for (const item of clip.phases) {
            for (const point of figureFrame(item.pose).cloud) box.expandByPoint(new THREE.Vector3(point[0], point[1], point[2]));
          }
          box.expandByScalar(0.32);
          const center = box.getCenter(new THREE.Vector3());
          const sphere = box.getBoundingSphere(new THREE.Sphere());
          const dist = Math.max(1.7, (sphere.radius / Math.sin((camera.fov * Math.PI) / 360)) * 0.92);
          const view = new THREE.Vector3(...VIEW_DIRECTION[clip.view]).normalize();
          camera.aspect = Math.max(0.4, (canvas.clientWidth || 640) / Math.max(1, canvas.clientHeight || 420));
          camera.position.copy(center).add(view.multiplyScalar(dist));
          camera.lookAt(center);
          camera.updateProjectionMatrix();
          controls.target.copy(center);
          controls.update();
          home.position.copy(camera.position);
          home.target.copy(center);
        };
        resetRef.current = fit;
        const resize = () => {
          const width = canvas.clientWidth || 640;
          const height = canvas.clientHeight || 420;
          renderer?.setSize(width, height, false);
          camera.aspect = width / Math.max(1, height);
          camera.updateProjectionMatrix();
        };
        const observer = new ResizeObserver(resize);
        observer.observe(canvas);
        resize();
        fit();
        const has = (prop: PropKind) => clip.props.includes(prop);
        const placeBell = (group: { visible: boolean; position: { set: (x: number, y: number, z: number) => void }; quaternion: { setFromUnitVectors: (a: unknown, b: unknown) => void } }, hand: V3, right: V3, visible: boolean) => {
          group.visible = visible;
          if (!visible) return;
          group.position.set(hand[0], hand[1], hand[2]);
          const axis = new THREE.Vector3(right[0], right[1], right[2]);
          if (axis.lengthSq() > 0.0001) {
            group.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), axis.normalize());
          }
        };
        let elapsed = 0;
        let last = performance.now();
        let lastLabel = "";
        let pixelTick = 0;
        const scratch = new Uint8Array(64 * 48 * 4);
        const draw = (frame: FigureFrame) => {
          const meshData = buildFromFrame(frame, roles, frame ? sampleClip(clip, elapsed).breath : 0);
          geometry.dispose();
          geometry = new THREE.BufferGeometry();
          geometry.setAttribute("position", new THREE.BufferAttribute(meshData.positions, 3));
          geometry.setAttribute("color", new THREE.BufferAttribute(meshData.colors, 3));
          geometry.setIndex(new THREE.BufferAttribute(meshData.indices, 1));
          geometry.computeVertexNormals();
          body.geometry = geometry;
          const showBells = has("bells");
          const showOne = has("bell-one") || has("goblet");
          placeBell(leftBell, frame.lHand, frame.right, showBells);
          placeBell(rightBell, has("goblet") ? mid(frame.lHand, frame.rHand) : frame.rHand, frame.right, showBells || showOne);
          placeBell(hipBell, frame.hips, frame.right, has("hip-bell"));
          towel.visible = has("towel");
          if (towel.visible) {
            const center = mid(frame.lHand, frame.rHand);
            towel.position.set(center[0], center[1], center[2]);
            towel.scale.set(Math.max(0.18, Math.hypot(frame.rHand[0] - frame.lHand[0], frame.rHand[2] - frame.lHand[2])), 1, 1);
          }
          bench.visible = has("bench");
          if (bench.visible) bench.position.set(frame.chest[0] - frame.forward[0] * 0.02, 0.16, frame.chest[2] - frame.forward[2] * 0.02);
          const wallFront = has("wall-front");
          const wallBack = has("wall-back");
          wall.visible = wallFront || wallBack;
          if (wall.visible) {
            const sign = wallFront ? 1 : -1;
            wall.position.set(frame.chest[0] + frame.forward[0] * 0.46 * sign, 0.82, frame.chest[2] + frame.forward[2] * 0.46 * sign);
          }
          mat.visible = has("mat");
          if (mat.visible) mat.position.set(frame.hips[0], 0.012, frame.hips[2]);
        };
        const tick = (now: number) => {
          if (!alive || !renderer) return;
          raf = requestAnimationFrame(tick);
          const dt = Math.min(0.05, (now - last) / 1000);
          last = now;
          if (playingRef.current) elapsed += dt * speedRef.current;
          const sample = sampleClip(clip, elapsed);
          const frame = figureFrame(sample.pose);
          draw(frame);
          controls.update();
          renderer.render(scene, camera);
          if (sample.phaseLabel !== lastLabel) {
            lastLabel = sample.phaseLabel;
            setPhase(sample.phaseLabel);
            onPhaseRef.current(sample.phaseLabel);
          }
          pixelTick += 1;
          if (pixelTick % 10 === 0) {
            const view = renderer.getContext();
            const width = renderer.domElement.width;
            const height = renderer.domElement.height;
            view.readPixels(Math.max(0, Math.floor(width / 2) - 32), Math.max(0, Math.floor(height / 2) - 24), 64, 48, view.RGBA, view.UNSIGNED_BYTE, scratch);
          }
          window.__henglianMotion = {
            renderer: rendererName,
            ok: true,
            reason: "",
            phase: sample.phaseLabel,
            playing: playingRef.current,
            speed: speedRef.current,
            exerciseId,
            isometric: clip.isometric,
            joints: [...frame.lKnee, ...frame.rKnee, ...frame.lHand, ...frame.rHand, ...frame.head],
            camera: camera.position.toArray(),
            sample: Array.from(scratch),
            rafAlive: true,
          };
        };
        raf = requestAnimationFrame(tick);
        const release = () => {
          alive = false;
          cancelAnimationFrame(raf);
          observer.disconnect();
          canvas.removeEventListener("webglcontextlost", onLost);
          controls.dispose();
          geometry.dispose();
          bodyMaterial.dispose();
          metal.dispose();
          plate.dispose();
          supportMat.dispose();
          floor.geometry.dispose();
          disposeMaterial(floor.material);
          towel.geometry.dispose();
          disposeMaterial(towel.material);
          bench.geometry.dispose();
          wall.geometry.dispose();
          disposeMaterial(wall.material);
          mat.geometry.dispose();
          disposeMaterial(mat.material);
          scene.traverse((child: { geometry?: { dispose: () => void } }) => {
            child.geometry?.dispose();
          });
          renderer?.dispose();
          renderer?.forceContextLoss();
          if (window.__henglianMotion?.exerciseId === exerciseId) window.__henglianMotion.rafAlive = false;
        };
        stop.current = release;
      } catch (error) {
        fail(error instanceof Error ? error.message : "三维示范启动失败");
      }
    })();

    return () => {
      stop.current();
    };
  }, [exerciseId]);

  const target = getMuscleTarget(exerciseId);
  const primary = target ? rolesIn(target, "primary").map((id) => MUSCLE_LABEL[id]) : [];
  const assist = target ? rolesIn(target, "assist").map((id) => MUSCLE_LABEL[id]) : [];
  const team = target ? rolesIn(target, "team").map((id) => MUSCLE_LABEL[id]) : [];

  if (failed) {
    return (
      <p role="status" data-motion-fallback={exerciseId} className="rounded-xl bg-secondary px-3 py-2 text-sm text-muted-foreground">
        三维示范没能启动：{failed}。下面仍是静态示意图。
      </p>
    );
  }

  return (
    <div data-motion-stage={exerciseId} data-isometric={getMotionClip(exerciseId)?.isometric ? "true" : "false"} className="overflow-hidden rounded-2xl bg-[#24282c] text-white ring-1 ring-foreground/15">
      <canvas ref={canvasRef} data-motion-canvas={exerciseId} className="h-[420px] w-full" role="img" aria-label={`${name}的三维动作示范，当前${phase}`} />
      <div className="flex flex-wrap items-center gap-2 px-3 py-3">
        <button type="button" data-testid="motion-play" className="inline-flex h-10 items-center gap-1 rounded-lg bg-white/10 px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={playing ? "暂停示范" : "播放示范"} onClick={() => setPlaying((value) => !value)}>
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
          {playing ? "暂停" : "播放"}
        </button>
        <button type="button" data-testid="motion-speed" className="inline-flex h-10 items-center rounded-lg bg-white/10 px-3 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2" aria-label={speed < 1 ? "把示范调回正常速度" : "把示范调到一半速度"} aria-pressed={speed < 1} onClick={() => setSpeed((value) => (value < 1 ? 1 : 0.5))}>
          {speed < 1 ? "0.5×" : "1×"}
        </button>
        <button type="button" data-testid="motion-reset" className="inline-flex h-10 items-center gap-1 rounded-lg bg-white/10 px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2" aria-label="重置视角" onClick={() => resetRef.current()}>
          <RotateCcw className="size-4" />
          视角
        </button>
        <p data-testid="motion-phase" className="text-sm" aria-live="polite">当前：{phase}</p>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-3 pb-2 text-xs text-white/80">
        {primary.length > 0 ? <p><span className="mr-1 inline-block size-2 align-middle" style={{ background: "#db5733" }} />主要用力：{primary.join("、")}</p> : null}
        {assist.length > 0 ? <p><span className="mr-1 inline-block size-2 align-middle" style={{ background: "#e09e52" }} />协助：{assist.join("、")}</p> : null}
        {team.length > 0 ? <p><span className="mr-1 inline-block size-2 align-middle" style={{ background: "#cc804d" }} />多块一起：{team.join("、")}</p> : null}
      </div>
      <p className="px-3 pb-3 text-xs leading-5 text-white/70">灰色示意人体，橙红是主要用力处，浅橙是协助。原创程序生成，不是真人，也不是医学测量。拖拽画面可以转动视角。这里的暂停只停示范，不停训练计时。</p>
    </div>
  );
}

interface MotionRenderer {
  dispose: () => void;
  forceContextLoss: () => void;
  getContext: () => WebGLRenderingContext;
  setClearColor: (color: number, alpha: number) => void;
  setPixelRatio: (value: number) => void;
  shadowMap: { enabled: boolean };
  setSize: (width: number, height: number, updateStyle?: boolean) => void;
  render: (scene: object, camera: object) => void;
  domElement: HTMLCanvasElement;
}

function disposeMaterial(material: { dispose?: () => void } | { dispose?: () => void }[]) {
  if (Array.isArray(material)) material.forEach((item) => item.dispose?.());
  else material.dispose?.();
}

function mid(a: V3, b: V3): V3 {
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
}
