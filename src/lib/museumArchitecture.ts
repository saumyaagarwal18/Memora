import * as THREE from 'three';
import { MuseumData, RoomId, ThemeConfig } from '../types/museum';
import {
  createFloorTexture,
  createWallTexture,
  createCeilingTexture,
  createContactShadowTexture,
  createFloorStepDiscTexture,
  createArchSignTexture,
  createFeaturedStoryPanelTexture,
  createScrapbookHeadingTexture,
} from './threeTextures';
import { buildExhibitDisplay, BuiltExhibit } from './exhibitBuilder';

export interface FloorNavTarget {
  mesh: THREE.Mesh;
  targetPos: THREE.Vector3;
  lookAt: THREE.Vector3;
  room: RoomId;
  label: string;
}

export interface RoomZone {
  id: RoomId;
  zMin: number;
  zMax: number;
  halfW: number;
  spawnPos: THREE.Vector3;
  spawnLookAt: THREE.Vector3;
}

export interface BuiltMuseumWorld {
  root: THREE.Group;
  exhibits: BuiltExhibit[];
  navDiscs: FloorNavTarget[];
  guestbookPedestalHit: THREE.Mesh | null;
  rooms: RoomZone[];
  dustParticles: THREE.Points;
  pendantBulbs: THREE.Mesh[];
  totalDepthZ: number;
}

// Helper to build a wall with an arched or rectangular central doorway cutout
function createArchPartitionWall(
  width: number,
  height: number,
  doorW: number,
  doorH: number,
  depth: number,
  archStyle: ThemeConfig['archStyle'],
  wallMat: THREE.Material,
  trimMat: THREE.Material
): THREE.Group {
  const grp = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0);
  shape.lineTo(width / 2, 0);
  shape.lineTo(width / 2, height);
  shape.lineTo(-width / 2, height);
  shape.closePath();

  const hole = new THREE.Path();
  const r = doorW / 2;
  if (archStyle === 'rectangular') {
    hole.moveTo(-r, 0);
    hole.lineTo(-r, doorH);
    hole.lineTo(r, doorH);
    hole.lineTo(r, 0);
    hole.closePath();
  } else {
    const springY = doorH - r;
    hole.moveTo(-r, 0);
    hole.lineTo(-r, springY);
    hole.absarc(0, springY, r, Math.PI, 0, true);
    hole.lineTo(r, 0);
    hole.closePath();
  }
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 32 });
  // Normalize UVs softly
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + width / 2) / width, pos.getY(i) / height);
  }
  const mesh = new THREE.Mesh(geo, wallMat);
  mesh.position.z = -depth / 2;
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  grp.add(mesh);

  // Decorative arch surround trim (crisp straight jambs + exact semicircular torus ring — no curve notches!)
  if (archStyle !== 'rectangular') {
    const springY = doorH - r;
    const trimR = r + 0.08;
    const tubeR = 0.088;
    const jambGeo = new THREE.BoxGeometry(tubeR * 2, springY, tubeR * 2);
    const torusGeo = new THREE.TorusGeometry(trimR, tubeR, 12, 36, Math.PI);
    const capGeo = new THREE.BoxGeometry(tubeR * 2.5, 0.09, tubeR * 2.4);

    [depth / 2 + 0.02, -depth / 2 - 0.02].forEach((tz) => {
      const lJamb = new THREE.Mesh(jambGeo, trimMat);
      lJamb.position.set(-trimR, springY / 2, tz);
      const rJamb = new THREE.Mesh(jambGeo, trimMat);
      rJamb.position.set(trimR, springY / 2, tz);
      const lCap = new THREE.Mesh(capGeo, trimMat);
      lCap.position.set(-trimR, springY, tz);
      const rCap = new THREE.Mesh(capGeo, trimMat);
      rCap.position.set(trimR, springY, tz);
      const ring = new THREE.Mesh(torusGeo, trimMat);
      ring.position.set(0, springY, tz);
      grp.add(lJamb, rJamb, lCap, rCap, ring);
    });
  } else {
    // Clean rectangular portal jambs & lintel
    const jambGeo = new THREE.BoxGeometry(0.14, doorH, depth + 0.08);
    const lJamb = new THREE.Mesh(jambGeo, trimMat);
    lJamb.position.set(-r - 0.05, doorH / 2, 0);
    const rJamb = new THREE.Mesh(jambGeo, trimMat);
    rJamb.position.set(r + 0.05, doorH / 2, 0);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.3, 0.16, depth + 0.08), trimMat);
    lintel.position.set(0, doorH + 0.08, 0);
    grp.add(lJamb, rJamb, lintel);
  }

  return grp;
}

// Composite 3-12 part sculpted indoor botanical plant in pedestal urn (grounded bottom-center at y=0)
function createPottedTree(theme: ThemeConfig, contactTex: THREE.CanvasTexture): THREE.Group {
  const grp = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({
    color: theme.presetId === 'celestial' ? '#3B4263' : '#EFE7DF',
    roughness: 0.62,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({ color: theme.trimColor, roughness: 0.48 });
  const soilMat = new THREE.MeshStandardMaterial({ color: '#4A3A2E', roughness: 0.95 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6E5242', roughness: 0.9 });

  // Soft contact shadow grounded flush at y = 0.015
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.65 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  grp.add(shadow);

  // Pedestal urn via LatheGeometry
  const urnPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.28, 0.0),
    new THREE.Vector2(0.26, 0.08),
    new THREE.Vector2(0.18, 0.2),
    new THREE.Vector2(0.32, 0.56),
    new THREE.Vector2(0.34, 0.68),
    new THREE.Vector2(0.29, 0.68),
  ];
  const urn = new THREE.Mesh(new THREE.LatheGeometry(urnPts, 20), potMat);
  urn.castShadow = true;
  urn.receiveShadow = true;
  grp.add(urn);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.032, 8, 20), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.68;
  grp.add(rim);

  const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 16), soilMat);
  soil.position.y = 0.66;
  grp.add(soil);

  // Curved primary trunk & limbs
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.66, 0),
    new THREE.Vector3(0.06, 1.15, 0.03),
    new THREE.Vector3(-0.04, 1.65, -0.02),
    new THREE.Vector3(0.02, 2.02, 0.04),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 14, 0.048, 8, false), trunkMat);
  trunk.castShadow = true;
  grp.add(trunk);

  // Instanced botanical foliage leaves with organic tint variation
  const leafCount = 68;
  const leafGeo = new THREE.SphereGeometry(0.11, 7, 6);
  leafGeo.scale(1.4, 0.55, 0.9);
  const leafMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.72, metalness: 0.02 });
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
  const dummy = new THREE.Object3D();
  const baseGreen = new THREE.Color(theme.presetId === 'romantic-pastel' ? '#7E9E7B' : '#587E5B');
  const tint = new THREE.Color();

  for (let i = 0; i < leafCount; i++) {
    const phi = i * 2.39996;
    const elev = (i / leafCount);
    const rad = 0.12 + (1 - Math.abs(elev - 0.5) * 1.4) * 0.44 * (0.65 + (i % 5) * 0.08);
    dummy.position.set(
      Math.cos(phi) * rad,
      1.68 + elev * 0.68,
      Math.sin(phi) * rad
    );
    dummy.rotation.set((i % 7) * 0.3, phi, ((i % 5) - 2) * 0.25);
    const s = 0.85 + ((i * 13) % 10) * 0.035;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);

    tint.copy(baseGreen).offsetHSL(((i % 5) - 2) * 0.015, ((i % 3) - 1) * 0.04, ((i % 7) - 3) * 0.022);
    leaves.setColorAt(i, tint);
  }
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  leaves.computeBoundingSphere();
  grp.add(leaves);

  return grp;
}

// Composite gallery bench with velvet cushion and brass-capped tapered legs
function createGalleryBench(theme: ThemeConfig, contactTex: THREE.CanvasTexture): THREE.Group {
  const grp = new THREE.Group();
  const cushionMat = new THREE.MeshStandardMaterial({
    color: theme.presetId === 'romantic-pastel' ? '#B54467' : theme.floorAccentColor,
    roughness: 0.72,
    metalness: 0.04,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: theme.presetId === 'celestial' ? '#C9A962' : '#5B4539',
    roughness: theme.presetId === 'celestial' ? 0.28 : 0.6,
    metalness: theme.presetId === 'celestial' ? 0.78 : 0.1,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 1.1),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.6 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.014;
  grp.add(shadow);

  // Upholstered seat cushion
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.14, 0.64), cushionMat);
  seat.position.y = 0.44;
  seat.castShadow = true;
  seat.receiveShadow = true;
  grp.add(seat);

  // Frame rail
  const rail = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.07, 0.56), legMat);
  rail.position.y = 0.34;
  grp.add(rail);

  // Four legs grounded at y=0
  const legGeo = new THREE.CylinderGeometry(0.032, 0.022, 0.34, 10);
  const legOffsets = [
    [-0.78, -0.22],
    [0.78, -0.22],
    [-0.78, 0.22],
    [0.78, 0.22],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, 0.17, lz);
    leg.castShadow = true;
    grp.add(leg);
  });

  return grp;
}

// Composite pendant chandelier fixture hanging from the ceiling
function createPendantLight(theme: ThemeConfig, yCeiling: number): { group: THREE.Group; bulb: THREE.Mesh } {
  const grp = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: theme.presetId === 'modern' ? '#2A2A28' : '#D4B26E',
    metalness: 0.82,
    roughness: 0.24,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#FFF8E4',
    emissive: '#FFE4A8',
    emissiveIntensity: theme.presetId === 'celestial' ? 1.8 : 1.15,
    roughness: 0.2,
  });

  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 14), metalMat);
  canopy.position.y = yCeiling - 0.02;
  grp.add(canopy);

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.68, 8), metalMat);
  rod.position.y = yCeiling - 0.36;
  grp.add(rod);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.018, 8, 22), metalMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = yCeiling - 0.68;
  grp.add(ring);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), bulbMat);
  bulb.position.y = yCeiling - 0.68;
  grp.add(bulb);

  return { group: grp, bulb };
}

// Glowing floor lantern cluster for the intimate Final Room
function createFloorLantern(theme: ThemeConfig): THREE.Group {
  const grp = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: theme.accentColor, metalness: 0.65, roughness: 0.35 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.28), metalMat);
  base.position.y = 0.02;
  grp.add(base);

  const top = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.12, 4), metalMat);
  top.rotation.y = Math.PI / 4;
  top.position.y = 0.44;
  grp.add(top);

  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.22, 12),
    new THREE.MeshStandardMaterial({ color: '#FFF4DC', emissive: '#FFD27A', emissiveIntensity: 1.4, roughness: 0.5 })
  );
  candle.position.y = 0.15;
  grp.add(candle);

  const postGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.38, 6);
  [
    [-0.11, -0.11],
    [0.11, -0.11],
    [-0.11, 0.11],
    [0.11, 0.11],
  ].forEach(([px, pz]) => {
    const p = new THREE.Mesh(postGeo, metalMat);
    p.position.set(px, 0.21, pz);
    grp.add(p);
  });

  return grp;
}

// Pair of brass velvet-rope stanchions grounded at y = 0
function createVelvetStanchionPair(
  theme: ThemeConfig,
  contactTex: THREE.CanvasTexture,
  span = 1.9
): THREE.Group {
  const grp = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#D4AF5A',
    metalness: 0.85,
    roughness: 0.24,
  });
  const ropeColor = theme.presetId === 'garden' ? '#8C2F4B' : theme.accentColor;
  const ropeMat = new THREE.MeshStandardMaterial({
    color: ropeColor,
    roughness: 0.82,
    metalness: 0.05,
  });

  const postPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.16, 0.0),
    new THREE.Vector2(0.15, 0.035),
    new THREE.Vector2(0.055, 0.08),
    new THREE.Vector2(0.028, 0.12),
    new THREE.Vector2(0.024, 0.82),
    new THREE.Vector2(0.042, 0.84),
    new THREE.Vector2(0.026, 0.88),
    new THREE.Vector2(0.058, 0.94),
    new THREE.Vector2(0.0, 1.0),
  ];
  const postGeo = new THREE.LatheGeometry(postPts, 18);

  const half = span / 2;
  [-half, half].forEach((px) => {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.55, 0.55),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.5 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(px, 0.014, 0);
    grp.add(shadow);

    const post = new THREE.Mesh(postGeo, brassMat);
    post.position.set(px, 0, 0);
    post.castShadow = true;
    post.receiveShadow = true;
    grp.add(post);
  });

  // Draped catenary velvet rope
  const ropeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-half + 0.02, 0.84, 0),
    new THREE.Vector3(-half * 0.45, 0.56, 0),
    new THREE.Vector3(0, 0.48, 0),
    new THREE.Vector3(half * 0.45, 0.56, 0),
    new THREE.Vector3(half - 0.02, 0.84, 0),
  ]);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 26, 0.024, 10, false), ropeMat);
  rope.castShadow = true;
  grp.add(rope);

  return grp;
}

// Ornate brass wall sconce with warm frosted glass globe (local +Z faces outward from wall)
function createWallSconce(theme: ThemeConfig): THREE.Group {
  const grp = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    color: theme.presetId === 'modern' ? '#C79A4B' : '#D5AE5C',
    metalness: 0.82,
    roughness: 0.28,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#FFF6E0',
    emissive: '#FFDCA0',
    emissiveIntensity: theme.presetId === 'celestial' ? 1.6 : 1.05,
    roughness: 0.28,
  });

  const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.028, 16), brassMat);
  backplate.rotation.x = Math.PI / 2;
  backplate.position.z = 0.014;
  grp.add(backplate);

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.02, 0.025),
    new THREE.Vector3(0, -0.08, 0.14),
    new THREE.Vector3(0, 0.04, 0.22),
  ]);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.013, 8, false), brassMat);
  grp.add(arm);

  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.028, 0.055, 14), brassMat);
  cup.position.set(0, 0.06, 0.22);
  grp.add(cup);

  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), glassMat);
  globe.position.set(0, 0.16, 0.22);
  grp.add(globe);

  return grp;
}

// Fluted museum display pedestal holding colorful floral vase, brass celestial globe, or glass bell-jar vitrine
function createDisplayPedestal(
  theme: ThemeConfig,
  contactTex: THREE.CanvasTexture,
  artifact: 'vase' | 'globe' | 'vitrine'
): THREE.Group {
  const grp = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: theme.presetId === 'celestial' ? '#333C5E' : theme.wallSecondaryColor,
    roughness: 0.62,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: theme.trimColor,
    roughness: 0.52,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#D4AF5A',
    metalness: 0.86,
    roughness: 0.22,
  });

  // Soft floor contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.18, 1.18),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.58 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  grp.add(shadow);

  // Molded pedestal base, column, and cap (top surface at y = 1.04)
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.62), trimMat);
  base.position.y = 0.05;
  base.castShadow = true;
  base.receiveShadow = true;
  grp.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.86, 16), stoneMat);
  shaft.position.y = 0.53;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  grp.add(shaft);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.58), trimMat);
  cap.position.y = 1.0;
  cap.castShadow = true;
  cap.receiveShadow = true;
  grp.add(cap);

  const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.012, 8, 22), brassMat);
  goldRing.rotation.x = Math.PI / 2;
  goldRing.position.y = 0.95;
  grp.add(goldRing);

  const topY = 1.04;

  if (artifact === 'vase') {
    const vaseColor =
      theme.presetId === 'modern'
        ? '#1F4B99'
        : theme.presetId === 'garden'
        ? '#2E7D6F'
        : theme.presetId === 'vintage'
        ? '#9B4D2B'
        : '#3A748A';
    const vaseMat = new THREE.MeshStandardMaterial({
      color: vaseColor,
      roughness: 0.22,
      metalness: 0.12,
    });
    const vasePts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.11, 0.0),
      new THREE.Vector2(0.16, 0.14),
      new THREE.Vector2(0.19, 0.28),
      new THREE.Vector2(0.12, 0.42),
      new THREE.Vector2(0.095, 0.52),
      new THREE.Vector2(0.13, 0.58),
    ];
    const vase = new THREE.Mesh(new THREE.LatheGeometry(vasePts, 20), vaseMat);
    vase.position.y = topY;
    vase.castShadow = true;
    grp.add(vase);

    // Colorful botanical bouquet stems & blooms
    const stemMat = new THREE.MeshStandardMaterial({ color: '#3F6F49', roughness: 0.8 });
    const bloomSpecs: Array<{ pos: [number, number, number]; color: string; r: number }> = [
      { pos: [0, 0.82, 0], color: '#E04E72', r: 0.082 },
      { pos: [-0.11, 0.76, 0.06], color: '#F49D37', r: 0.072 },
      { pos: [0.12, 0.74, -0.05], color: '#F2C14E', r: 0.068 },
      { pos: [0.06, 0.78, 0.11], color: '#E76F8F', r: 0.065 },
      { pos: [-0.08, 0.77, -0.1], color: '#9B6BB3', r: 0.07 },
      { pos: [0.02, 0.68, -0.13], color: '#FF7E67', r: 0.06 },
      { pos: [-0.14, 0.68, -0.02], color: '#F6E27F', r: 0.058 },
      { pos: [0.15, 0.67, 0.06], color: '#CF466E', r: 0.062 },
    ];
    bloomSpecs.forEach(({ pos, color, r }) => {
      const stemCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, topY + 0.45, 0),
        new THREE.Vector3(pos[0] * 0.65, topY + pos[1] - 0.12, pos[2] * 0.65),
        new THREE.Vector3(pos[0], topY + pos[1], pos[2]),
      ]);
      const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 8, 0.009, 6, false), stemMat);
      grp.add(stem);

      const bloom = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 1),
        new THREE.MeshStandardMaterial({ color, roughness: 0.68 })
      );
      bloom.position.set(pos[0], topY + pos[1], pos[2]);
      bloom.castShadow = true;
      grp.add(bloom);
    });
  } else if (artifact === 'globe') {
    // Brass armillary celestial sphere sculpture
    const standBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.06, 16), brassMat);
    standBase.position.y = topY + 0.03;
    grp.add(standBase);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.18, 10), brassMat);
    stem.position.y = topY + 0.14;
    grp.add(stem);

    const centerY = topY + 0.48;
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.014, 10, 32), brassMat);
    outerRing.position.y = centerY;
    outerRing.rotation.z = 0.35;
    grp.add(outerRing);

    const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.012, 10, 28), brassMat);
    midRing.position.y = centerY;
    midRing.rotation.x = Math.PI / 2.2;
    midRing.rotation.y = 0.45;
    grp.add(midRing);

    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.01, 8, 24), brassMat);
    innerRing.position.y = centerY;
    innerRing.rotation.y = 0.85;
    innerRing.rotation.x = 0.55;
    grp.add(innerRing);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.095, 18, 16),
      new THREE.MeshStandardMaterial({
        color: theme.presetId === 'romantic-pastel' ? '#2F6F8F' : '#244A75',
        roughness: 0.25,
        metalness: 0.35,
      })
    );
    core.position.y = centerY;
    core.castShadow = true;
    grp.add(core);
  } else {
    // Glass bell-jar keepsake vitrine with colorful stacked books & wax-sealed letter
    const bookColors = ['#8F3B57', '#2E6A62', '#C98A3A'];
    bookColors.forEach((col, i) => {
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(0.32 - i * 0.03, 0.045, 0.24 - i * 0.02),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 })
      );
      book.position.set(0, topY + 0.025 + i * 0.046, 0);
      book.rotation.y = (i - 1) * 0.16;
      book.castShadow = true;
      grp.add(book);
    });

    const letter = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.018, 0.12),
      new THREE.MeshStandardMaterial({ color: '#FFF6E8', roughness: 0.85 })
    );
    letter.position.set(0, topY + 0.17, 0);
    letter.rotation.y = -0.18;
    grp.add(letter);

    const seal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.024, 0.012, 12),
      new THREE.MeshStandardMaterial({ color: '#C23B5A', roughness: 0.42 })
    );
    seal.position.set(0, topY + 0.182, 0);
    grp.add(seal);

    // Translucent glass dome
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#EEF6FA',
      transparent: true,
      opacity: 0.24,
      roughness: 0.08,
      metalness: 0.05,
      depthWrite: false,
    });
    const bellBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.34, 24, 1, true), glassMat);
    bellBody.position.y = topY + 0.17;
    grp.add(bellBody);

    const bellTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      glassMat
    );
    bellTop.position.y = topY + 0.34;
    grp.add(bellTop);

    const brassBaseRing = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.012, 8, 28), brassMat);
    brassBaseRing.rotation.x = Math.PI / 2;
    brassBaseRing.position.y = topY + 0.01;
    grp.add(brassBaseRing);
  }

  return grp;
}

export function buildMuseumWorld(museum: MuseumData, maxAniso: number): BuiltMuseumWorld {
  const root = new THREE.Group();
  const theme = museum.theme;
  const H = Math.max(4.2, Math.min(5.6, theme.ceilingHeight || 4.7));
  const exhibits: BuiltExhibit[] = [];
  const navDiscs: FloorNavTarget[] = [];
  const pendantBulbs: THREE.Mesh[] = [];
  const contactTex = createContactShadowTexture();

  const floorMat = new THREE.MeshStandardMaterial({
    map: createFloorTexture(theme, maxAniso, 3, 18),
    roughness: theme.floorMaterial === 'marble' ? 0.22 : theme.floorMaterial === 'carpet' ? 0.92 : 0.46,
    metalness: theme.floorMaterial === 'marble' ? 0.08 : 0.02,
  });

  const runnerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(theme.floorAccentColor),
    roughness: 0.78,
    metalness: 0.0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(theme.trimColor),
    roughness: 0.55,
    metalness: 0.04,
  });

  const ceilMat = new THREE.MeshStandardMaterial({
    map: createCeilingTexture(theme, maxAniso, 2, 12),
    roughness: theme.ceilingStyle === 'skylight' ? 0.35 : 0.85,
    emissive: theme.ceilingStyle === 'skylight' ? new THREE.Color('#B59A84') : new THREE.Color('#000000'),
    emissiveIntensity: theme.ceilingStyle === 'skylight' ? 0.08 : 0,
  });

  const makeWallMat = (rx: number, ry = 1) =>
    new THREE.MeshStandardMaterial({
      map: createWallTexture(theme, maxAniso, rx, ry),
      roughness: theme.wallMaterial === 'wood' ? 0.62 : 0.84,
      metalness: 0.02,
    });

  // Helper to build a room shell (floor, runner, ceiling, left/right walls, baseboards, crown moulding)
  const buildRoomShell = (
    zFront: number,
    zBack: number,
    width: number,
    wallRepeatX: number,
    includeRunner = true,
    explicitPilasterZs?: number[]
  ) => {
    const len = zFront - zBack;
    const zCenter = (zFront + zBack) / 2;

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, len), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, zCenter);
    floor.receiveShadow = true;
    root.add(floor);

    if (includeRunner) {
      const runnerW = Math.min(2.2, width * 0.32);
      const runner = new THREE.Mesh(new THREE.PlaneGeometry(runnerW, len - 0.1), runnerMat);
      runner.rotation.x = -Math.PI / 2;
      runner.position.set(0, 0.012, zCenter);
      runner.receiveShadow = true;
      root.add(runner);

      // Gold woven edge trim strips flanking the carpet runner
      const borderMat = new THREE.MeshStandardMaterial({
        color: '#D4AF5A',
        roughness: 0.48,
        metalness: 0.35,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      const trimGeo = new THREE.PlaneGeometry(0.065, len - 0.1);
      [-1, 1].forEach((dir) => {
        const edge = new THREE.Mesh(trimGeo, borderMat);
        edge.rotation.x = -Math.PI / 2;
        edge.position.set(dir * (runnerW / 2 - 0.09), 0.014, zCenter);
        root.add(edge);
      });
    }

    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(width, len), ceilMat);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(0, H, zCenter);
    root.add(ceil);

    const sideMat = makeWallMat(wallRepeatX, 1);
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(len, H), sideMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-width / 2, H / 2, zCenter);
    leftWall.receiveShadow = true;
    root.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(len, H), sideMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(width / 2, H / 2, zCenter);
    rightWall.receiveShadow = true;
    root.add(rightWall);

    // Baseboards & crown moulding
    const baseGeo = new THREE.BoxGeometry(0.08, 0.22, len);
    const crownGeo = new THREE.BoxGeometry(0.14, 0.18, len);
    [-1, 1].forEach((dir) => {
      const base = new THREE.Mesh(baseGeo, trimMat);
      base.position.set(dir * (width / 2 - 0.04), 0.11, zCenter);
      const crown = new THREE.Mesh(crownGeo, trimMat);
      crown.position.set(dir * (width / 2 - 0.07), H - 0.09, zCenter);
      root.add(base, crown);
    });

    // Fluted pilasters placed cleanly at room corners & explicit bay dividers (never overlapping exhibits!)
    const pilasterZs =
      explicitPilasterZs && explicitPilasterZs.length > 0
        ? explicitPilasterZs
        : [zFront, zBack];
    const pilGeo = new THREE.BoxGeometry(0.14, H - 0.12, 0.22);
    pilasterZs.forEach((pz) => {
      [-1, 1].forEach((dir) => {
        const pil = new THREE.Mesh(pilGeo, trimMat);
        pil.position.set(dir * (width / 2 - 0.06), H / 2, pz);
        pil.castShadow = true;
        pil.receiveShadow = true;
        root.add(pil);
      });
    });
  };

  // Helper to mount a floor navigation stepping stone
  const addNavDisc = (x: number, z: number, label: string, room: RoomId, targetPos: THREE.Vector3, lookAt: THREE.Vector3) => {
    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({
        map: createFloorStepDiscTexture(theme.accentColor, label),
        transparent: true,
        depthWrite: false,
      })
    );
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, 0.025, z);
    disc.userData = { kind: 'nav-disc', index: navDiscs.length };
    disc.layers.set(1);
    root.add(disc);
    navDiscs.push({ mesh: disc, targetPos, lookAt, room, label });
  };

  // Helper to mount an exhibit on a side or back wall and record ideal close-up camera stand point
  const placeExhibit = (
    exhibit: BuiltExhibit,
    x: number,
    y: number,
    z: number,
    rotY: number,
    standDist = 2.65
  ) => {
    exhibit.group.position.set(x, y, z);
    exhibit.group.rotation.y = rotY;
    const normal = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).normalize();
    exhibit.worldNormal.copy(normal);
    exhibit.viewTarget.set(x, y, z);
    exhibit.cameraStandPos.set(x + normal.x * standDist, Math.max(1.52, y - 0.04), z + normal.z * standDist);
    root.add(exhibit.group);
    exhibits.push(exhibit);
  };

  const rooms: RoomZone[] = [];

  // =========================================================================
  // ROOM 1 — ENTRANCE HALL (z = +7 to -5, width = 9.6)
  // =========================================================================
  const entW = 9.6;
  const entFront = 7;
  const entBack = -5;
  buildRoomShell(entFront, entBack, entW, 3, true, [entFront, entBack]);
  rooms.push({
    id: 'entrance',
    zMin: entBack + 0.8,
    zMax: entFront - 1.0,
    halfW: entW / 2 - 0.85,
    spawnPos: new THREE.Vector3(0, 1.68, 5.2),
    spawnLookAt: new THREE.Vector3(0, 1.78, -5),
  });

  // Back wall behind visitor with decorative double entrance doors
  const backEntranceWall = new THREE.Mesh(new THREE.PlaneGeometry(entW, H), makeWallMat(2, 1));
  backEntranceWall.position.set(0, H / 2, entFront);
  backEntranceWall.rotation.y = Math.PI;
  root.add(backEntranceWall);

  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 0.14), trimMat);
  doorFrame.position.set(0, 1.6, entFront - 0.07);
  root.add(doorFrame);
  const doorPanelMat = new THREE.MeshStandardMaterial({ color: theme.facadeDoorColor, roughness: 0.45 });
  [-0.58, 0.58].forEach((dx) => {
    const dp = new THREE.Mesh(new THREE.BoxGeometry(1.08, 3.0, 0.08), doorPanelMat);
    dp.position.set(dx, 1.5, entFront - 0.15);
    root.add(dp);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 10),
      new THREE.MeshStandardMaterial({ color: '#D8B36A', metalness: 0.85, roughness: 0.25 })
    );
    knob.position.set(dx > 0 ? dx - 0.36 : dx + 0.36, 1.12, entFront - 0.21);
    root.add(knob);
  });

  if (theme.showChandeliers) {
    const p = createPendantLight(theme, H);
    p.group.position.set(0, 0, 1.2);
    root.add(p.group);
    pendantBulbs.push(p.bulb);
  }
  if (theme.showPlants) {
    const tL = createPottedTree(theme, contactTex);
    tL.position.set(-entW / 2 + 0.9, 0, entBack + 1.0);
    root.add(tL);
    const tR = createPottedTree(theme, contactTex);
    tR.position.set(entW / 2 - 0.9, 0, entBack + 1.0);
    root.add(tR);
  }

  // Curated colorful pedestals & brass wall sconces in the Entrance Hall
  const entPedL = createDisplayPedestal(theme, contactTex, 'vase');
  entPedL.position.set(-entW / 2 + 1.15, 0, entFront - 1.5);
  const entPedR = createDisplayPedestal(theme, contactTex, 'globe');
  entPedR.position.set(entW / 2 - 1.15, 0, entFront - 1.5);
  root.add(entPedL, entPedR);

  const entStanchionL = createVelvetStanchionPair(theme, contactTex, 1.55);
  entStanchionL.position.set(-2.65, 0, entBack + 1.15);
  const entStanchionR = createVelvetStanchionPair(theme, contactTex, 1.55);
  entStanchionR.position.set(2.65, 0, entBack + 1.15);
  root.add(entStanchionL, entStanchionR);

  [-2.35, 2.35].forEach((sx) => {
    const sconce = createWallSconce(theme);
    sconce.position.set(sx, 2.35, entBack + 0.21);
    root.add(sconce);
  });

  // Mount Entrance Hall exhibits cleanly spaced along the unobstructed side walls
  const entLeft = museum.exhibits.filter((e) => e.room === 'entrance' && e.wall !== 'right');
  const entRight = museum.exhibits.filter((e) => e.room === 'entrance' && e.wall === 'right');
  const placeEntranceSide = (list: typeof entLeft, side: -1 | 1) => {
    const usableStart = entFront - 2.4;
    const usableEnd = entBack + 2.4;
    const span = usableStart - usableEnd;
    list.forEach((ex, i) => {
      const z = list.length === 1 ? (usableStart + usableEnd) / 2 : usableStart - (i / (list.length - 1)) * span;
      placeExhibit(
        buildExhibitDisplay(ex, theme, maxAniso, true),
        side * (entW / 2 - 0.04),
        1.88,
        z,
        side === -1 ? Math.PI / 2 : -Math.PI / 2,
        2.8
      );
    });
  };
  placeEntranceSide(entLeft, -1);
  placeEntranceSide(entRight, 1);

  // Floor navigation discs in Entrance Hall
  addNavDisc(-2.1, 0.8, 'Left Wall', 'entrance', new THREE.Vector3(-1.3, 1.68, 0.4), new THREE.Vector3(-entW / 2, 1.85, 0.2));
  addNavDisc(2.1, 0.8, 'Right Wall', 'entrance', new THREE.Vector3(1.3, 1.68, 0.4), new THREE.Vector3(entW / 2, 1.85, 0.2));
  addNavDisc(0, -3.2, 'The Gallery', 'corridor', new THREE.Vector3(0, 1.68, -7.8), new THREE.Vector3(0, 1.85, -24));

  // Partition arch leading into the Long Main Corridor
  const arch1 = createArchPartitionWall(entW, H, 3.3, 3.3, 0.36, theme.archStyle, makeWallMat(2, 1), trimMat);
  arch1.position.set(0, 0, entBack);
  root.add(arch1);

  const entRoomMeta = museum.rooms.find((r) => r.id === 'entrance');
  const archSign1 = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 0.62),
    new THREE.MeshBasicMaterial({ map: createArchSignTexture(entRoomMeta?.plaqueTitle || 'The Gallery', 'Enter Exhibition', theme), transparent: true })
  );
  archSign1.position.set(0, 3.78, entBack + 0.21);
  root.add(archSign1);

  // =========================================================================
  // ROOM 2 — THE LONG MAIN GALLERY CORRIDOR (z = -5 to -29, width = 6.8)
  // =========================================================================
  const corW = 6.8;
  const corFront = entBack;
  const corBack = museum.layout === 'entrance-corridor' ? -26 : -29;
  const corLeft = museum.exhibits.filter((e) => e.room === 'corridor' && e.wall !== 'right');
  const corRight = museum.exhibits.filter((e) => e.room === 'corridor' && e.wall === 'right');
  const maxCorCount = Math.max(corLeft.length, corRight.length);
  const corBayCount = Math.max(3, maxCorCount);
  const corLen = corFront - corBack;
  const corBayLen = corLen / corBayCount;
  const corPilasterZs: number[] = [];
  for (let i = 0; i <= corBayCount; i++) {
    corPilasterZs.push(corFront - i * corBayLen);
  }

  buildRoomShell(corFront, corBack, corW, 6, true, corPilasterZs);
  rooms.push({
    id: 'corridor',
    zMin: corBack + 0.8,
    zMax: corFront - 0.6,
    halfW: corW / 2 - 0.8,
    spawnPos: new THREE.Vector3(0, 1.68, -8.2),
    spawnLookAt: new THREE.Vector3(0, 1.8, -28),
  });

  // Hanging chandeliers down the corridor centerline
  if (theme.showChandeliers) {
    for (let cz = -9.5; cz >= corBack + 3; cz -= 5.8) {
      const p = createPendantLight(theme, H);
      p.group.position.set(0, 0, cz);
      root.add(p.group);
      pendantBulbs.push(p.bulb);
    }
  }
  if (theme.showBenches) {
    const b1 = createGalleryBench(theme, contactTex);
    b1.position.set(0, 0, -16.8);
    root.add(b1);
  }

  // Ornate warm wall sconces mounted directly on interior pilasters (never colliding with paintings!)
  corPilasterZs.slice(1, -1).forEach((sz) => {
    const scL = createWallSconce(theme);
    scL.position.set(-corW / 2 + 0.13, 2.55, sz);
    scL.rotation.y = Math.PI / 2;
    const scR = createWallSconce(theme);
    scR.position.set(corW / 2 - 0.13, 2.55, sz);
    scR.rotation.y = -Math.PI / 2;
    root.add(scL, scR);
  });

  // Mount every corridor exhibit dead-center inside its own flat wall bay between pilasters
  corLeft.forEach((ex, i) => {
    const z = corFront - (i + 0.5) * corBayLen;
    const y = 1.86 + (i % 2 === 0 ? 0.04 : -0.04);
    placeExhibit(buildExhibitDisplay(ex, theme, maxAniso, true), -corW / 2 + 0.04, y, z, Math.PI / 2, 2.55);
  });
  corRight.forEach((ex, i) => {
    const z = corFront - (i + 0.5) * corBayLen;
    const y = 1.86 + (i % 2 === 0 ? -0.04 : 0.04);
    placeExhibit(buildExhibitDisplay(ex, theme, maxAniso, true), corW / 2 - 0.04, y, z, -Math.PI / 2, 2.55);
  });

  addNavDisc(0, -15.0, 'Keep Walking', 'corridor', new THREE.Vector3(0, 1.68, -21.2), new THREE.Vector3(0, 1.8, -32));

  // Partition arch leading into Atrium / Featured Pavilion
  const atrW = 10.4;
  const atrFront = corBack;
  const atrBack = atrFront - 12.5;
  const arch2 = createArchPartitionWall(corW, H, 3.6, 3.5, 0.36, theme.archStyle, makeWallMat(2, 1), trimMat);
  arch2.position.set(0, 0, corBack);
  root.add(arch2);

  const archSign2 = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.62),
    new THREE.MeshBasicMaterial({ map: createArchSignTexture('Featured Pavilion', 'Step into the Atrium', theme), transparent: true })
  );
  archSign2.position.set(0, 3.92, corBack + 0.21);
  root.add(archSign2);

  // =========================================================================
  // ROOM 3 — FEATURED MEMORY PAVILION & GARDEN ATRIUM
  // =========================================================================
  buildRoomShell(atrFront, atrBack, atrW, 3, true, [atrFront, atrBack]);
  rooms.push({
    id: 'featured',
    zMin: atrBack + 0.8,
    zMax: atrFront - 0.6,
    halfW: atrW / 2 - 0.9,
    spawnPos: new THREE.Vector3(0, 1.68, atrFront - 3.2),
    spawnLookAt: new THREE.Vector3(0, 1.9, atrBack + 1.0),
  });

  // Flanking wing walls connecting narrower corridor to wider atrium
  [-1, 1].forEach((dir) => {
    const wing = new THREE.Mesh(new THREE.PlaneGeometry((atrW - corW) / 2 + 0.2, H), makeWallMat(1, 1));
    wing.position.set(dir * (corW / 2 + (atrW - corW) / 4), H / 2, atrFront);
    root.add(wing);
  });

  // Sculpted Atrium greenery & gallery bench
  if (theme.showPlants) {
    const atL = createPottedTree(theme, contactTex);
    atL.position.set(-atrW / 2 + 1.2, 0, atrFront - 2.6);
    root.add(atL);
    const atR = createPottedTree(theme, contactTex);
    atR.position.set(atrW / 2 - 1.2, 0, atrFront - 2.6);
    root.add(atR);
  }
  if (theme.showBenches) {
    const b2 = createGalleryBench(theme, contactTex);
    b2.position.set(0, 0, atrFront - 5.5);
    root.add(b2);
  }

  // Atrium display pedestals (keepsake bell-jar vitrine & floral vase) + flanking sconces
  const atrPedL = createDisplayPedestal(theme, contactTex, 'vitrine');
  atrPedL.position.set(-atrW / 2 + 1.25, 0, atrBack + 1.65);
  const atrPedR = createDisplayPedestal(theme, contactTex, 'vase');
  atrPedR.position.set(atrW / 2 - 1.25, 0, atrBack + 1.65);
  root.add(atrPedL, atrPedR);

  // Velvet rope cordon framing the Featured Exhibit
  const featStanchion = createVelvetStanchionPair(theme, contactTex, 2.3);
  featStanchion.rotation.y = Math.PI / 2;
  featStanchion.position.set(-atrW / 2 + 1.15, 0, atrFront - 6.6);
  root.add(featStanchion);

  [-2.5, 2.5].forEach((sx) => {
    const sconce = createWallSconce(theme);
    sconce.position.set(sx, 2.4, atrBack + 0.21);
    root.add(sconce);
  });

  // Dedicated Featured Exhibit mounted on left-of-center backdrop panel, with large handwritten story panel beside it!
  const featuredList = museum.exhibits.filter((e) => e.room === 'featured');
  const mainFeatured = featuredList[0];
  if (mainFeatured) {
    const layout = mainFeatured.featuredLayout || 'photo-left';
    const exObj = buildExhibitDisplay(mainFeatured, theme, maxAniso, false);
    const storyTex = createFeaturedStoryPanelTexture(
      mainFeatured.title,
      mainFeatured.date,
      mainFeatured.story,
      theme
    );
    const storyPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 2.4),
      new THREE.MeshStandardMaterial({ map: storyTex, roughness: 0.88 })
    );
    const panelBack = new THREE.Mesh(
      new THREE.BoxGeometry(3.26, 2.46, 0.04),
      trimMat
    );

    if (layout === 'photo-right') {
      // Frame on right wall, handwritten story panel on left wall
      placeExhibit(exObj, atrW / 2 - 0.04, 2.18, atrFront - 6.6, -Math.PI / 2, 3.4);
      panelBack.position.set(-atrW / 2 + 0.04, 2.15, atrFront - 6.6);
      panelBack.rotation.y = Math.PI / 2;
      storyPanel.position.set(-atrW / 2 + 0.07, 2.15, atrFront - 6.6);
      storyPanel.rotation.y = Math.PI / 2;
    } else if (layout === 'centered') {
      // Large centered display on left wall with story plaque directly beneath
      placeExhibit(exObj, -atrW / 2 + 0.04, 2.75, atrFront - 6.6, Math.PI / 2, 3.8);
      panelBack.scale.set(0.76, 0.52, 1);
      storyPanel.scale.set(0.76, 0.52, 1);
      panelBack.position.set(-atrW / 2 + 0.04, 0.96, atrFront - 6.6);
      panelBack.rotation.y = Math.PI / 2;
      storyPanel.position.set(-atrW / 2 + 0.07, 0.96, atrFront - 6.6);
      storyPanel.rotation.y = Math.PI / 2;
    } else {
      // Default: ornate frame on left wall, handwritten story panel on right wall
      placeExhibit(exObj, -atrW / 2 + 0.04, 2.18, atrFront - 6.6, Math.PI / 2, 3.4);
      panelBack.position.set(atrW / 2 - 0.04, 2.15, atrFront - 6.6);
      panelBack.rotation.y = -Math.PI / 2;
      storyPanel.position.set(atrW / 2 - 0.07, 2.15, atrFront - 6.6);
      storyPanel.rotation.y = -Math.PI / 2;
    }
    root.add(panelBack, storyPanel);
  }

  addNavDisc(0, atrFront - 2.2, 'Featured Exhibit', 'featured', new THREE.Vector3(0, 1.68, atrFront - 6.6), new THREE.Vector3(-atrW / 2, 2.1, atrFront - 6.6));
  addNavDisc(0, atrBack + 1.6, 'Scrapbook Wall', 'scrapbook', new THREE.Vector3(0, 1.68, atrBack - 4.2), new THREE.Vector3(0, 2.0, atrBack - 10));

  // Partition arch leading to Scrapbook Wall Room
  const scrW = 10.4;
  const scrFront = atrBack;
  const scrBack = scrFront - 11;
  const arch3 = createArchPartitionWall(atrW, H, 3.6, 3.5, 0.36, theme.archStyle, makeWallMat(2, 1), trimMat);
  arch3.position.set(0, 0, atrBack);
  root.add(arch3);

  // =========================================================================
  // ROOM 4 — THE SCRAPBOOK & PHOTO COLLAGE WALL
  // =========================================================================
  buildRoomShell(scrFront, scrBack, scrW, 3, false, [scrFront, scrBack]);
  rooms.push({
    id: 'scrapbook',
    zMin: scrBack + 0.8,
    zMax: scrFront - 0.6,
    halfW: scrW / 2 - 0.9,
    spawnPos: new THREE.Vector3(0, 1.68, scrFront - 4.5),
    spawnLookAt: new THREE.Vector3(-scrW / 2, 2.0, (scrFront + scrBack) / 2),
  });

  // Scrapbook craft backdrop panels harmonized with theme (no glaring white wall)
  const scrPaperMat = new THREE.MeshStandardMaterial({
    color: theme.wallSecondaryColor,
    roughness: 0.94,
  });
  [-1, 1].forEach((dir) => {
    const board = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 3.5), scrPaperMat);
    board.position.set(dir * (scrW / 2 - 0.02), 2.15, (scrFront + scrBack) / 2);
    board.rotation.y = dir === -1 ? Math.PI / 2 : -Math.PI / 2;
    root.add(board);
  });

  const scrMeta = museum.rooms.find((r) => r.id === 'scrapbook');
  const scrSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 0.9),
    new THREE.MeshBasicMaterial({
      map: createScrapbookHeadingTexture(scrMeta?.plaqueTitle || 'Scrapbook Wall', scrMeta?.plaqueBody || 'Moments pinned together', theme),
      transparent: true,
    })
  );
  scrSign.position.set(-scrW / 2 + 0.04, 3.68, (scrFront + scrBack) / 2);
  scrSign.rotation.y = Math.PI / 2;
  root.add(scrSign);

  // Arrange scrapbook collage exhibits in a joyful, non-overlapping 2-wall mosaic!
  const scrExhibits = museum.exhibits.filter((e) => e.room === 'scrapbook');
  const scrZCenter = (scrFront + scrBack) / 2;
  const slotsLeft = [
    [scrZCenter + 2.3, 2.55],
    [scrZCenter, 1.68],
    [scrZCenter - 2.3, 2.48],
    [scrZCenter + 2.2, 1.25],
    [scrZCenter - 2.2, 1.25],
  ];
  const slotsRight = [
    [scrZCenter + 2.2, 2.35],
    [scrZCenter, 2.15],
    [scrZCenter - 2.2, 2.35],
    [scrZCenter + 1.2, 1.22],
    [scrZCenter - 1.2, 1.22],
  ];
  scrExhibits.forEach((ex, i) => {
    const built = buildExhibitDisplay(ex, theme, maxAniso, false, true);
    if (i < 5) {
      const [z, y] = slotsLeft[i % slotsLeft.length];
      placeExhibit(built, -scrW / 2 + 0.05, y, z, Math.PI / 2, 2.8);
    } else {
      const [z, y] = slotsRight[(i - 5) % slotsRight.length];
      placeExhibit(built, scrW / 2 - 0.05, y, z, -Math.PI / 2, 2.8);
    }
  });

  addNavDisc(0, scrBack + 1.5, 'Final Room', 'final', new THREE.Vector3(0, 1.68, scrBack - 2.8), new THREE.Vector3(0, 2.0, scrBack - 9));

  // Partition arch leading to Final Intimate Room
  const finW = 8.8;
  const finFront = scrBack;
  const finBack = finFront - 9.5;
  const arch4 = createArchPartitionWall(scrW, H, 3.2, 3.2, 0.36, theme.archStyle, makeWallMat(2, 1), trimMat);
  arch4.position.set(0, 0, scrBack);
  root.add(arch4);

  // =========================================================================
  // ROOM 5 — THE FINAL INTIMATE ROOM ("And There Is Still So Much More…")
  // =========================================================================
  buildRoomShell(finFront, finBack, finW, 2, true, [finFront, finBack]);
  rooms.push({
    id: 'final',
    zMin: finBack + 1.2,
    zMax: finFront - 0.6,
    halfW: finW / 2 - 0.85,
    spawnPos: new THREE.Vector3(0, 1.68, finFront - 2.8),
    spawnLookAt: new THREE.Vector3(0, 2.0, finBack),
  });

  [-1, 1].forEach((dir) => {
    const wing = new THREE.Mesh(new THREE.PlaneGeometry((scrW - finW) / 2 + 0.2, H), makeWallMat(1, 1));
    wing.position.set(dir * (finW / 2 + (scrW - finW) / 4), H / 2, finFront);
    root.add(wing);
  });

  const endWall = new THREE.Mesh(new THREE.PlaneGeometry(finW, H), makeWallMat(2, 1));
  endWall.position.set(0, H / 2, finBack);
  endWall.receiveShadow = true;
  root.add(endWall);

  // Centerpiece exhibit + final room message plaque
  const finalExhibit = museum.exhibits.find((e) => e.room === 'final');
  if (finalExhibit) {
    placeExhibit(buildExhibitDisplay(finalExhibit, theme, maxAniso, false), -1.8, 2.22, finBack + 0.04, 0, 3.8);
  }
  const finalLetterTex = createFeaturedStoryPanelTexture(
    museum.invitation.finalRoomTitle || 'And there is still so much more…',
    museum.invitation.dateLabel || '',
    museum.invitation.finalRoomMessage,
    theme
  );
  const finalLetter = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 2.25),
    new THREE.MeshStandardMaterial({ map: finalLetterTex, roughness: 0.88 })
  );
  finalLetter.position.set(1.85, 2.22, finBack + 0.06);
  const finalLetterBack = new THREE.Mesh(new THREE.BoxGeometry(3.08, 2.33, 0.04), trimMat);
  finalLetterBack.position.set(1.85, 2.22, finBack + 0.03);
  root.add(finalLetterBack, finalLetter);

  // Warm lanterns & colorful pedestal accents flanking the final wall
  const lanL = createFloorLantern(theme);
  lanL.position.set(-2.9, 0, finBack + 1.1);
  const lanR = createFloorLantern(theme);
  lanR.position.set(2.9, 0, finBack + 1.1);
  root.add(lanL, lanR);

  const finPedL = createDisplayPedestal(theme, contactTex, 'vase');
  finPedL.position.set(-finW / 2 + 1.0, 0, finFront - 2.2);
  const finPedR = createDisplayPedestal(theme, contactTex, 'globe');
  finPedR.position.set(finW / 2 - 1.0, 0, finFront - 2.2);
  root.add(finPedL, finPedR);

  // Interactive "Leave a Memory" Guestbook Pedestal centered in the final room
  let guestbookPedestalHit: THREE.Mesh | null = null;
  if (museum.privacy.guestbookEnabled) {
    const pedGrp = new THREE.Group();
    pedGrp.position.set(0, 0, finBack + 2.55);

    const pedShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.3),
      new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.6 })
    );
    pedShadow.rotation.x = -Math.PI / 2;
    pedShadow.position.y = 0.015;
    pedGrp.add(pedShadow);

    const col = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 1.02, 0.52),
      new THREE.MeshStandardMaterial({ color: theme.trimColor, roughness: 0.6 })
    );
    col.position.y = 0.51;
    col.castShadow = true;
    col.receiveShadow = true;
    pedGrp.add(col);

    // Tilted open guestbook cover & page
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.05, 0.42),
      new THREE.MeshStandardMaterial({ color: theme.paperColor, roughness: 0.85 })
    );
    book.position.set(0, 1.08, 0.02);
    book.rotation.x = 0.24;
    pedGrp.add(book);

    const pedSign = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.24),
      new THREE.MeshBasicMaterial({
        map: createArchSignTexture('Leave a Memory', 'Open Guestbook', theme),
        transparent: true,
      })
    );
    pedSign.position.set(0, 1.38, 0);
    pedGrp.add(pedSign);

    guestbookPedestalHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.65, 0.85),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    guestbookPedestalHit.position.set(0, 0.82, 0);
    guestbookPedestalHit.userData = { kind: 'guestbook' };
    guestbookPedestalHit.layers.set(1);
    pedGrp.add(guestbookPedestalHit);

    root.add(pedGrp);
  }

  // Gentle floating dust / starlight particles spanning the museum
  const pCount = 140;
  const positions = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 8.2;
    positions[i * 3 + 1] = 0.4 + Math.random() * (H - 0.8);
    positions[i * 3 + 2] = entFront - Math.random() * (entFront - finBack);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dustParticles = new THREE.Points(
    pGeo,
    new THREE.PointsMaterial({
      color: new THREE.Color(theme.ambientParticleColor),
      size: theme.presetId === 'celestial' ? 0.085 : 0.055,
      transparent: true,
      opacity: theme.presetId === 'celestial' ? 0.78 : 0.42,
      depthWrite: false,
    })
  );
  root.add(dustParticles);

  return {
    root,
    exhibits,
    navDiscs,
    guestbookPedestalHit,
    rooms,
    dustParticles,
    pendantBulbs,
    totalDepthZ: finBack,
  };
}
