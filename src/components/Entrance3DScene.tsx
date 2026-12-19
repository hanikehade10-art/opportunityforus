import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

interface Entrance3DSceneProps {
  opening: boolean;
  onFallback?: () => void;
}

// Reusable module-scoped math objects to prevent per-frame GC churn
const _dummy = new THREE.Object3D();
const _targetCamPos = new THREE.Vector3();
const _lookAtPos = new THREE.Vector3(0, -0.35, 0);

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(
      size / 2,
      size / 2,
      size * 0.06,
      size / 2,
      size / 2,
      size * 0.48
    );
    g.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
    g.addColorStop(0.55, 'rgba(6, 19, 43, 0.3)');
    g.addColorStop(1, 'rgba(6, 19, 43, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createArchShape(
  outerW: number,
  outerStraightH: number,
  innerW: number,
  innerStraightH: number
): THREE.Shape {
  const outerR = outerW / 2;
  const innerR = innerW / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-outerR, 0);
  shape.lineTo(outerR, 0);
  shape.lineTo(outerR, outerStraightH);
  shape.absarc(0, outerStraightH, outerR, 0, Math.PI, false);
  shape.lineTo(-outerR, 0);

  const hole = new THREE.Path();
  hole.moveTo(-innerR, 0);
  hole.lineTo(-innerR, innerStraightH);
  hole.absarc(0, innerStraightH, innerR, Math.PI, 0, true);
  hole.lineTo(innerR, 0);
  hole.lineTo(-innerR, 0);
  shape.holes.push(hole);
  return shape;
}

function createChevronShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, 0.72);
  s.lineTo(0.42, 0.24);
  s.lineTo(0.24, 0.24);
  s.lineTo(0, 0.51);
  s.lineTo(-0.24, 0.24);
  s.lineTo(-0.42, 0.24);
  s.closePath();
  return s;
}

export function Entrance3DScene({ opening, onFallback }: Entrance3DSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const openingRef = useRef(opening);
  const onFallbackRef = useRef(onFallback);

  useEffect(() => {
    openingRef.current = opening;
  }, [opening]);

  useEffect(() => {
    onFallbackRef.current = onFallback;
  }, [onFallback]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let frameId = 0;
    let isTimeoutId = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let pmremTarget: THREE.WebGLRenderTarget | null = null;
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    try {
      const isSoftwareGl = detectSoftwareWebGL();
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      renderer.setSize(width, height, false);
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x071633, 0.055);

      const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
      camera.position.set(-1.35, 0.85, 9.6);
      camera.lookAt(_lookAtPos);

      // Procedural Studio Reflections (RoomEnvironment)
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      pmremTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = pmremTarget.texture;
      pmremGenerator.dispose();

      // Studio 3-point Lighting Rig + Warm/Cool Contrast
      const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0b1f44, 1.05);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff4dd, 2.9);
      keyLight.position.set(4.5, 5.8, 5.2);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0xfca311, 2.4);
      rimLight.position.set(-4.2, 2.6, -3.5);
      scene.add(rimLight);

      const fillLight = new THREE.PointLight(0x4b6cb7, 5.2, 14, 2);
      fillLight.position.set(-3.2, -0.5, 4.0);
      scene.add(fillLight);

      if (!isSoftwareGl) {
        RectAreaLightUniformsLib.init();
        const softbox = new THREE.RectAreaLight(0xfff6e5, 3.2, 5.5, 2.2);
        softbox.position.set(0, 4.8, 3.2);
        softbox.lookAt(0, 0, 0);
        scene.add(softbox);
      }

      // Executive Material Library (Midnight Navy Lacquer + Gold + Slate Blue + Ivory Platinum)
      const matNavyLacquer = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x0b1f44,
          metalness: 0.25,
          roughness: 0.22,
          clearcoat: 0.94,
          clearcoatRoughness: 0.14,
          reflectivity: 0.9,
        })
      );

      const matPlinthSlate = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x071633,
          metalness: 0.28,
          roughness: 0.58,
        })
      );

      const matBrushedGold = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0xfca311,
          metalness: 0.94,
          roughness: 0.2,
          anisotropy: 0.78,
          anisotropyRotation: Math.PI / 6,
        })
      );

      const matBeaconGold = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfdb43b,
          metalness: 0.9,
          roughness: 0.18,
          emissive: 0xc97b04,
          emissiveIntensity: 0.55,
        })
      );

      const matPlatinum = trackMat(
        new THREE.MeshPhysicalMaterial({
          color: 0x4b6cb7,
          metalness: 0.78,
          roughness: 0.24,
        })
      );

      // Composite Hero Sculpture Root
      const heroGroup = new THREE.Group();
      heroGroup.position.set(0, -0.05, 0);
      scene.add(heroGroup);

      // Portal assembly (pivots at bottom-center on plinth)
      const portalGroup = new THREE.Group();
      portalGroup.position.y = -1.12;
      heroGroup.add(portalGroup);

      // Part 1: Outer beveled Midnight Navy lacquered arch
      const outerArchGeo = trackGeo(
        new THREE.ExtrudeGeometry(createArchShape(2.16, 1.12, 1.5, 1.05), {
          depth: 0.3,
          bevelEnabled: true,
          bevelThickness: 0.045,
          bevelSize: 0.04,
          bevelSegments: 4,
          curveSegments: 36,
        })
      );
      outerArchGeo.translate(0, 0, -0.15);
      const outerArchMesh = new THREE.Mesh(outerArchGeo, matNavyLacquer);
      outerArchMesh.castShadow = !isSoftwareGl;
      outerArchMesh.receiveShadow = !isSoftwareGl;
      portalGroup.add(outerArchMesh);

      // Part 2: Inner brushed-gold beveled trim collar
      const innerTrimGeo = trackGeo(
        new THREE.ExtrudeGeometry(createArchShape(1.52, 1.05, 1.34, 1.02), {
          depth: 0.36,
          bevelEnabled: true,
          bevelThickness: 0.02,
          bevelSize: 0.018,
          bevelSegments: 3,
          curveSegments: 36,
        })
      );
      innerTrimGeo.translate(0, 0, -0.18);
      const innerTrimMesh = new THREE.Mesh(innerTrimGeo, matBrushedGold);
      innerTrimMesh.castShadow = !isSoftwareGl;
      portalGroup.add(innerTrimMesh);

      // Part 3: Stepped architectural plinth (LatheGeometry)
      const plinthProfile = [
        new THREE.Vector2(0, -0.22),
        new THREE.Vector2(1.48, -0.22),
        new THREE.Vector2(1.44, -0.13),
        new THREE.Vector2(1.28, -0.11),
        new THREE.Vector2(1.24, -0.02),
        new THREE.Vector2(1.12, 0.0),
        new THREE.Vector2(0, 0.0),
      ];
      const plinthGeo = trackGeo(new THREE.LatheGeometry(plinthProfile, 48));
      const plinthMesh = new THREE.Mesh(plinthGeo, matPlinthSlate);
      plinthMesh.receiveShadow = !isSoftwareGl;
      plinthMesh.castShadow = !isSoftwareGl;
      portalGroup.add(plinthMesh);

      // Part 4: Gold plinth collar bevel ring
      const plinthRingGeo = trackGeo(new THREE.TorusGeometry(1.24, 0.022, 16, 64));
      plinthRingGeo.rotateX(Math.PI / 2);
      const plinthRingMesh = new THREE.Mesh(plinthRingGeo, matBrushedGold);
      plinthRingMesh.position.y = -0.02;
      portalGroup.add(plinthRingMesh);

      // Part 5: Horizontal gold horizon sill inside arch opening
      const sillGeo = trackGeo(new THREE.BoxGeometry(1.46, 0.055, 0.24));
      const sillMesh = new THREE.Mesh(sillGeo, matBrushedGold);
      sillMesh.position.set(0, 0.03, 0);
      portalGroup.add(sillMesh);

      // Part 6 & 7: Rising beveled chevron beacon + central faceted jewel
      const beaconGroup = new THREE.Group();
      beaconGroup.position.set(0, 0.22, 0);
      portalGroup.add(beaconGroup);

      const chevronGeo = trackGeo(
        new THREE.ExtrudeGeometry(createChevronShape(), {
          depth: 0.14,
          bevelEnabled: true,
          bevelThickness: 0.025,
          bevelSize: 0.022,
          bevelSegments: 3,
        })
      );
      chevronGeo.translate(0, 0, -0.07);
      const chevronMesh = new THREE.Mesh(chevronGeo, matBeaconGold);
      chevronMesh.castShadow = !isSoftwareGl;
      beaconGroup.add(chevronMesh);

      const upperChevronMesh = new THREE.Mesh(chevronGeo, matBrushedGold);
      upperChevronMesh.position.set(0, 0.34, 0);
      upperChevronMesh.scale.set(0.84, 0.84, 0.85);
      beaconGroup.add(upperChevronMesh);

      const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.068, 0.62, 6));
      const shaftMesh = new THREE.Mesh(shaftGeo, matPlatinum);
      shaftMesh.position.set(0, 0.16, 0);
      beaconGroup.add(shaftMesh);

      const jewelGeo = trackGeo(new THREE.OctahedronGeometry(0.16, 0));
      const jewelMesh = new THREE.Mesh(jewelGeo, matBeaconGold);
      jewelMesh.position.set(0, 1.38, 0);
      beaconGroup.add(jewelMesh);

      // Part 8: Grounded radial contact shadow beneath plinth
      const shadowTex = trackTex(createContactShadowTexture());
      const shadowPlaneGeo = trackGeo(new THREE.PlaneGeometry(4.4, 4.4));
      shadowPlaneGeo.rotateX(-Math.PI / 2);
      const shadowPlaneMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.72,
        })
      );
      const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
      shadowPlane.position.y = -0.235;
      portalGroup.add(shadowPlane);

      // Part 9: Dual counter-rotating orbital rings (Astrolabe framing)
      const primaryOrbitGroup = new THREE.Group();
      primaryOrbitGroup.rotation.set(0.58, -0.22, 0.18);
      heroGroup.add(primaryOrbitGroup);

      const goldRingGeo = trackGeo(new THREE.TorusGeometry(2.08, 0.026, 20, 96));
      const goldRingMesh = new THREE.Mesh(goldRingGeo, matBrushedGold);
      primaryOrbitGroup.add(goldRingMesh);

      // Precision radial ticks along primary ring (InstancedMesh)
      const tickCount = 24;
      const tickGeo = trackGeo(new THREE.BoxGeometry(0.024, 0.11, 0.024));
      const ticksMesh = new THREE.InstancedMesh(tickGeo, matBrushedGold, tickCount);
      for (let i = 0; i < tickCount; i++) {
        const angle = (i / tickCount) * Math.PI * 2;
        const r = 2.08;
        _dummy.position.set(Math.cos(angle) * r, Math.sin(angle) * r, 0);
        _dummy.rotation.set(0, 0, angle - Math.PI / 2);
        const major = i % 6 === 0;
        _dummy.scale.set(major ? 1.5 : 1, major ? 1.7 : 0.85, major ? 1.4 : 1);
        _dummy.updateMatrix();
        ticksMesh.setMatrixAt(i, _dummy.matrix);
      }
      ticksMesh.instanceMatrix.needsUpdate = true;
      ticksMesh.computeBoundingSphere();
      primaryOrbitGroup.add(ticksMesh);

      const secondaryOrbitGroup = new THREE.Group();
      secondaryOrbitGroup.rotation.set(-0.66, 0.34, -0.24);
      heroGroup.add(secondaryOrbitGroup);

      const platRingGeo = trackGeo(new THREE.TorusGeometry(2.42, 0.017, 16, 96));
      const platRingMesh = new THREE.Mesh(platRingGeo, matPlatinum);
      secondaryOrbitGroup.add(platRingMesh);

      // Part 10: Instanced drifting gold motes for depth
      const moteCount = 36;
      const moteGeo = trackGeo(new THREE.OctahedronGeometry(0.036, 0));
      const moteMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfca311,
          metalness: 0.9,
          roughness: 0.2,
          emissive: 0xb47006,
          emissiveIntensity: 0.45,
        })
      );
      const motesMesh = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
      const moteAngles = new Float32Array(moteCount);
      const moteRadii = new Float32Array(moteCount);
      const moteHeights = new Float32Array(moteCount);
      const moteSpeeds = new Float32Array(moteCount);
      const moteScales = new Float32Array(moteCount);

      for (let i = 0; i < moteCount; i++) {
        // Deterministic pseudo-random distribution for repeatable elegance
        const seed = (i * 0.61803398875) % 1;
        const seed2 = ((i * 1.3247179572) % 1);
        moteAngles[i] = seed * Math.PI * 2;
        moteRadii[i] = 1.85 + seed2 * 1.9;
        moteHeights[i] = -1.15 + ((i * 0.41421356) % 1) * 2.55;
        moteSpeeds[i] = 0.14 + seed * 0.22;
        moteScales[i] = 0.6 + seed2 * 0.9;
      }
      motesMesh.frustumCulled = false;
      scene.add(motesMesh);

      // Pre-warm shaders once on GPU devices
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Subtle pointer parallax
      let pointerX = 0;
      let pointerY = 0;
      const onPointerMove = (e: PointerEvent) => {
        pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        pointerY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      };
      window.addEventListener('pointermove', onPointerMove, { passive: true });

      const onResize = () => {
        if (!renderer || !container) return;
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };
      window.addEventListener('resize', onResize, { passive: true });

      const afterDraw = (cb: () => void) => {
        if (!renderer || disposed) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl.fenceSync) {
          isTimeoutId = true;
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            isTimeoutId = true;
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            isTimeoutId = true;
            frameId = window.setTimeout(cb, 80);
          }
        };
        isTimeoutId = true;
        frameId = window.setTimeout(poll, 5);
      };

      const startMs = performance.now();
      let prevMs = startMs;
      let curRotY = -0.58;
      let curBeaconY = -0.18;
      let curGroupScale = 0.72;
      let curOrbitSpinBoost = 2.6;

      const tick = () => {
        if (disposed || !renderer) return;
        const nowMs = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000));
        prevMs = nowMs;
        const elapsed = (nowMs - startMs) / 1000;
        const isOpening = openingRef.current;

        // Smooth camera arrival with subtle pointer parallax (pulled back gently on narrow/phone screens)
        const aspect = camera.aspect || 1.5;
        const baseZ = aspect < 0.8 ? 8.1 : 6.75;
        const targetZ = isOpening ? baseZ - 1.75 : baseZ;
        const targetX = pointerX * 0.42;
        const targetY = 0.2 - pointerY * 0.22;
        _targetCamPos.set(targetX, targetY, targetZ);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 3.6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 3.6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, isOpening ? 5.2 : 3.2, dt);
        camera.lookAt(_lookAtPos);

        // Hero group monumental settle + gentle hover breath
        const targetScale = isOpening ? 1.12 : 1.0;
        curGroupScale = THREE.MathUtils.damp(curGroupScale, targetScale, 3.8, dt);
        heroGroup.scale.setScalar(curGroupScale);

        const targetRotY = Math.sin(elapsed * 0.75) * 0.14 + pointerX * 0.18;
        curRotY = THREE.MathUtils.damp(curRotY, targetRotY, 3.4, dt);
        heroGroup.rotation.y = curRotY;
        heroGroup.rotation.x = THREE.MathUtils.damp(heroGroup.rotation.x, -pointerY * 0.1, 3.4, dt);
        heroGroup.position.y = 0.18 + Math.sin(elapsed * 1.4) * 0.045;

        // Rising beacon chevron inside arch
        const targetBeaconY = isOpening ? 0.56 : 0.26;
        curBeaconY = THREE.MathUtils.damp(curBeaconY, targetBeaconY, 3.2, dt);
        beaconGroup.position.y = curBeaconY + Math.sin(elapsed * 2.1) * 0.025;
        jewelMesh.rotation.y = elapsed * 1.35;
        jewelMesh.rotation.z = Math.sin(elapsed * 1.1) * 0.25;

        // Orbital rings spin fast on entry, settle into poised executive drift
        curOrbitSpinBoost = THREE.MathUtils.damp(curOrbitSpinBoost, 0.28, 2.2, dt);
        primaryOrbitGroup.rotation.z += dt * curOrbitSpinBoost;
        primaryOrbitGroup.rotation.x = 0.58 + Math.sin(elapsed * 0.65) * 0.08;
        secondaryOrbitGroup.rotation.z -= dt * curOrbitSpinBoost * 0.72;
        secondaryOrbitGroup.rotation.y = 0.34 + Math.cos(elapsed * 0.5) * 0.1;

        // Update drifting gold motes
        for (let i = 0; i < moteCount; i++) {
          const ang = moteAngles[i] + elapsed * moteSpeeds[i];
          const r = moteRadii[i];
          const y = moteHeights[i] + Math.sin(elapsed * 1.2 + i) * 0.12;
          _dummy.position.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
          _dummy.rotation.set(elapsed * 0.8 + i, elapsed * 1.1 + i * 0.5, 0);
          _dummy.scale.setScalar(moteScales[i]);
          _dummy.updateMatrix();
          motesMesh.setMatrixAt(i, _dummy.matrix);
        }
        motesMesh.instanceMatrix.needsUpdate = true;

        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          isTimeoutId = false;
          frameId = window.requestAnimationFrame(tick);
        }
      };

      tick();

      return () => {
        disposed = true;
        if (isTimeoutId) window.clearTimeout(frameId);
        else window.cancelAnimationFrame(frameId);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', onResize);
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
        textures.forEach((t) => t.dispose());
        pmremTarget?.dispose();
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
          }
        }
      };
    } catch {
      if (renderer) {
        renderer.dispose();
      }
      onFallbackRef.current?.();
      return undefined;
    }
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="h-full w-full pointer-events-none"
    />
  );
}
