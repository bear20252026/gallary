import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { PRINTS, SHEET_URL } from './data';
import {
  GALLERY,
  getFocusPose,
  getWalkOffset,
  getWalkPose,
  interpolateGlidePose,
  poseToCameraTransform,
  shortestAngle,
  snapSlotTarget,
  easeOutExpo,
  type CameraPose,
} from './math';

export interface GalleryHandle {
  stepSlot: (dir: 1 | -1) => void;
  stepBack: () => void;
  focusNearestOuterPrint: (printId: number) => void;
}

interface GalleryCanvasProps {
  active: boolean;
  reducedMotion: boolean;
  onIntroStart: () => void;
  onFocusChange: (focused: boolean, printId: number | null) => void;
  onOpenPrint: (printId: number, fromRect: DOMRect | null) => void;
  onPillChange: (pill: { visible: boolean; x: number; y: number }) => void;
  onHoverPrintChange: (hovering: boolean) => void;
  onDragChange: (dragging: boolean) => void;
}

interface PrintUserData {
  printId: number;
  wall: 'outer' | 'inner';
  angle: number;
  group: THREE.Group;
}

const SMALL_QUERY =
  '(max-width: 819px), (orientation: portrait) and (max-width: 1100px), (orientation: landscape) and (max-height: 500px)';

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function makeVerticalGradientTexture(
  stops: Array<[number, string]>,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeFloorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const rInner = (512 * GALLERY.RIN) / GALLERY.R;
  const grad = ctx.createRadialGradient(512, 512, rInner, 512, 512, 512);
  grad.addColorStop(0, '#EDD6B0');
  grad.addColorStop(0.55, '#F3E1C3');
  grad.addColorStop(1, '#EFDAB8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeRadialPlaneTexture(
  innerColor: string,
  outerColor: string,
  stopRatio: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 128 * stopRatio, 128, 128, 128);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawLabelCanvas(
  canvas: HTMLCanvasElement,
  print: (typeof PRINTS)[number],
) {
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 640, 260);
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#3A3550';
  ctx.font = '500 58px Newsreader, Georgia, serif';
  ctx.fillText(print.artist, 30, 82);

  ctx.font = 'italic 400 54px Newsreader, Georgia, serif';
  ctx.fillText(print.title, 30, 150);

  ctx.fillStyle = 'rgba(58, 53, 80, 0.7)';
  ctx.font = '400 30px "DM Mono", ui-monospace, monospace';
  ctx.fillText(`${print.year} · PRINT`, 30, 215);
}

export const GalleryCanvas = forwardRef<GalleryHandle, GalleryCanvasProps>(
  function GalleryCanvas(
    {
      active,
      reducedMotion,
      onIntroStart,
      onFocusChange,
      onOpenPrint,
      onPillChange,
      onHoverPrintChange,
      onDragChange,
    },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);

    const callbacksRef = useRef({
      onIntroStart,
      onFocusChange,
      onOpenPrint,
      onPillChange,
      onHoverPrintChange,
      onDragChange,
    });
    callbacksRef.current = {
      onIntroStart,
      onFocusChange,
      onOpenPrint,
      onPillChange,
      onHoverPrintChange,
      onDragChange,
    };

    const activeRef = useRef(active);
    activeRef.current = active;

    const reducedMotionRef = useRef(reducedMotion);
    reducedMotionRef.current = reducedMotion;

    const controlsApiRef = useRef<GalleryHandle>({
      stepSlot: () => {},
      stepBack: () => {},
      focusNearestOuterPrint: () => {},
    });

    useImperativeHandle(ref, () => ({
      stepSlot: (dir) => controlsApiRef.current.stepSlot(dir),
      stepBack: () => controlsApiRef.current.stepBack(),
      focusNearestOuterPrint: (printId) =>
        controlsApiRef.current.focusNearestOuterPrint(printId),
    }));

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
      );
      renderer.setSize(window.innerWidth, window.innerHeight);
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#FFF9EC');
      scene.fog = new THREE.Fog('#FFF9EC', 10, 46);

      const getViewportFlags = () => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const isSmall = window.matchMedia(SMALL_QUERY).matches;
        const isPortraitSmall = isSmall && h > w;
        return { w, h, isSmall, isPortraitSmall };
      };

      const initialVp = getViewportFlags();
      const camera = new THREE.PerspectiveCamera(
        initialVp.w >= initialVp.h ? 56 : 70,
        initialVp.w / Math.max(1, initialVp.h),
        0.05,
        100,
      );

      scene.add(new THREE.HemisphereLight(0xfffdf6, 0xe9cfa6, 1.55));
      scene.add(new THREE.AmbientLight(0xfff6e6, 0.55));

      // Room surfaces (all MeshBasicMaterial as specified)
      const outerWallTex = makeVerticalGradientTexture(
        [
          [0, '#F5EBD8'],
          [0.2, '#FBF3E3'],
          [0.6, '#FBF3E3'],
          [0.86, '#F8EDD9'],
          [1, '#EFDFC4'],
        ],
        maxAniso,
      );
      const outerWallGeo = new THREE.CylinderGeometry(
        GALLERY.R,
        GALLERY.R,
        GALLERY.H,
        160,
        1,
        true,
      );
      const outerWallMat = new THREE.MeshBasicMaterial({
        map: outerWallTex,
        side: THREE.BackSide,
      });
      const outerWall = new THREE.Mesh(outerWallGeo, outerWallMat);
      outerWall.position.y = GALLERY.H / 2;
      scene.add(outerWall);

      const innerPillarTex = makeVerticalGradientTexture(
        [
          [0, '#F7EEDD'],
          [0.3, '#FFFAF0'],
          [0.8, '#FDF5E6'],
          [1, '#F1E1C6'],
        ],
        maxAniso,
      );
      const innerPillarGeo = new THREE.CylinderGeometry(
        GALLERY.RIN,
        GALLERY.RIN,
        GALLERY.H,
        120,
        1,
        true,
      );
      const innerPillarMat = new THREE.MeshBasicMaterial({
        map: innerPillarTex,
        side: THREE.FrontSide,
      });
      const innerPillar = new THREE.Mesh(innerPillarGeo, innerPillarMat);
      innerPillar.position.y = GALLERY.H / 2;
      scene.add(innerPillar);

      const floorTex = makeFloorTexture(maxAniso);
      const floorGeo = new THREE.CircleGeometry(GALLERY.R, 160);
      const floorMat = new THREE.MeshBasicMaterial({ map: floorTex });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      scene.add(floorMesh);

      const ceilingGeo = new THREE.CircleGeometry(GALLERY.R, 160);
      const ceilingMat = new THREE.MeshBasicMaterial({
        color: '#FAF1E0',
        side: THREE.BackSide,
      });
      const ceilingMesh = new THREE.Mesh(ceilingGeo, ceilingMat);
      ceilingMesh.rotation.x = -Math.PI / 2;
      ceilingMesh.position.y = GALLERY.H;
      scene.add(ceilingMesh);

      // Shared print group geometries & textures
      const haloTex = makeRadialPlaneTexture(
        'rgba(255,255,255,0.95)',
        'rgba(255,255,255,0)',
        0.35,
      );
      const shadowTex = makeRadialPlaneTexture(
        'rgba(120,90,50,0.28)',
        'rgba(120,90,50,0)',
        0.25,
      );

      const haloGeo = new THREE.PlaneGeometry(2.1 * GALLERY.PW, 1.75 * GALLERY.PH);
      const haloMat = new THREE.MeshBasicMaterial({
        map: haloTex,
        transparent: true,
        depthWrite: false,
        fog: true,
      });

      const shadowGeo = new THREE.PlaneGeometry(1.25 * GALLERY.PW, 1.18 * GALLERY.PH);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        fog: true,
      });

      const frameGeo = new THREE.BoxGeometry(
        GALLERY.PW + 0.07,
        GALLERY.PH + 0.07,
        0.06,
      );
      const frameMat = new THREE.MeshBasicMaterial({ color: '#D3AA72' });

      const printGeo = new THREE.PlaneGeometry(GALLERY.PW, GALLERY.PH);
      const labelGeo = new THREE.PlaneGeometry(0.92, (0.92 * 260) / 640);

      // 9 print materials & 9 label canvases/textures
      const printMaterials: THREE.MeshBasicMaterial[] = PRINTS.map(
        () => new THREE.MeshBasicMaterial({ color: '#F6EAD8' }),
      );
      const labelCanvases: HTMLCanvasElement[] = [];
      const labelTextures: THREE.CanvasTexture[] = [];
      const labelMaterials: THREE.MeshBasicMaterial[] = PRINTS.map((print) => {
        const canvas = document.createElement('canvas');
        canvas.width = 640;
        canvas.height = 260;
        drawLabelCanvas(canvas, print);
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        labelCanvases.push(canvas);
        labelTextures.push(tex);
        return new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
        });
      });

      const raycastTargets: THREE.Mesh[] = [];
      const outerPrintMeshes: THREE.Mesh[] = [];

      const createPrintGroup = (
        printId: number,
        wall: 'outer' | 'inner',
        angle: number,
      ) => {
        const group = new THREE.Group();

        const halo = new THREE.Mesh(haloGeo, haloMat);
        halo.position.set(0, GALLERY.PY + 0.05, 0.005);
        group.add(halo);

        const shadow = new THREE.Mesh(shadowGeo, shadowMat);
        shadow.position.set(0.05, GALLERY.PY - 0.06, 0.01);
        group.add(shadow);

        const frame = new THREE.Mesh(frameGeo, frameMat);
        frame.position.set(0, GALLERY.PY, 0.045);
        group.add(frame);

        const printMesh = new THREE.Mesh(printGeo, printMaterials[printId]);
        printMesh.position.set(0, GALLERY.PY, 0.077);
        const userData: PrintUserData = { printId, wall, angle, group };
        printMesh.userData = userData;
        group.add(printMesh);

        const label = new THREE.Mesh(labelGeo, labelMaterials[printId]);
        label.position.set(
          -GALLERY.PW / 2 + 0.46,
          GALLERY.PY - GALLERY.PH / 2 - 0.42,
          0.02,
        );
        group.add(label);

        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        if (wall === 'outer') {
          group.position.set(17.98 * cosA, 0, 17.98 * sinA);
          group.lookAt(0, 0, 0);
          outerPrintMeshes.push(printMesh);
        } else {
          const x = 12.22 * cosA;
          const z = 12.22 * sinA;
          group.position.set(x, 0, z);
          group.lookAt(x * 2, 0, z * 2);
        }

        scene.add(group);
        raycastTargets.push(printMesh);
      };

      for (let s = 0; s < GALLERY.OUTER_COUNT; s++) {
        createPrintGroup(s % PRINTS.length, 'outer', s * GALLERY.STEP);
      }

      for (let k = 0; k < GALLERY.INNER_COUNT; k++) {
        createPrintGroup(
          (k + 4) % PRINTS.length,
          'inner',
          (k + 0.5) * GALLERY.INNER_STEP,
        );
      }

      // Mutable animation & navigation state
      let dOffset = getWalkOffset(initialVp.isPortraitSmall);
      let targetTh = dOffset;
      const walkBase = getWalkPose(targetTh, initialVp.isPortraitSmall);
      let currentPose: CameraPose = {
        ...walkBase,
        th: walkBase.th + 0.16,
        r: walkBase.r - 0.35,
      };
      let mode: 'walk' | 'focus' = 'walk';
      let focusedMesh: THREE.Mesh | null = null;
      let introStarted = false;
      let introActive = false;
      let introStartMs = 0;
      let introFrom: CameraPose = { ...currentPose };
      let introTo: CameraPose = { ...walkBase };

      let glideActive = false;
      let glideStartMs = 0;
      let glideFrom: CameraPose = { ...currentPose };
      let glideTo: CameraPose = { ...walkBase };

      let needsRender = true;
      let renderBusy = false;
      let rafId = 0;
      let timeoutId = 0;
      let disposed = false;
      let lastTickMs = performance.now();

      const syncCamera = () => {
        const tf = poseToCameraTransform(currentPose);
        camera.position.set(tf.position[0], tf.position[1], tf.position[2]);
        camera.lookAt(tf.lookAt[0], tf.lookAt[1], tf.lookAt[2]);
      };

      const _corner = new THREE.Vector3();
      const getProjectedMeshRect = (mesh: THREE.Mesh): DOMRect => {
        mesh.updateWorldMatrix(true, false);
        camera.updateMatrixWorld();
        const hw = GALLERY.PW / 2;
        const hh = GALLERY.PH / 2;
        const corners = [
          [-hw, -hh, 0],
          [hw, -hh, 0],
          [-hw, hh, 0],
          [hw, hh, 0],
        ];
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const [cx, cy, cz] of corners) {
          _corner.set(cx, cy, cz).applyMatrix4(mesh.matrixWorld).project(camera);
          const sx = ((_corner.x + 1) * 0.5) * window.innerWidth;
          const sy = ((1 - _corner.y) * 0.5) * window.innerHeight;
          minX = Math.min(minX, sx);
          maxX = Math.max(maxX, sx);
          minY = Math.min(minY, sy);
          maxY = Math.max(maxY, sy);
        }
        return new DOMRect(minX, minY, maxX - minX, maxY - minY);
      };

      const updateSmallScreenPill = () => {
        const { isSmall } = getViewportFlags();
        if (isSmall && mode === 'focus' && focusedMesh && !glideActive) {
          const rect = getProjectedMeshRect(focusedMesh);
          callbacksRef.current.onPillChange({
            visible: true,
            x: rect.left + rect.width * 0.5,
            y: rect.top + rect.height * 0.55,
          });
        } else if (isSmall) {
          callbacksRef.current.onPillChange({ visible: false, x: 0, y: 0 });
        }
      };

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          timeoutId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            timeoutId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timeoutId = window.setTimeout(cb, 80);
          }
        };
        timeoutId = window.setTimeout(poll, 5);
      };

      const scheduleLoop = () => {
        if (disposed || renderBusy) return;
        const moving =
          introActive ||
          glideActive ||
          (mode === 'walk' && Math.abs(targetTh - currentPose.th) > 1e-4) ||
          needsRender;

        if (!moving) return;

        renderBusy = true;
        rafId = window.requestAnimationFrame((nowMs) => {
          renderBusy = false;
          if (disposed) return;

          const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastTickMs) / 1000));
          lastTickMs = nowMs;

          if (introActive) {
            const dur = reducedMotionRef.current ? 0 : GALLERY.INTRO_DURATION * 1000;
            const rawT = dur <= 0 ? 1 : Math.min(1, (nowMs - introStartMs) / dur);
            const k = easeOutExpo(rawT);
            currentPose = {
              th: introFrom.th + (introTo.th - introFrom.th) * k,
              r: introFrom.r + (introTo.r - introFrom.r) * k,
              yaw: introTo.yaw,
              y: introTo.y,
              pitch: introTo.pitch,
            };
            if (rawT >= 1) {
              introActive = false;
              currentPose = { ...introTo };
            }
          } else if (glideActive) {
            const dur = reducedMotionRef.current ? 0 : GALLERY.GLIDE_DURATION * 1000;
            const rawT = dur <= 0 ? 1 : Math.min(1, (nowMs - glideStartMs) / dur);
            currentPose = interpolateGlidePose(glideFrom, glideTo, rawT);
            if (rawT >= 1) {
              glideActive = false;
              currentPose = { ...glideTo };
              updateSmallScreenPill();
            }
          } else if (mode === 'walk') {
            if (reducedMotionRef.current) {
              currentPose.th = targetTh;
            } else {
              const alpha = 1 - Math.exp(-dt / GALLERY.WALK_TAU);
              currentPose.th += (targetTh - currentPose.th) * alpha;
              if (Math.abs(targetTh - currentPose.th) <= 1e-4) {
                currentPose.th = targetTh;
              }
            }
          }

          needsRender = false;
          syncCamera();
          renderer.render(scene, camera);

          const stillMoving =
            introActive ||
            glideActive ||
            (mode === 'walk' && Math.abs(targetTh - currentPose.th) > 1e-4) ||
            needsRender;

          if (stillMoving) {
            if (isSoftwareGl) {
              afterDraw(scheduleLoop);
            } else {
              scheduleLoop();
            }
          }
        });
      };

      const requestRender = () => {
        needsRender = true;
        lastTickMs = performance.now();
        scheduleLoop();
      };

      // Initial render behind veil
      syncCamera();
      renderer.render(scene, camera);

      // Opening sequence: wait for art texture + document.fonts.ready (4s failsafe)
      let artLoaded = false;
      let fontsLoaded = false;

      const tryStartIntro = () => {
        if (disposed || introStarted) return;
        if (!artLoaded || !fontsLoaded) return;
        introStarted = true;
        const vp = getViewportFlags();
        dOffset = getWalkOffset(vp.isPortraitSmall);
        targetTh = dOffset;
        introTo = getWalkPose(targetTh, vp.isPortraitSmall);

        if (reducedMotionRef.current) {
          currentPose = { ...introTo };
          introActive = false;
          callbacksRef.current.onIntroStart();
          requestRender();
          return;
        }

        introFrom = {
          ...introTo,
          th: introTo.th + 0.16,
          r: introTo.r - 0.35,
        };
        currentPose = { ...introFrom };
        introActive = true;
        introStartMs = performance.now();
        callbacksRef.current.onIntroStart();
        requestRender();
      };

      const texLoader = new THREE.TextureLoader();
      texLoader.setCrossOrigin('anonymous');
      texLoader.load(
        SHEET_URL,
        (sheetTex) => {
          if (disposed) {
            sheetTex.dispose();
            return;
          }
          PRINTS.forEach((p, idx) => {
            const tex = sheetTex.clone();
            tex.image = sheetTex.image;
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = maxAniso;
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
            tex.repeat.set(p.crop.repeatX, p.crop.repeatY);
            tex.offset.set(p.crop.offsetX, p.crop.offsetY);
            tex.needsUpdate = true;
            printMaterials[idx].color.set('#ffffff');
            printMaterials[idx].map = tex;
            printMaterials[idx].needsUpdate = true;
          });
          sheetTex.dispose();
          artLoaded = true;
          requestRender();
          tryStartIntro();
        },
        undefined,
        () => {
          artLoaded = true;
          tryStartIntro();
        },
      );

      document.fonts.ready.then(() => {
        if (disposed) return;
        PRINTS.forEach((p, idx) => {
          drawLabelCanvas(labelCanvases[idx], p);
          labelTextures[idx].needsUpdate = true;
        });
        fontsLoaded = true;
        requestRender();
        tryStartIntro();
      });

      const failsafeTimer = window.setTimeout(() => {
        artLoaded = true;
        fontsLoaded = true;
        tryStartIntro();
      }, 4000);

      // Glide helpers
      const startGlideToFocus = (mesh: THREE.Mesh) => {
        const data = mesh.userData as PrintUserData;
        const vp = getViewportFlags();
        const resolvedAngle = shortestAngle(data.angle, currentPose.th);
        glideFrom = { ...currentPose };
        glideTo = getFocusPose(resolvedAngle, data.wall, vp.isPortraitSmall);
        glideStartMs = performance.now();
        glideActive = true;
        introActive = false;
        mode = 'focus';
        focusedMesh = mesh;
        callbacksRef.current.onFocusChange(true, data.printId);
        callbacksRef.current.onPillChange({ visible: false, x: 0, y: 0 });
        requestRender();
      };

      const stepBackToWalk = () => {
        if (mode !== 'focus') return;
        const vp = getViewportFlags();
        dOffset = getWalkOffset(vp.isPortraitSmall);
        targetTh = currentPose.th + dOffset;
        glideFrom = { ...currentPose };
        glideTo = getWalkPose(targetTh, vp.isPortraitSmall);
        glideStartMs = performance.now();
        glideActive = true;
        introActive = false;
        mode = 'walk';
        focusedMesh = null;
        callbacksRef.current.onFocusChange(false, null);
        callbacksRef.current.onPillChange({ visible: false, x: 0, y: 0 });
        callbacksRef.current.onHoverPrintChange(false);
        requestRender();
      };

      controlsApiRef.current = {
        stepSlot: (dir: 1 | -1) => {
          if (mode === 'focus') {
            stepBackToWalk();
          }
          const vp = getViewportFlags();
          dOffset = getWalkOffset(vp.isPortraitSmall);
          targetTh = snapSlotTarget(targetTh, dir, dOffset);
          requestRender();
        },
        stepBack: () => {
          stepBackToWalk();
        },
        focusNearestOuterPrint: (printId: number) => {
          let bestMesh: THREE.Mesh | null = null;
          let bestDist = Infinity;
          for (const mesh of outerPrintMeshes) {
            const data = mesh.userData as PrintUserData;
            if (data.printId !== printId) continue;
            const resolved = shortestAngle(data.angle, currentPose.th);
            const dist = Math.abs(resolved - currentPose.th);
            if (dist < bestDist) {
              bestDist = dist;
              bestMesh = mesh;
            }
          }
          if (bestMesh) {
            startGlideToFocus(bestMesh);
          }
        },
      };

      // Raycasting & Pointer Events
      const raycaster = new THREE.Raycaster();
      const ndc = new THREE.Vector2();
      let pointerDown = false;
      let didDrag = false;
      let downX = 0;
      let downY = 0;
      let lastClientX = -1;
      let lastClientY = -1;
      let startTargetTh = targetTh;
      let lastHoverCheck = 0;

      const raycastAt = (clientX: number, clientY: number): THREE.Mesh | null => {
        ndc.x = (clientX / window.innerWidth) * 2 - 1;
        ndc.y = -(clientY / window.innerHeight) * 2 + 1;
        raycaster.setFromCamera(ndc, camera);
        const hits = raycaster.intersectObjects(raycastTargets, false);
        return hits.length > 0 ? (hits[0].object as THREE.Mesh) : null;
      };

      const refreshDesktopPill = () => {
        const vp = getViewportFlags();
        if (vp.isSmall || lastClientX < 0 || mode !== 'focus' || !focusedMesh) return;
        const hit = raycastAt(lastClientX, lastClientY);
        if (hit && hit === focusedMesh) {
          callbacksRef.current.onPillChange({
            visible: true,
            x: lastClientX,
            y: lastClientY,
          });
        }
      };

      const domEl = renderer.domElement;

      const onPointerDown = (e: PointerEvent) => {
        if (!activeRef.current || e.button !== 0) return;
        pointerDown = true;
        didDrag = false;
        downX = e.clientX;
        downY = e.clientY;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        startTargetTh = targetTh;
        try {
          domEl.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!activeRef.current) return;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        const vp = getViewportFlags();

        if (pointerDown) {
          const dx = e.clientX - downX;
          const dy = e.clientY - downY;
          if (!didDrag && Math.hypot(dx, dy) > 6) {
            didDrag = true;
            callbacksRef.current.onDragChange(true);
            if (mode === 'focus') {
              stepBackToWalk();
              startTargetTh = targetTh;
            }
          }
          if (didDrag) {
            const delta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
            const sens = vp.isSmall ? 0.0042 : 0.0022;
            targetTh = startTargetTh + delta * sens;
            requestRender();
          }
          return;
        }

        // Hover check (desktop)
        const now = performance.now();
        if (now - lastHoverCheck < 30) return;
        lastHoverCheck = now;

        const hit = raycastAt(e.clientX, e.clientY);
        callbacksRef.current.onHoverPrintChange(Boolean(hit));

        if (!vp.isSmall) {
          if (mode === 'focus' && hit && hit === focusedMesh) {
            callbacksRef.current.onPillChange({
              visible: true,
              x: e.clientX,
              y: e.clientY,
            });
          } else {
            callbacksRef.current.onPillChange({ visible: false, x: 0, y: 0 });
          }
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        if (!pointerDown) return;
        pointerDown = false;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        callbacksRef.current.onDragChange(false);
        try {
          domEl.releasePointerCapture(e.pointerId);
        } catch {
          // ignore
        }

        if (!activeRef.current || didDrag) return;

        const hit = raycastAt(e.clientX, e.clientY);
        if (hit) {
          const data = hit.userData as PrintUserData;
          if (mode === 'focus' && hit === focusedMesh) {
            const rect = getProjectedMeshRect(hit);
            callbacksRef.current.onPillChange({ visible: false, x: 0, y: 0 });
            callbacksRef.current.onOpenPrint(data.printId, rect);
          } else {
            startGlideToFocus(hit);
            window.setTimeout(refreshDesktopPill, 980);
          }
        } else if (mode === 'focus') {
          stepBackToWalk();
        }
      };

      const onWheel = (e: WheelEvent) => {
        if (!activeRef.current) return;
        e.preventDefault();
        if (mode === 'focus') {
          stepBackToWalk();
        }
        const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
        targetTh -= dy * 0.0016;
        requestRender();
      };

      const onKeyDown = (e: KeyboardEvent) => {
        if (!activeRef.current) return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;

        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          controlsApiRef.current.stepSlot(1);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          controlsApiRef.current.stepSlot(-1);
        } else if (e.key === 'Escape' && mode === 'focus') {
          stepBackToWalk();
        }
      };

      const onResize = () => {
        const vp = getViewportFlags();
        dOffset = getWalkOffset(vp.isPortraitSmall);
        camera.fov = vp.w >= vp.h ? 56 : 70;
        camera.aspect = vp.w / Math.max(1, vp.h);
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(
          isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
        );
        renderer.setSize(vp.w, vp.h);
        if (mode === 'walk' && !glideActive && !introActive) {
          const wp = getWalkPose(currentPose.th, vp.isPortraitSmall);
          currentPose = { ...wp };
        } else if (mode === 'focus' && focusedMesh && !glideActive) {
          const data = focusedMesh.userData as PrintUserData;
          currentPose = getFocusPose(
            currentPose.th,
            data.wall,
            vp.isPortraitSmall,
          );
          updateSmallScreenPill();
        }
        requestRender();
      };

      domEl.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      domEl.addEventListener('wheel', onWheel, { passive: false });
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('resize', onResize);

      return () => {
        disposed = true;
        window.clearTimeout(failsafeTimer);
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(timeoutId);

        domEl.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        domEl.removeEventListener('wheel', onWheel);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('resize', onResize);

        outerWallGeo.dispose();
        outerWallMat.dispose();
        outerWallTex.dispose();
        innerPillarGeo.dispose();
        innerPillarMat.dispose();
        innerPillarTex.dispose();
        floorGeo.dispose();
        floorMat.dispose();
        floorTex.dispose();
        ceilingGeo.dispose();
        ceilingMat.dispose();
        haloGeo.dispose();
        haloMat.dispose();
        haloTex.dispose();
        shadowGeo.dispose();
        shadowMat.dispose();
        shadowTex.dispose();
        frameGeo.dispose();
        frameMat.dispose();
        printGeo.dispose();
        labelGeo.dispose();

        for (const m of printMaterials) {
          m.map?.dispose();
          m.dispose();
        }
        for (const m of labelMaterials) {
          m.map?.dispose();
          m.dispose();
        }

        renderer.dispose();
      };
    }, []);

    return (
      <div
        ref={mountRef}
        className="w-full h-full"
        data-testid="gallery-canvas-mount"
      />
    );
  },
);
