import * as THREE from 'three';

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function createBeveledBody(width, height, length, radius = 0.16) {
  const hw = width / 2 - radius;
  const hh = height / 2 - radius;
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh - radius);
  shape.lineTo(hw, -hh - radius);
  shape.quadraticCurveTo(hw + radius, -hh - radius, hw + radius, -hh);
  shape.lineTo(hw + radius, hh);
  shape.quadraticCurveTo(hw + radius, hh + radius, hw, hh + radius);
  shape.lineTo(-hw, hh + radius);
  shape.quadraticCurveTo(-hw - radius, hh + radius, -hw - radius, hh);
  shape.lineTo(-hw - radius, -hh);
  shape.quadraticCurveTo(-hw - radius, -hh - radius, -hw, -hh - radius);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.05,
    bevelThickness: 0.07
  });
  geo.translate(0, 0, -length / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stylized Commercial-Grade Subway / Metro / Freight / Maglev Trains
 * Colorful high-contrast palettes, sky-blue framed windows, cream roofs, crisp doors & bogies
 */
export function buildTrainModel(style = 'metro') {
  const group = new THREE.Group();
  group.name = `Train_${style}`;

  const palettes = {
    metro: { body: 0xd93829, lower: 0xf4f1de, stripe: 0xfacc15, roof: 0xe2e8f0, glass: 0x38bdf8, trim: 0x1e293b },
    freight: { body: 0x16a34a, lower: 0xfef3c7, stripe: 0xf59e0b, roof: 0xf8fafc, glass: 0x60a5fa, trim: 0x1e293b },
    futuristic: { body: 0x0284c7, lower: 0xf1f5f9, stripe: 0x00ffc8, roof: 0xe0f2fe, glass: 0x7dd3fc, trim: 0x0f172a }
  };
  const pal = palettes[style] || palettes.metro;

  const bodyMat = new THREE.MeshStandardMaterial({ color: pal.body, roughness: 0.36, metalness: 0.18 });
  const lowerMat = new THREE.MeshStandardMaterial({ color: pal.lower, roughness: 0.42, metalness: 0.12 });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: pal.stripe,
    roughness: 0.3,
    metalness: 0.25,
    emissive: style === 'futuristic' ? pal.stripe : 0x000000,
    emissiveIntensity: style === 'futuristic' ? 0.55 : 0
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: pal.roof, roughness: 0.45, metalness: 0.15 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: pal.glass,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.22,
    roughness: 0.12,
    metalness: 0.72
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.48, metalness: 0.55 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef08a, emissiveIntensity: 1.4 });
  const taillightMat = new THREE.MeshStandardMaterial({ color: 0xff2244, emissive: 0xff1133, emissiveIntensity: 1.0 });

  const length = 12.0;
  const width = 2.20;
  const bodyH = 2.55;
  const baseBottomY = 0.55;
  const bodyCenterY = baseBottomY + bodyH / 2;

  // Main Sculpted Carriage Shell + Cream Lower Skirt Band
  const bodyGeo = createBeveledBody(width, bodyH, length, 0.18);
  addMesh(group, bodyGeo, bodyMat, 0, bodyCenterY, 0);

  const roofCapGeo = createBeveledBody(width * 0.96, 0.28, length + 0.12, 0.12);
  addMesh(group, roofCapGeo, roofMat, 0, baseBottomY + bodyH + 0.02, 0);

  const lowerSkirtGeo = createBeveledBody(width + 0.04, 0.58, length + 0.08, 0.08);
  addMesh(group, lowerSkirtGeo, lowerMat, 0, baseBottomY + 0.30, 0);

  // Front & Rear Sloped Cab Windows + Headlights
  for (const dir of [-1, 1]) {
    const noseZ = dir * (length / 2 + 0.06);

    // Front Frame & Dual Sky-Reflecting Windshields
    const frontFrame = createBeveledBody(width * 0.88, 1.05, 0.18, 0.08);
    addMesh(group, frontFrame, trimMat, 0, bodyCenterY + 0.42, noseZ + dir * 0.06);

    for (const side of [-0.46, 0.46]) {
      const ws = new THREE.BoxGeometry(0.76, 0.84, 0.12);
      addMesh(group, ws, glassMat, side, bodyCenterY + 0.42, noseZ + dir * 0.14);
    }

    // Center cab door
    const cabDoor = new THREE.BoxGeometry(0.62, 1.55, 0.12);
    addMesh(group, cabDoor, lowerMat, 0, baseBottomY + 1.05, noseZ + dir * 0.11);

    // Destination LED header
    const led = new THREE.BoxGeometry(1.05, 0.24, 0.12);
    addMesh(group, led, stripeMat, 0, bodyCenterY + 1.06, noseZ + dir * 0.12);

    // Bright Rounded Headlights & Bumper
    for (const side of [-1, 1]) {
      const bezel = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14);
      bezel.rotateX(Math.PI / 2);
      addMesh(group, bezel, trimMat, side * 0.74, baseBottomY + 0.36, noseZ + dir * 0.12);

      const lamp = new THREE.CylinderGeometry(0.12, 0.12, 0.14, 14);
      lamp.rotateX(Math.PI / 2);
      addMesh(group, lamp, dir === 1 ? headlightMat : taillightMat, side * 0.74, baseBottomY + 0.36, noseZ + dir * 0.14);
    }

    const bumper = createBeveledBody(width * 1.02, 0.30, 0.36, 0.08);
    addMesh(group, bumper, trimMat, 0, 0.42, noseZ + dir * 0.16);
  }

  // Side Racing Stripes
  for (const side of [-1, 1]) {
    const sx = side * (width / 2 + 0.06);
    const stripe = new THREE.BoxGeometry(0.04, 0.22, length + 0.1);
    addMesh(group, stripe, stripeMat, sx, baseBottomY + 0.68, 0);
  }

  // Side Windows & Sliding Passenger Doors
  const windowZPositions = [-4.4, -3.1, -0.9, 0.4, 2.6, 3.9];
  const doorZPositions = [-2.0, 1.5, 4.8];

  for (const side of [-1, 1]) {
    const wx = side * (width / 2 + 0.055);
    for (const wz of windowZPositions) {
      addMesh(group, new THREE.BoxGeometry(0.05, 0.96, 1.08), trimMat, wx, bodyCenterY + 0.34, wz);
      addMesh(group, new THREE.BoxGeometry(0.06, 0.82, 0.94), glassMat, wx, bodyCenterY + 0.34, wz);
    }
    for (const dz of doorZPositions) {
      addMesh(group, new THREE.BoxGeometry(0.05, 2.02, 1.04), lowerMat, wx, baseBottomY + 1.12, dz);
      addMesh(group, new THREE.BoxGeometry(0.06, 1.96, 0.05), trimMat, wx, baseBottomY + 1.12, dz);
      for (const sub of [-0.25, 0.25]) {
        addMesh(group, new THREE.BoxGeometry(0.065, 0.82, 0.32), glassMat, wx, bodyCenterY + 0.34, dz + sub);
      }
    }
  }

  // Roof HVAC & Ribbed Walkways (player runs on top of these!)
  const roofY = baseBottomY + bodyH + 0.16;
  for (const zOff of [-3.6, 0, 3.6]) {
    addMesh(group, createBeveledBody(1.34, 0.18, 1.80, 0.06), trimMat, 0, roofY + 0.05, zOff);
  }

  // Underframe Bogie Trucks & Steel Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.30, 0.30, 0.16, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const bogieZ of [-3.9, 3.9]) {
    addMesh(group, new THREE.BoxGeometry(1.86, 0.26, 2.2), trimMat, 0, 0.36, bogieZ);
    for (const axleOff of [-0.72, 0.72]) {
      for (const side of [-1, 1]) {
        const w = addMesh(group, wheelGeo, roofMat, side * 0.76, 0.30, bogieZ + axleOff);
        w.name = 'TrainWheel';
      }
    }
  }

  return group;
}

/**
 * Bright Gold Stylized Star Coin (Matching Subway Surfers Reference #1, #2, #5!)
 */
export function buildCoinModel() {
  const group = new THREE.Group();
  group.name = 'Coin';

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd230,
    roughness: 0.22,
    metalness: 0.65,
    emissive: 0xb45309,
    emissiveIntensity: 0.35
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xffe875,
    roughness: 0.18,
    metalness: 0.75,
    emissive: 0xd97706,
    emissiveIntensity: 0.4
  });

  const disc = new THREE.CylinderGeometry(0.46, 0.46, 0.12, 26);
  disc.rotateX(Math.PI / 2);
  addMesh(group, disc, goldMat);

  const rim = new THREE.TorusGeometry(0.45, 0.065, 10, 26);
  addMesh(group, rim, rimMat);

  // 5-Pointed Raised Star on both faces
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 0.28 : 0.13;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(x, y);
    else starShape.lineTo(x, y);
  }
  starShape.closePath();

  const starGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.015,
    bevelThickness: 0.015
  });
  starGeo.translate(0, 0, -0.08);
  addMesh(group, starGeo, rimMat);

  return group;
}

export function buildPowerUpModel(type) {
  const group = new THREE.Group();
  group.name = `PowerUp_${type}`;

  const glowMat = (color) =>
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.35
    });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.22, metalness: 0.8 });

  if (type === 'magnet') {
    const redMat = glowMat(0xff2e54);
    const blueMat = glowMat(0x2563eb);
    const arch = new THREE.TorusGeometry(0.32, 0.10, 12, 24, Math.PI);
    addMesh(group, arch, redMat, 0, 0.05, 0);
    for (const side of [-1, 1]) {
      addMesh(group, new THREE.CylinderGeometry(0.10, 0.10, 0.28, 14), side === -1 ? redMat : blueMat, side * 0.32, -0.09, 0);
      addMesh(group, new THREE.CylinderGeometry(0.105, 0.105, 0.12, 14), metalMat, side * 0.32, -0.26, 0);
    }
  } else if (type === 'jetpack') {
    const orangeMat = glowMat(0xff6b2b);
    const flameMat = glowMat(0x38bdf8);
    for (const side of [-1, 1]) {
      addMesh(group, new THREE.CapsuleGeometry(0.12, 0.42, 6, 14), orangeMat, side * 0.15, 0.04, 0);
      addMesh(group, new THREE.ConeGeometry(0.10, 0.16, 12, 1, true), metalMat, side * 0.15, -0.24, 0);
      const exhaust = new THREE.ConeGeometry(0.075, 0.24, 10);
      exhaust.rotateX(Math.PI);
      addMesh(group, exhaust, flameMat, side * 0.15, -0.38, 0);
    }
    addMesh(group, new THREE.BoxGeometry(0.32, 0.22, 0.16), metalMat, 0, 0.08, 0);
  } else if (type === 'superjump') {
    const greenMat = glowMat(0x10b981);
    const soleMat = glowMat(0x34d399);
    for (const side of [-1, 1]) {
      const coil = new THREE.TorusGeometry(0.13, 0.032, 8, 18);
      coil.rotateX(Math.PI / 2);
      addMesh(group, coil, metalMat, side * 0.16, -0.16, 0);
      addMesh(group, coil, metalMat, side * 0.16, -0.05, 0);
      addMesh(group, createBeveledBody(0.19, 0.24, 0.32, 0.05), greenMat, side * 0.16, 0.12, 0);
      addMesh(group, new THREE.BoxGeometry(0.22, 0.06, 0.35), soleMat, side * 0.16, -0.24, 0);
    }
  } else if (type === 'multiplier') {
    const purpleMat = glowMat(0xa855f7);
    const coreMat = glowMat(0xfde047);
    addMesh(group, new THREE.TorusGeometry(0.38, 0.065, 10, 24), purpleMat);
    addMesh(group, new THREE.OctahedronGeometry(0.26, 1), coreMat);
    const cross1 = new THREE.CapsuleGeometry(0.055, 0.34, 4, 8);
    addMesh(group, cross1, metalMat, 0, 0, 0, 0, 0, Math.PI / 4);
    addMesh(group, cross1, metalMat, 0, 0, 0, 0, 0, -Math.PI / 4);
  } else if (type === 'coinboost') {
    const goldMat = glowMat(0xf59e0b);
    const gemMat = glowMat(0xfef08a);
    for (let i = -1; i <= 1; i++) {
      const c = new THREE.CylinderGeometry(0.28, 0.28, 0.08, 20);
      c.rotateX(Math.PI / 2);
      addMesh(group, c, goldMat, i * 0.08, i * 0.08, i * 0.11);
    }
    addMesh(group, new THREE.ConeGeometry(0.18, 0.24, 4), gemMat, 0, 0.36, 0);
  } else if (type === 'shield') {
    const cyanMat = glowMat(0x06b6d4);
    const shieldGeo = new THREE.CylinderGeometry(0.40, 0.30, 0.10, 6);
    shieldGeo.rotateX(Math.PI / 2);
    addMesh(group, shieldGeo, cyanMat);
    addMesh(group, new THREE.TorusGeometry(0.38, 0.045, 8, 6), metalMat);
    const boss = new THREE.SphereGeometry(0.13, 12, 10);
    boss.scale(1, 1, 0.5);
    addMesh(group, boss, metalMat, 0, 0, 0.06);
  }

  return group;
}
