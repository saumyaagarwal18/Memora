import React, { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MuseumData, RoomId } from '../types/museum';
import { buildMuseumWorld, BuiltMuseumWorld } from '../lib/museumArchitecture';

export interface MuseumViewportHandle {
  goToRoom: (roomId: RoomId) => void;
  focusExhibit: (exhibitId: string) => void;
  stepBackFromExhibit: () => void;
  setVirtualMove: (forward: number, strafe: number) => void;
}

interface Props {
  museum: MuseumData;
  onSelectExhibit?: (exhibitId: string) => void;
  onOpenGuestbook?: () => void;
  onRoomChange?: (roomId: RoomId) => void;
  onUserInteract?: () => void;
  embeddedPreview?: boolean;
  previewRoom?: RoomId;
  isVisitor?: boolean;
}

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _lookTarget = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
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

export const MuseumViewport = forwardRef<MuseumViewportHandle, Props>(
  ({ museum, onSelectExhibit, onOpenGuestbook, onRoomChange, onUserInteract, embeddedPreview = false, previewRoom, isVisitor = false }, ref) => {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const callbacksRef = useRef({ onSelectExhibit, onOpenGuestbook, onRoomChange, onUserInteract });
    callbacksRef.current = { onSelectExhibit, onOpenGuestbook, onRoomChange, onUserInteract };

    const stateRef = useRef<{
      camera?: THREE.PerspectiveCamera;
      world?: BuiltMuseumWorld;
      yaw: number;
      pitch: number;
      targetYaw: number;
      targetPitch: number;
      pos: THREE.Vector3;
      targetPos: THREE.Vector3;
      savedPos: THREE.Vector3 | null;
      savedYaw: number;
      savedPitch: number;
      gliding: boolean;
      focusedExhibitId: string | null;
      virtualForward: number;
      virtualStrafe: number;
      activeRoom: RoomId;
    }>({
      yaw: 0,
      pitch: 0.02,
      targetYaw: 0,
      targetPitch: 0.02,
      pos: new THREE.Vector3(0, 1.68, 5.2),
      targetPos: new THREE.Vector3(0, 1.68, 5.2),
      savedPos: null,
      savedYaw: 0,
      savedPitch: 0.02,
      gliding: false,
      focusedExhibitId: null,
      virtualForward: 0,
      virtualStrafe: 0,
      activeRoom: 'entrance',
    });

    const sceneCtxRef = useRef<{
      scene?: THREE.Scene;
      renderer?: THREE.WebGLRenderer;
      lightsGroup?: THREE.Group;
      maxAniso: number;
    }>({ maxAniso: 4 });

    const setGlideTo = (pos: THREE.Vector3, lookAt: THREE.Vector3) => {
      const st = stateRef.current;
      st.targetPos.copy(pos);
      const dx = lookAt.x - pos.x;
      const dy = lookAt.y - pos.y;
      const dz = lookAt.z - pos.z;
      st.targetYaw = Math.atan2(-dx, -dz);
      const horiz = Math.hypot(dx, dz);
      st.targetPitch = THREE.MathUtils.clamp(Math.atan2(dy, Math.max(0.01, horiz)), -0.55, 0.55);
      st.gliding = true;
    };

    useImperativeHandle(ref, () => ({
      goToRoom(roomId: RoomId) {
        const w = stateRef.current.world;
        if (!w) return;
        const zone = w.rooms.find((r) => r.id === roomId);
        if (!zone) return;
        stateRef.current.focusedExhibitId = null;
        stateRef.current.savedPos = null;
        setGlideTo(zone.spawnPos, zone.spawnLookAt);
      },
      focusExhibit(exhibitId: string) {
        const w = stateRef.current.world;
        if (!w) return;
        const ex = w.exhibits.find((item) => item.id === exhibitId);
        if (!ex) return;
        const st = stateRef.current;
        if (!st.focusedExhibitId) {
          st.savedPos = st.pos.clone();
          st.savedYaw = st.yaw;
          st.savedPitch = st.pitch;
        }
        st.focusedExhibitId = exhibitId;
        setGlideTo(ex.cameraStandPos, ex.viewTarget);
      },
      stepBackFromExhibit() {
        const st = stateRef.current;
        st.focusedExhibitId = null;
        if (st.savedPos) {
          st.targetPos.copy(st.savedPos);
          st.targetYaw = st.savedYaw;
          st.targetPitch = st.savedPitch;
          st.gliding = true;
          st.savedPos = null;
        }
      },
      setVirtualMove(forward: number, strafe: number) {
        stateRef.current.virtualForward = forward;
        stateRef.current.virtualStrafe = strafe;
      },
    }));

    // Mount WebGLRenderer once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.9;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(container.clientWidth || 800, container.clientHeight || 600);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(
        56,
        (container.clientWidth || 800) / Math.max(1, container.clientHeight || 600),
        0.1,
        120
      );
      camera.position.set(0, 1.68, 5.2);
      stateRef.current.camera = camera;

      const lightsGroup = new THREE.Group();
      scene.add(lightsGroup);

      sceneCtxRef.current = {
        scene,
        renderer,
        lightsGroup,
        maxAniso: renderer.capabilities.getMaxAnisotropy(),
      };

      // Input state
      const keys = new Set<string>();
      const raycaster = new THREE.Raycaster();
      raycaster.layers.set(1);
      const pointer = new THREE.Vector2();
      let dragging = false;
      let dragMoved = false;
      let startX = 0;
      let startY = 0;
      let lastX = 0;
      let lastY = 0;
      let hoveredExhibitId: string | null = null;
      let lastHoverCheck = 0;

      const onKeyDown = (e: KeyboardEvent) => {
        if (embeddedPreview) return;
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        keys.add(e.code);
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          stateRef.current.gliding = false;
          callbacksRef.current.onUserInteract?.();
        }
      };
      const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

      const updatePointer = (clientX: number, clientY: number) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (e: PointerEvent) => {
        dragging = true;
        dragMoved = false;
        startX = lastX = e.clientX;
        startY = lastY = e.clientY;
        renderer.domElement.style.cursor = 'grabbing';
      };

      const onPointerMove = (e: PointerEvent) => {
        if (dragging) {
          const dx = e.clientX - lastX;
          const dy = e.clientY - lastY;
          if (Math.hypot(e.clientX - startX, e.clientY - startY) > 6) {
            dragMoved = true;
            stateRef.current.gliding = false;
            callbacksRef.current.onUserInteract?.();
          }
          stateRef.current.targetYaw -= dx * 0.0042;
          stateRef.current.targetPitch = THREE.MathUtils.clamp(
            stateRef.current.targetPitch - dy * 0.0032,
            -0.55,
            0.55
          );
          lastX = e.clientX;
          lastY = e.clientY;
          return;
        }

        // Throttled hover raycast on layer 1
        const now = performance.now();
        if (now - lastHoverCheck < 55) return;
        lastHoverCheck = now;
        const w = stateRef.current.world;
        if (!w) return;
        updatePointer(e.clientX, e.clientY);
        raycaster.setFromCamera(pointer, camera);

        const targets: THREE.Object3D[] = [
          ...w.exhibits.map((ex) => ex.hitMesh),
          ...w.navDiscs.map((d) => d.mesh),
        ];
        if (w.guestbookPedestalHit) targets.push(w.guestbookPedestalHit);

        const hits = raycaster.intersectObjects(targets, false);
        const prevHovered = hoveredExhibitId;
        hoveredExhibitId = null;

        if (hits.length > 0) {
          renderer.domElement.style.cursor = 'pointer';
          const kind = hits[0].object.userData.kind;
          if (kind === 'exhibit' || kind === 'empty-slot') {
            hoveredExhibitId = hits[0].object.userData.exhibitId;
          }
        } else {
          renderer.domElement.style.cursor = 'grab';
        }

        if (prevHovered !== hoveredExhibitId) {
          w.exhibits.forEach((ex) => {
            if (ex.id === hoveredExhibitId) {
              ex.hoverFrameMat.emissive.set('#FFE8EE');
              ex.hoverFrameMat.emissiveIntensity = 0.28;
            } else {
              ex.hoverFrameMat.emissive.set('#000000');
              ex.hoverFrameMat.emissiveIntensity = 0;
            }
          });
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        renderer.domElement.style.cursor = 'grab';
        const wasClick = dragging && !dragMoved;
        dragging = false;
        if (!wasClick) return;
        const w = stateRef.current.world;
        if (!w) return;
        updatePointer(e.clientX, e.clientY);
        raycaster.setFromCamera(pointer, camera);

        const targets: THREE.Object3D[] = [
          ...w.exhibits.map((ex) => ex.hitMesh),
          ...w.navDiscs.map((d) => d.mesh),
        ];
        if (w.guestbookPedestalHit) targets.push(w.guestbookPedestalHit);

        const hits = raycaster.intersectObjects(targets, false);
        if (hits.length === 0) return;
        const hitObj = hits[0].object;
        const kind = hitObj.userData.kind;

        callbacksRef.current.onUserInteract?.();
        if (kind === 'exhibit' || kind === 'empty-slot') {
          const id = hitObj.userData.exhibitId as string;
          callbacksRef.current.onSelectExhibit?.(id);
        } else if (kind === 'nav-disc') {
          const disc = w.navDiscs[hitObj.userData.index as number];
          if (disc) {
            setGlideTo(disc.targetPos, disc.lookAt);
          }
        } else if (kind === 'guestbook') {
          callbacksRef.current.onOpenGuestbook?.();
        }
      };

      const onWheel = (e: WheelEvent) => {
        if (embeddedPreview) return;
        stateRef.current.gliding = false;
        callbacksRef.current.onUserInteract?.();
        _forward.set(-Math.sin(stateRef.current.yaw), 0, -Math.cos(stateRef.current.yaw));
        stateRef.current.targetPos.addScaledVector(_forward, -e.deltaY * 0.008);
      };

      const onResize = () => {
        if (!container) return;
        const w = container.clientWidth || 800;
        const h = Math.max(1, container.clientHeight || 600);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };

      const resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(container);

      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
      renderer.domElement.style.cursor = 'grab';

      // Animation loop with proper software-WebGL pacing via afterDraw
      let frameId = 0;
      let disposed = false;
      const clock = new THREE.Clock();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        if (!sync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const poll = () => {
          if (disposed) {
            gl.deleteSync(sync);
            return;
          }
          const st = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (st === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const tick = () => {
        if (disposed) return;
        const dt = Math.min(0.05, clock.getDelta());
        const elapsed = clock.elapsedTime;
        const st = stateRef.current;

        // Keyboard + virtual movement
        const fwdInput =
          (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) -
          (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) +
          st.virtualForward;
        const strInput =
          (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
          (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) +
          st.virtualStrafe;

        if (!st.gliding && (Math.abs(fwdInput) > 0.01 || Math.abs(strInput) > 0.01)) {
          const speed = 4.2 * dt;
          _forward.set(-Math.sin(st.yaw), 0, -Math.cos(st.yaw)).normalize();
          _right.crossVectors(_forward, _up).normalize();
          st.targetPos.addScaledVector(_forward, fwdInput * speed);
          st.targetPos.addScaledVector(_right, strInput * speed);
        }

        // Clamp visitor smoothly inside active museum corridor/room bounds
        const w = st.world;
        if (w) {
          const minZ = w.totalDepthZ + 1.25;
          st.targetPos.z = THREE.MathUtils.clamp(st.targetPos.z, minZ, 5.8);
          // Determine current room by Z coordinate
          let currentRoom: RoomId = 'entrance';
          let halfW = 3.8;
          for (const rz of w.rooms) {
            if (st.targetPos.z >= rz.zMin - 0.6 && st.targetPos.z <= rz.zMax + 0.6) {
              currentRoom = rz.id;
              halfW = rz.halfW;
              break;
            }
          }
          st.targetPos.x = THREE.MathUtils.clamp(st.targetPos.x, -halfW, halfW);
          if (!st.focusedExhibitId) {
            st.targetPos.y = THREE.MathUtils.clamp(st.targetPos.y, 1.48, 2.2);
          }

          if (currentRoom !== st.activeRoom) {
            st.activeRoom = currentRoom;
            callbacksRef.current.onRoomChange?.(currentRoom);
          }

          // Subtle ambient dust motion
          w.dustParticles.position.y = Math.sin(elapsed * 0.35) * 0.18;
          // Gentle nav disc pulse
          w.navDiscs.forEach((d, idx) => {
            const s = 1 + Math.sin(elapsed * 2.2 + idx) * 0.04;
            d.mesh.scale.set(s, s, 1);
          });
        }

        // Exponential damping for velvety camera glide & look
        const dampLambda = st.gliding ? 5.2 : 9.5;
        st.pos.x = THREE.MathUtils.damp(st.pos.x, st.targetPos.x, dampLambda, dt);
        st.pos.y = THREE.MathUtils.damp(st.pos.y, st.targetPos.y, dampLambda, dt);
        st.pos.z = THREE.MathUtils.damp(st.pos.z, st.targetPos.z, dampLambda, dt);

        // Shortest-angle interpolation for yaw
        let dYaw = st.targetYaw - st.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        st.yaw += dYaw * (1 - Math.exp(-dampLambda * dt));
        st.pitch = THREE.MathUtils.damp(st.pitch, st.targetPitch, dampLambda, dt);

        camera.position.copy(st.pos);
        _desiredPos.set(
          -Math.sin(st.yaw) * Math.cos(st.pitch),
          Math.sin(st.pitch),
          -Math.cos(st.yaw) * Math.cos(st.pitch)
        );
        _lookTarget.copy(st.pos).add(_desiredPos);
        camera.lookAt(_lookTarget);

        if (st.gliding && st.pos.distanceTo(st.targetPos) < 0.04 && Math.abs(dYaw) < 0.02) {
          st.gliding = false;
        }

        renderer.render(scene, camera);

        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      tick();

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('wheel', onWheel);
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, [embeddedPreview]);

    // Rebuild 3D museum architecture & lighting whenever museum data/theme changes
    useEffect(() => {
      const { scene, lightsGroup, maxAniso } = sceneCtxRef.current;
      if (!scene || !lightsGroup) return;

      // Clean up previous world
      if (stateRef.current.world) {
        scene.remove(stateRef.current.world.root);
        stateRef.current.world.root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          if (mesh.material) {
            if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
            else mesh.material.dispose();
          }
        });
      }

      while (lightsGroup.children.length > 0) {
        lightsGroup.remove(lightsGroup.children[0]);
      }

      const { theme } = museum;
      scene.background = new THREE.Color(theme.skyColor);
      scene.fog = new THREE.Fog(theme.fogColor, 14, 58);

      const intensity = theme.lightIntensity || 0.82;
      const isDark = theme.lightingMood === 'starlight' || theme.presetId === 'celestial';
      const isWarm = theme.lightingMood === 'warm' || theme.lightingMood === 'golden';

      // Warm architectural gallery lighting rig inspired by candlelit European salons
      const hemi = new THREE.HemisphereLight(
        isDark ? '#8EA0D8' : isWarm ? '#F7DEC0' : '#EAE0D2',
        isDark ? '#242442' : isWarm ? '#5A3F2B' : '#4C433B',
        (isDark ? 0.52 : isWarm ? 0.68 : 0.62) * intensity
      );
      lightsGroup.add(hemi);

      const keyLight = new THREE.DirectionalLight(
        isWarm ? '#FFCE8F' : isDark ? '#CBD8FF' : '#F4E4CE',
        (isDark ? 0.56 : isWarm ? 0.72 : 0.64) * intensity
      );
      keyLight.position.set(8, 16, 12);
      lightsGroup.add(keyLight);

      // Focused warm amber pools down the museum spine
      const lightCoords = [
        [0, theme.ceilingHeight - 0.5, 1.5, isDark ? '#C0CEFF' : '#FFD499', 18],
        [0, theme.ceilingHeight - 0.5, -12, isDark ? '#C0CEFF' : '#FFD396', 22],
        [0, theme.ceilingHeight - 0.5, -23, isDark ? '#FFD8A0' : '#FFDBA8', 22],
        [0, theme.ceilingHeight - 0.5, -35, isDark ? '#DFCEFF' : '#FFE0B5', 26],
        [0, theme.ceilingHeight - 0.5, -48, isDark ? '#CFD9FF' : '#FFD79C', 24],
        [0, theme.ceilingHeight - 0.6, -58.5, '#FFCC85', 20],
      ] as const;

      lightCoords.forEach(([x, y, z, col, dist]) => {
        const pt = new THREE.PointLight(col, (isDark ? 3.2 : isWarm ? 2.85 : 2.35) * intensity, dist, 1.6);
        pt.position.set(x, y, z);
        lightsGroup.add(pt);
      });

      const world = buildMuseumWorld(museum, maxAniso, !isVisitor);
      scene.add(world.root);
      stateRef.current.world = world;

      if (previewRoom) {
        const zone = world.rooms.find((r) => r.id === previewRoom);
        if (zone) {
          stateRef.current.pos.copy(zone.spawnPos);
          stateRef.current.targetPos.copy(zone.spawnPos);
          setGlideTo(zone.spawnPos, zone.spawnLookAt);
        }
      }
}, [museum, previewRoom, isVisitor]);

    return <div ref={mountRef} className="w-full h-full relative" />;
  }
);

MuseumViewport.displayName = 'MuseumViewport';