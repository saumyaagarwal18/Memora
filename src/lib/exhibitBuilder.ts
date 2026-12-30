import * as THREE from 'three';
import { MemoryExhibit, ThemeConfig } from '../types/museum';
import { createPlaqueTexture } from './threeTextures';
import { loadMediaUrl } from './storage';

export interface BuiltExhibit {
  id: string;
  exhibit: MemoryExhibit;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  hoverFrameMat: THREE.MeshStandardMaterial;
  worldNormal: THREE.Vector3;
  viewTarget: THREE.Vector3;
  cameraStandPos: THREE.Vector3;
}

export function buildExhibitDisplay(
  exhibit: MemoryExhibit,
  theme: ThemeConfig,
  maxAniso: number,
  showPlaque = true,
  isScrapbook = false
): BuiltExhibit {
  const group = new THREE.Group();
  const primaryMedia = exhibit.media[0];
  const aspect = primaryMedia?.aspectRatio || 4 / 3;
  const style = exhibit.frameStyle || theme.defaultFrameStyle;
  const scale = exhibit.scale || 1.0;

  // Base image plane size preserving original aspect ratio
  const maxDim = (isScrapbook ? 1.02 : 1.15) * scale;
  let imgW = aspect >= 1 ? maxDim : maxDim * aspect;
  let imgH = aspect >= 1 ? maxDim / aspect : maxDim;
  if (imgH > 1.55 * scale) {
    const k = (1.55 * scale) / imgH;
    imgW *= k;
    imgH *= k;
  }

  const isPolaroid = style === 'polaroid';
  const isOval = style === 'oval';
  const isScalloped = style === 'scalloped';
  const isFloating = style === 'floating';

  const padSide = isPolaroid ? 0.08 * scale : isFloating ? 0.02 : 0.085 * scale;
  const padTop = isPolaroid ? 0.08 * scale : isFloating ? 0.02 : 0.085 * scale;
  const padBottom = isPolaroid ? 0.24 * scale : isFloating ? 0.02 : 0.085 * scale;

  const frameThick = isFloating ? 0.03 : (theme.defaultFrameThickness || 0.08) * (style === 'vintage' || isScalloped ? 1.35 : 0.85);
  const outerW = imgW + padSide * 2;
  const outerH = imgH + padTop + padBottom;
  const frameDepth = isFloating ? 0.045 : 0.055;

  const frameColorHex =
    exhibit.frameColor ||
    (isPolaroid
      ? '#FFFDF8'
      : style === 'vintage'
      ? theme.presetId === 'romantic-pastel'
        ? '#E7B6C4'
        : '#C59A52'
      : isScalloped
      ? theme.accentColor
      : style === 'minimalist'
      ? theme.presetId === 'celestial'
        ? '#D9BD73'
        : '#2C2A29'
      : theme.defaultFrameColor);

  // 1. Soft drop shadow plane mounted right against the wall
  const shadowGeo = isOval
    ? new THREE.CircleGeometry(Math.max(outerW, outerH) * 0.56, 36)
    : new THREE.PlaneGeometry(outerW + 0.14, outerH + 0.14);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x1a1114,
    transparent: true,
    opacity: isFloating ? 0.24 : 0.16,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.set(0.025, -0.03, 0.004);
  if (isOval) {
    shadowMesh.scale.set(outerW / Math.max(outerW, outerH), outerH / Math.max(outerW, outerH), 1);
  }
  group.add(shadowMesh);

  // 2. Outer physical frame body
  const frameMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(frameColorHex),
    roughness: style === 'vintage' ? 0.36 : isPolaroid ? 0.88 : 0.52,
    metalness: style === 'vintage' && theme.presetId !== 'romantic-pastel' ? 0.72 : 0.08,
  });

  if (isOval) {
    const outerShape = new THREE.Shape();
    outerShape.absellipse(0, 0, outerW * 0.56, outerH * 0.56, 0, Math.PI * 2, false, 0);
    const frameGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: frameDepth,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.022,
      bevelSegments: 3,
      curveSegments: 36,
    });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    frameMesh.position.z = 0.01;
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    group.add(frameMesh);
  } else if (isScalloped) {
    // Ornate scalloped vintage frame inspired by the video's "Like the Tide" centerpiece!
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(outerW + frameThick * 2.2, outerH + frameThick * 2.2, frameDepth),
      frameMat
    );
    backing.position.set(0, (padTop - padBottom) * 0.5, frameDepth * 0.5 + 0.01);
    backing.castShadow = true;
    backing.receiveShadow = true;
    group.add(backing);

    // Decorative scalloped border beadwork along top & bottom edges
    const beadGeo = new THREE.CylinderGeometry(0.055 * scale, 0.055 * scale, frameDepth + 0.012, 12);
    beadGeo.rotateX(Math.PI / 2);
    const countX = Math.max(6, Math.round(outerW / 0.12));
    for (let i = 0; i <= countX; i++) {
      const bx = -outerW * 0.52 + (i / countX) * outerW * 1.04;
      const bTop = new THREE.Mesh(beadGeo, frameMat);
      bTop.position.set(bx, outerH * 0.5 + frameThick * 0.85, frameDepth * 0.5 + 0.015);
      group.add(bTop);
      const bBot = new THREE.Mesh(beadGeo, frameMat);
      bBot.position.set(bx, -outerH * 0.5 - frameThick * 0.85, frameDepth * 0.5 + 0.015);
      group.add(bBot);
    }
    const countY = Math.max(5, Math.round(outerH / 0.12));
    for (let j = 0; j <= countY; j++) {
      const by = -outerH * 0.52 + (j / countY) * outerH * 1.04;
      const bL = new THREE.Mesh(beadGeo, frameMat);
      bL.position.set(-outerW * 0.5 - frameThick * 0.85, by, frameDepth * 0.5 + 0.015);
      group.add(bL);
      const bR = new THREE.Mesh(beadGeo, frameMat);
      bR.position.set(outerW * 0.5 + frameThick * 0.85, by, frameDepth * 0.5 + 0.015);
      group.add(bR);
    }
  } else {
    const outerMesh = new THREE.Mesh(
      new THREE.BoxGeometry(outerW + (isFloating ? 0.01 : frameThick), outerH + (isFloating ? 0.01 : frameThick), frameDepth),
      frameMat
    );
    outerMesh.position.set(0, 0, frameDepth * 0.5 + (isFloating ? 0.032 : 0.01));
    outerMesh.castShadow = true;
    outerMesh.receiveShadow = true;
    group.add(outerMesh);
  }

  // 3. Inner linen mat board
  const matZ = frameDepth + (isFloating ? 0.034 : 0.016);
  const imgOffsetY = isPolaroid ? (padBottom - padTop) * 0.5 : 0;

  if (!isOval && !isFloating) {
    const matMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(outerW - 0.01, outerH - 0.01),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(isPolaroid ? '#FFFDF8' : theme.defaultMatColor),
        roughness: 0.92,
        metalness: 0.0,
      })
    );
    matMesh.position.set(0, 0, matZ);
    group.add(matMesh);
  }

  // 4. Photograph artwork surface (async loaded safely from artwork cache or IndexedDB blob)
  const photoMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#E8E1DC'),
    roughness: 0.42,
    metalness: 0.02,
  });

  const photoGeo = isOval
    ? new THREE.CircleGeometry(Math.max(imgW, imgH) * 0.49, 36)
    : new THREE.PlaneGeometry(imgW, imgH);
  const photoMesh = new THREE.Mesh(photoGeo, photoMat);
  photoMesh.position.set(0, imgOffsetY, matZ + (isOval ? 0.02 : 0.008));
  if (isOval) {
    photoMesh.scale.set(imgW / Math.max(imgW, imgH), imgH / Math.max(imgW, imgH), 1);
  }
  group.add(photoMesh);

  if (primaryMedia && primaryMedia.type === 'image') {
    const imgSrc = primaryMedia.src;
    loadMediaUrl(imgSrc, aspect).then((resolved) => {
      if (!resolved) return;
      const loader = new THREE.TextureLoader();
      loader.load(resolved, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = Math.min(8, maxAniso);
        photoMat.map = tex;
        photoMat.color.set('#FFFFFF');
        photoMat.needsUpdate = true;
      });
    });
  } else if (primaryMedia && primaryMedia.type === 'video') {
    const drawVideoCard = (frame?: HTMLVideoElement) => {
      const vc = document.createElement('canvas');
      vc.width = 512;
      vc.height = 384;
      const vctx = vc.getContext('2d')!;
      if (frame && frame.videoWidth > 0 && frame.videoHeight > 0) {
        const ir = frame.videoWidth / frame.videoHeight;
        const cr = 512 / 384;
        let sx = 0;
        let sy = 0;
        let sw = frame.videoWidth;
        let sh = frame.videoHeight;
        if (ir > cr) {
          sw = frame.videoHeight * cr;
          sx = (frame.videoWidth - sw) / 2;
        } else {
          sh = frame.videoWidth / cr;
          sy = (frame.videoHeight - sh) / 2;
        }
        vctx.drawImage(frame, sx, sy, sw, sh, 0, 0, 512, 384);
        vctx.fillStyle = 'rgba(20, 14, 18, 0.32)';
        vctx.fillRect(0, 0, 512, 384);
      } else {
        vctx.fillStyle = '#261A20';
        vctx.fillRect(0, 0, 512, 384);
      }
      vctx.fillStyle = 'rgba(255,255,255,0.92)';
      vctx.beginPath();
      vctx.arc(256, 192, 42, 0, Math.PI * 2);
      vctx.fill();
      vctx.fillStyle = '#261A20';
      vctx.beginPath();
      vctx.moveTo(244, 170);
      vctx.lineTo(278, 192);
      vctx.lineTo(244, 214);
      vctx.closePath();
      vctx.fill();
      vctx.fillStyle = 'rgba(255,255,255,0.88)';
      vctx.font = '600 18px "DM Sans", sans-serif';
      vctx.textAlign = 'center';
      vctx.fillText('Click to play video', 256, 268);
      const vtex = new THREE.CanvasTexture(vc);
      vtex.colorSpace = THREE.SRGBColorSpace;
      photoMat.map = vtex;
      photoMat.color.set('#FFFFFF');
      photoMat.needsUpdate = true;
    };

    drawVideoCard();
    loadMediaUrl(primaryMedia.src).then((resolved) => {
      if (!resolved) return;
      const vid = document.createElement('video');
      vid.muted = true;
      vid.playsInline = true;
      vid.crossOrigin = 'anonymous';
      vid.preload = 'metadata';
      vid.src = resolved;
      vid.onloadeddata = () => {
        try {
          vid.currentTime = Math.min(0.25, (vid.duration || 1) * 0.1);
        } catch {
          drawVideoCard(vid);
        }
      };
      vid.onseeked = () => drawVideoCard(vid);
    });
  }

  // 5. Subtle museum glass sheen layer
  const glassMesh = new THREE.Mesh(
    photoGeo.clone(),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.08,
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      depthWrite: false,
    })
  );
  glassMesh.position.copy(photoMesh.position);
  glassMesh.position.z += 0.004;
  if (isOval) glassMesh.scale.copy(photoMesh.scale);
  group.add(glassMesh);

  // Polaroid handwritten caption strip
  if (isPolaroid) {
    const capC = document.createElement('canvas');
    capC.width = 512;
    capC.height = 96;
    const cc = capC.getContext('2d')!;
    cc.clearRect(0, 0, 512, 96);
    cc.fillStyle = '#4A363B';
    cc.textAlign = 'center';
    cc.font = '600 30px "Caveat", cursive';
    cc.fillText(exhibit.title.slice(0, 28), 256, 56);
    const capTex = new THREE.CanvasTexture(capC);
    capTex.colorSpace = THREE.SRGBColorSpace;
    const capPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(imgW * 0.96, padBottom * 0.75),
      new THREE.MeshBasicMaterial({ map: capTex, transparent: true })
    );
    capPlane.position.set(0, -outerH * 0.5 + padBottom * 0.5, matZ + 0.01);
    group.add(capPlane);
  }

  // Washi tape or gold pushpin accents (Scrapbook & Polaroid walls!)
  if (exhibit.tapeStyle && exhibit.tapeStyle !== 'none') {
    if (exhibit.tapeStyle === 'pin-gold') {
      const pin = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 12, 12),
        new THREE.MeshStandardMaterial({ color: '#D4A853', metalness: 0.85, roughness: 0.25 })
      );
      pin.position.set(0, outerH * 0.48, matZ + 0.03);
      group.add(pin);
    } else {
      const tapeCol =
        exhibit.tapeStyle === 'washi-pink'
          ? '#E9B7C7'
          : exhibit.tapeStyle === 'washi-blue'
          ? '#B5CCE2'
          : '#EFE2C9';
      const tape = new THREE.Mesh(
        new THREE.PlaneGeometry(0.32 * scale, 0.085 * scale),
        new THREE.MeshStandardMaterial({
          color: tapeCol,
          transparent: true,
          opacity: 0.82,
          roughness: 0.88,
        })
      );
      tape.position.set(0, outerH * 0.51, matZ + 0.02);
      tape.rotation.z = (exhibit.rotationDeg || 0) > 0 ? -0.14 : 0.14;
      group.add(tape);
    }
  }

  // 6. Mounted physical museum plaque underneath the exhibit
  if (showPlaque && !isScrapbook) {
    const plaqueTex = createPlaqueTexture(exhibit, theme.plaqueStyle, theme);
    const pw = Math.min(1.22, Math.max(0.84, outerW * 0.92));
    const ph = pw * (220 / 640);
    const plaqueMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(pw, ph),
      new THREE.MeshStandardMaterial({
        map: plaqueTex,
        roughness: theme.plaqueStyle === 'brass' ? 0.35 : 0.85,
        metalness: theme.plaqueStyle === 'brass' ? 0.65 : 0.02,
      })
    );
    plaqueMesh.position.set(0, -outerH * 0.5 - ph * 0.5 - 0.12, 0.022);
    group.add(plaqueMesh);
  }

  // Subtle scrapbook tilt
  if (exhibit.rotationDeg) {
    group.rotation.z = THREE.MathUtils.degToRad(exhibit.rotationDeg);
  }

  // Invisible clean raycast proxy covering the exhibit & plaque
  const hitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(outerW + 0.14, outerH + (showPlaque && !isScrapbook ? 0.52 : 0.12), 0.16),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.set(0, showPlaque && !isScrapbook ? -0.16 : 0, 0.08);
  hitMesh.userData = { exhibitId: exhibit.id, kind: 'exhibit' };
  hitMesh.layers.set(1);
  group.add(hitMesh);

  return {
    id: exhibit.id,
    exhibit,
    group,
    hitMesh,
    hoverFrameMat: frameMat,
    worldNormal: new THREE.Vector3(0, 0, 1),
    viewTarget: new THREE.Vector3(),
    cameraStandPos: new THREE.Vector3(),
  };
}
export function buildEmptyFrameSlot(
  room: string,
  slotIndex: number,
  theme: ThemeConfig,
  isScrapbook = false
): BuiltExhibit {
  const placeholderExhibit: MemoryExhibit = {
    id: `empty-slot-${room}-${slotIndex}`,
    title: isScrapbook ? 'Add to Scrapbook' : 'Add Photo or Video',
    date: '',
    location: '',
    caption: 'Click to upload',
    story: '',
    quote: '',
    media: [],
    room: room as MemoryExhibit['room'],
    wall: isScrapbook ? 'center' : slotIndex % 2 === 0 ? 'left' : 'right',
    slotIndex,
    frameStyle: isScrapbook ? 'polaroid' : theme.defaultFrameStyle,
    scale: isScrapbook ? 0.92 : 0.98,
    rotationDeg: isScrapbook ? ((slotIndex % 3) - 1) * 3 : 0,
    tapeStyle: isScrapbook ? 'washi-cream' : 'none',
  };

  const built = buildExhibitDisplay(
    placeholderExhibit,
    theme,
    4,
    !isScrapbook,
    isScrapbook
  );

  // Subtle dashed-feel placeholder canvas so users clearly see it's an empty slot
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F5F0E8';
  ctx.fillRect(0, 0, 512, 384);
  ctx.strokeStyle = '#C8BEB0';
  ctx.lineWidth = 6;
  ctx.setLineDash([16, 12]);
  ctx.strokeRect(24, 24, 464, 336);
  ctx.fillStyle = '#8C8175';
  ctx.font = '600 44px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('+', 256, 178);
  ctx.font = '500 22px "DM Sans", sans-serif';
  ctx.fillText(isScrapbook ? 'Add Scrapbook Photo' : 'Empty Frame', 256, 224);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  built.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.PlaneGeometry) {
      const mat = obj.material as THREE.MeshStandardMaterial;
      if (mat && mat.color && mat.color.getHexString() === 'e8e1dc') {
        mat.map = tex;
        mat.color.set('#FFFFFF');
        mat.needsUpdate = true;
      }
    }
  });

  built.hitMesh.userData = {
    exhibitId: placeholderExhibit.id,
    kind: 'empty-slot',
    room,
    slotIndex,
  };

  return built;
}