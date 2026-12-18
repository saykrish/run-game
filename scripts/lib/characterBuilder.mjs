import * as THREE from 'three';

/**
 * Bone index constants matching createHumanoidSkeleton()
 * Total stylized character height: ~1.64m
 */
export const BONES = {
  Hips: 0,
  Spine: 1,
  Chest: 2,
  Neck: 3,
  Head: 4,
  LeftShoulder: 5,
  LeftUpperArm: 6,
  LeftForeArm: 7,
  LeftHand: 8,
  RightShoulder: 9,
  RightUpperArm: 10,
  RightForeArm: 11,
  RightHand: 12,
  LeftUpLeg: 13,
  LeftLeg: 14,
  LeftFoot: 15,
  RightUpLeg: 16,
  RightLeg: 17,
  RightFoot: 18
};

export function createHumanoidSkeleton() {
  const b = (name, x, y, z, parent) => {
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    if (parent) parent.add(bone);
    return bone;
  };

  const Hips = b('Hips', 0, 0.80, 0, null);
  const Spine = b('Spine', 0, 0.14, 0, Hips);
  const Chest = b('Chest', 0, 0.21, 0, Spine);
  const Neck = b('Neck', 0, 0.17, 0, Chest);
  const Head = b('Head', 0, 0.08, 0, Neck);

  const LeftShoulder = b('LeftShoulder', -0.10, 0.12, 0, Chest);
  const LeftUpperArm = b('LeftUpperArm', -0.095, 0, 0, LeftShoulder);
  const LeftForeArm = b('LeftForeArm', 0, -0.22, 0, LeftUpperArm);
  const LeftHand = b('LeftHand', 0, -0.20, 0, LeftForeArm);

  const RightShoulder = b('RightShoulder', 0.10, 0.12, 0, Chest);
  const RightUpperArm = b('RightUpperArm', 0.095, 0, 0, RightShoulder);
  const RightForeArm = b('RightForeArm', 0, -0.22, 0, RightUpperArm);
  const RightHand = b('RightHand', 0, -0.20, 0, RightForeArm);

  const LeftUpLeg = b('LeftUpLeg', -0.095, -0.02, 0, Hips);
  const LeftLeg = b('LeftLeg', 0, -0.32, 0, LeftUpLeg);
  const LeftFoot = b('LeftFoot', 0, -0.32, 0, LeftLeg);

  const RightUpLeg = b('RightUpLeg', 0.095, -0.02, 0, Hips);
  const RightLeg = b('RightLeg', 0, -0.32, 0, RightUpLeg);
  const RightFoot = b('RightFoot', 0, -0.32, 0, RightLeg);

  const bones = [
    Hips, Spine, Chest, Neck, Head,
    LeftShoulder, LeftUpperArm, LeftForeArm, LeftHand,
    RightShoulder, RightUpperArm, RightForeArm, RightHand,
    LeftUpLeg, LeftLeg, LeftFoot,
    RightUpLeg, RightLeg, RightFoot
  ];

  Hips.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  return { rootBone: Hips, bones, skeleton };
}

/**
 * Smooth superellipse lofting with optional frontal planar/cylindrical UV mapping
 */
function createLoftedGeometry(rings, radialSegs = 22, capStart = true, capEnd = true, uvMode = 'cyl') {
  const positions = [];
  const uvs = [];
  const indices = [];
  const vertWeights = [];

  const ringCount = rings.length;
  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const [cx, cy, cz] = ring.pos;
    const rx = ring.rx;
    const rz = ring.rz;
    const pow = ring.power ?? 2.0;
    const tiltX = ring.tiltX ?? 0;
    const tiltZ = ring.tiltZ ?? 0;
    const cAmp = ring.creaseAmp ?? 0;
    const cFreq = ring.creaseFreq ?? 6;
    const cPhase = ring.creasePhase ?? 0;
    const frontScale = ring.frontScale ?? 1;
    const backScale = ring.backScale ?? 1;
    const vCoord = r / Math.max(1, ringCount - 1);

    const cosTX = Math.cos(tiltX);
    const sinTX = Math.sin(tiltX);
    const cosTZ = Math.cos(tiltZ);
    const sinTZ = Math.sin(tiltZ);

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const theta = u * Math.PI * 2;
      const ct = Math.cos(theta);
      const st = Math.sin(theta);
      const signC = Math.sign(ct);
      const signS = Math.sign(st);

      const crease = 1 + cAmp * Math.sin(theta * cFreq + cPhase);
      let lx = signC * Math.pow(Math.abs(ct), 2 / pow) * rx * crease;
      let lz = signS * Math.pow(Math.abs(st), 2 / pow) * rz * crease;
      if (lz < 0) lz *= frontScale;
      else lz *= backScale;

      let ly = 0;
      if (tiltX !== 0) {
        const ny = ly * cosTX - lz * sinTX;
        const nz = ly * sinTX + lz * cosTX;
        ly = ny;
        lz = nz;
      }
      if (tiltZ !== 0) {
        const nx = lx * cosTZ - ly * sinTZ;
        const ny = lx * sinTZ + ly * cosTZ;
        lx = nx;
        ly = ny;
      }

      positions.push(cx + lx, cy + ly, cz + lz);
      if (uvMode === 'face') {
        // Only front hemisphere (-Z) maps across face features; back hemisphere stays on clean skin edge
        const faceU = lz < 0 ? 0.5 + Math.atan2(lx, -lz) / Math.PI : 0.02;
        uvs.push(THREE.MathUtils.clamp(faceU, 0.01, 0.99), vCoord);
      } else {
        uvs.push(u, vCoord);
      }

      const wB = ring.blend ?? 0;
      const bA = ring.boneA ?? 0;
      const bB = ring.boneB ?? bA;
      vertWeights.push([bA, bB, 0, 0, 1 - wB, wB, 0, 0]);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * stride + s;
      const b = a + 1;
      const c = (r + 1) * stride + s;
      const d = c + 1;
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  if (capStart) {
    const first = rings[0];
    const centerIdx = positions.length / 3;
    positions.push(first.pos[0], first.pos[1], first.pos[2]);
    uvs.push(0.5, 0);
    const wB = first.blend ?? 0;
    const bA = first.boneA ?? 0;
    const bB = first.boneB ?? bA;
    vertWeights.push([bA, bB, 0, 0, 1 - wB, wB, 0, 0]);
    for (let s = 0; s < radialSegs; s++) indices.push(centerIdx, s, s + 1);
  }

  if (capEnd) {
    const last = rings[ringCount - 1];
    const centerIdx = positions.length / 3;
    positions.push(last.pos[0], last.pos[1], last.pos[2]);
    uvs.push(0.5, 1);
    const wB = last.blend ?? 0;
    const bA = last.boneA ?? 0;
    const bB = last.boneB ?? bA;
    vertWeights.push([bA, bB, 0, 0, 1 - wB, wB, 0, 0]);
    const base = (ringCount - 1) * stride;
    for (let s = 0; s < radialSegs; s++) indices.push(centerIdx, base + s + 1, base + s);
  }

  const rawGeo = new THREE.BufferGeometry();
  rawGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rawGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  rawGeo.setIndex(indices);
  rawGeo.computeVertexNormals();
  const rawNorm = rawGeo.attributes.normal;

  const nonIdxPos = [];
  const nonIdxNorm = [];
  const nonIdxUv = [];
  const nonIdxSkinI = [];
  const nonIdxSkinW = [];
  for (let i = 0; i < indices.length; i++) {
    const vi = indices[i];
    nonIdxPos.push(positions[vi * 3], positions[vi * 3 + 1], positions[vi * 3 + 2]);
    nonIdxNorm.push(rawNorm.getX(vi), rawNorm.getY(vi), rawNorm.getZ(vi));
    nonIdxUv.push(uvs[vi * 2], uvs[vi * 2 + 1]);
    const w = vertWeights[vi];
    nonIdxSkinI.push(w[0], w[1], w[2], w[3]);
    nonIdxSkinW.push(w[4], w[5], w[6], w[7]);
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nonIdxPos), 3));
  out.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nonIdxNorm), 3));
  out.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nonIdxUv), 2));
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(nonIdxSkinI), 4));
  out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(nonIdxSkinW), 4));
  return out;
}

function partFromGeo(geo, weights) {
  return { geometry: geo.clone(), weights };
}

function makeFixedWeight(boneIdx) {
  return [boneIdx, 0, 0, 0, 1, 0, 0, 0];
}

function makeYBlendWeight(y0, y1, bone0, bone1) {
  return (x, y) => {
    const t = THREE.MathUtils.clamp((y - y0) / (y1 - y0 || 0.001), 0, 1);
    return [bone0, bone1, 0, 0, 1 - t, t, 0, 0];
  };
}

function mergeAnySkinnedParts(parts) {
  let totalVerts = 0;
  const prepared = parts.map((p) => {
    const g = p.rawSkinned || (p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone());
    if (!g.attributes.normal) g.computeVertexNormals();
    const count = g.attributes.position.count;
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    totalVerts += count;
    return { geo: g, weights: p.weights, hasPre: !!p.rawSkinned, count };
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const skinIndices = new Uint16Array(totalVerts * 4);
  const skinWeights = new Float32Array(totalVerts * 4);

  let offset = 0;
  for (const item of prepared) {
    const pos = item.geo.attributes.position;
    const norm = item.geo.attributes.normal;
    const uv = item.geo.attributes.uv;
    const sIdx = item.hasPre ? item.geo.attributes.skinIndex : null;
    const sWgt = item.hasPre ? item.geo.attributes.skinWeight : null;

    for (let i = 0; i < item.count; i++) {
      const v = offset + i;
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      positions[v * 3] = x;
      positions[v * 3 + 1] = y;
      positions[v * 3 + 2] = z;

      normals[v * 3] = norm.getX(i);
      normals[v * 3 + 1] = norm.getY(i);
      normals[v * 3 + 2] = norm.getZ(i);

      uvs[v * 2] = uv.getX(i);
      uvs[v * 2 + 1] = uv.getY(i);

      if (item.hasPre) {
        skinIndices[v * 4] = sIdx.getX(i);
        skinIndices[v * 4 + 1] = sIdx.getY(i);
        skinIndices[v * 4 + 2] = sIdx.getZ(i);
        skinIndices[v * 4 + 3] = sIdx.getW(i);
        skinWeights[v * 4] = sWgt.getX(i);
        skinWeights[v * 4 + 1] = sWgt.getY(i);
        skinWeights[v * 4 + 2] = sWgt.getZ(i);
        skinWeights[v * 4 + 3] = sWgt.getW(i);
      } else {
        const w = typeof item.weights === 'function' ? item.weights(x, y, z) : item.weights;
        const sum = w[4] + w[5] + w[6] + w[7] || 1;
        skinIndices[v * 4] = w[0];
        skinIndices[v * 4 + 1] = w[1];
        skinIndices[v * 4 + 2] = w[2];
        skinIndices[v * 4 + 3] = w[3];
        skinWeights[v * 4] = w[4] / sum;
        skinWeights[v * 4 + 1] = w[5] / sum;
        skinWeights[v * 4 + 2] = w[6] / sum;
        skinWeights[v * 4 + 3] = w[7] / sum;
      }
    }
    offset += item.count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  out.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return out;
}

/**
 * Stylized Subway-Surfers-Grade Character Builder (~1.64m height, expressive head,
 * layered hoodie/vest, chunky rolled cuffs, oversized detailed sneakers, clean hands)
 */
export function buildCharacterModel(spec) {
  const group = new THREE.Group();
  group.name = `Character_${spec.id}`;
  const { rootBone, bones, skeleton } = createHumanoidSkeleton();
  group.add(rootBone);

  const skinParts = [];
  const headFaceParts = [];
  const topParts = [];
  const vestParts = [];
  const bottomParts = [];
  const shoeUpperParts = [];
  const shoeSoleParts = [];
  const hairParts = [];
  const backpackParts = [];
  const hatParts = [];

  // =========================================================
  // 1. STYLIZED HEAD & NECK (Clean frontal UV map for Face!)
  // =========================================================
  const neckLoft = createLoftedGeometry([
    { pos: [0, 1.28, 0.005], rx: 0.058, rz: 0.056, boneA: BONES.Chest, boneB: BONES.Neck, blend: 0.35 },
    { pos: [0, 1.33, 0.002], rx: 0.052, rz: 0.052, boneA: BONES.Neck, boneB: BONES.Head, blend: 0.35 },
    { pos: [0, 1.38, -0.004], rx: 0.056, rz: 0.058, boneA: BONES.Head }
  ], 18, true, false);
  skinParts.push({ geometry: neckLoft, rawSkinned: neckLoft });

  // Expressive Cartoon-Stylized Head (y = 1.33 .. 1.62, full friendly cheeks & chin!)
  const headLoft = createLoftedGeometry([
    { pos: [0, 1.335, -0.024], rx: 0.052, rz: 0.052, power: 2.3, boneA: BONES.Head },
    { pos: [0, 1.368, -0.014], rx: 0.104, rz: 0.110, frontScale: 1.12, backScale: 0.90, power: 2.3, boneA: BONES.Head },
    { pos: [0, 1.425, -0.006], rx: 0.130, rz: 0.136, frontScale: 1.06, backScale: 0.98, power: 2.1, boneA: BONES.Head },
    { pos: [0, 1.490, -0.002], rx: 0.134, rz: 0.142, power: 2.0, boneA: BONES.Head },
    { pos: [0, 1.555, 0.004], rx: 0.122, rz: 0.132, power: 2.0, boneA: BONES.Head },
    { pos: [0, 1.602, 0.006], rx: 0.088, rz: 0.098, power: 2.0, boneA: BONES.Head },
    { pos: [0, 1.630, 0.006], rx: 0.042, rz: 0.048, power: 2.0, boneA: BONES.Head }
  ], 28, true, true, 'face');
  headFaceParts.push({ geometry: headLoft, rawSkinned: headLoft });

  // Cute stylized sculpted nose
  const noseGeo = new THREE.SphereGeometry(0.022, 12, 10);
  noseGeo.scale(1.05, 0.95, 1.15);
  noseGeo.translate(0, 1.452, -0.142);
  skinParts.push(partFromGeo(noseGeo, makeFixedWeight(BONES.Head)));

  // Sculpted Ears
  for (const side of [-1, 1]) {
    const earGeo = new THREE.SphereGeometry(0.026, 10, 10);
    earGeo.scale(0.48, 1.22, 0.80);
    earGeo.rotateZ(side * -0.16);
    earGeo.translate(side * 0.132, 1.462, 0.008);
    skinParts.push(partFromGeo(earGeo, makeFixedWeight(BONES.Head)));
  }

  // =========================================================
  // 2. HAIRSTYLE & HEADWEAR
  // =========================================================
  buildStylizedHairAndCap(spec, hairParts, hatParts);

  // =========================================================
  // 3. TORSO — COZY HOODIE + LAYERED VEST / JACKET + HOOD
  // =========================================================
  // Inner hoodie torso (y = 0.78 .. 1.31)
  const torsoLoft = createLoftedGeometry([
    { pos: [0, 0.77, 0.002], rx: 0.155, rz: 0.108, power: 2.3, boneA: BONES.Hips, boneB: BONES.Spine, blend: 0.2 },
    { pos: [0, 0.84, 0.002], rx: 0.168, rz: 0.118, power: 2.3, boneA: BONES.Hips, boneB: BONES.Spine, blend: 0.6 },
    { pos: [0, 0.95, 0.0], rx: 0.162, rz: 0.114, power: 2.3, creaseAmp: 0.02, creaseFreq: 6, boneA: BONES.Spine, boneB: BONES.Chest, blend: 0.3 },
    { pos: [0, 1.07, -0.003], rx: 0.172, rz: 0.120, frontScale: 1.06, power: 2.3, boneA: BONES.Spine, boneB: BONES.Chest, blend: 0.75 },
    { pos: [0, 1.19, -0.002], rx: 0.184, rz: 0.116, power: 2.3, boneA: BONES.Chest },
    { pos: [0, 1.27, 0.002], rx: 0.160, rz: 0.100, power: 2.2, boneA: BONES.Chest, boneB: BONES.Neck, blend: 0.15 },
    { pos: [0, 1.32, 0.004], rx: 0.088, rz: 0.082, power: 2.0, boneA: BONES.Chest, boneB: BONES.Neck, blend: 0.4 }
  ], 26, true, true);
  topParts.push({ geometry: torsoLoft, rawSkinned: torsoLoft });

  // Outer Layered Denim/Streetwear Vest (clean 22mm clearance outside inner hoodie — zero z-fighting!)
  if (spec.hasVest) {
    const vestLoft = createLoftedGeometry([
      { pos: [0, 0.85, 0.004], rx: 0.190, rz: 0.138, frontScale: 1.06, power: 2.4, boneA: BONES.Spine, boneB: BONES.Chest, blend: 0.25 },
      { pos: [0, 0.96, 0.002], rx: 0.186, rz: 0.136, frontScale: 1.06, power: 2.4, boneA: BONES.Spine, boneB: BONES.Chest, blend: 0.65 },
      { pos: [0, 1.08, 0.000], rx: 0.194, rz: 0.142, frontScale: 1.08, power: 2.4, boneA: BONES.Chest },
      { pos: [0, 1.20, 0.000], rx: 0.204, rz: 0.138, frontScale: 1.06, power: 2.4, boneA: BONES.Chest },
      { pos: [0, 1.27, 0.003], rx: 0.178, rz: 0.120, frontScale: 1.04, power: 2.3, boneA: BONES.Chest }
    ], 26, true, true);
    vestParts.push({ geometry: vestLoft, rawSkinned: vestLoft });
  }

  // Sculpted Cozy Draped Hood behind head/neck (signature Subway-Surfers silhouette!)
  const hoodLoft = createLoftedGeometry([
    { pos: [0, 1.26, 0.045], rx: 0.135, rz: 0.085, tiltX: 0.35, power: 2.2, boneA: BONES.Chest },
    { pos: [0, 1.34, 0.070], rx: 0.145, rz: 0.095, tiltX: 0.28, creaseAmp: 0.03, creaseFreq: 5, boneA: BONES.Chest, boneB: BONES.Head, blend: 0.35 },
    { pos: [0, 1.44, 0.068], rx: 0.140, rz: 0.098, tiltX: 0.15, boneA: BONES.Head, boneB: BONES.Chest, blend: 0.3 },
    { pos: [0, 1.54, 0.052], rx: 0.122, rz: 0.088, boneA: BONES.Head },
    { pos: [0, 1.60, 0.032], rx: 0.085, rz: 0.065, boneA: BONES.Head }
  ], 20, true, true);
  if (spec.hoodUp) {
    topParts.push({ geometry: hoodLoft, rawSkinned: hoodLoft });
  } else {
    // Relaxed collar hood resting neatly behind shoulders
    const downHood = createLoftedGeometry([
      { pos: [0, 1.22, 0.088], rx: 0.138, rz: 0.068, tiltX: 0.55, boneA: BONES.Chest },
      { pos: [0, 1.29, 0.105], rx: 0.144, rz: 0.072, tiltX: 0.45, creaseAmp: 0.04, creaseFreq: 5, boneA: BONES.Chest },
      { pos: [0, 1.35, 0.075], rx: 0.118, rz: 0.055, tiltX: 0.25, boneA: BONES.Chest, boneB: BONES.Neck, blend: 0.4 }
    ], 18, true, true);
    topParts.push({ geometry: downHood, rawSkinned: downHood });
  }

  // Hoodie front drawstrings (clean subtle fabric cords)
  for (const side of [-1, 1]) {
    const cord = new THREE.CapsuleGeometry(0.006, 0.12, 4, 6);
    cord.rotateZ(side * 0.08);
    cord.rotateX(-0.14);
    cord.translate(side * 0.034, 1.19, -0.124);
    vestParts.push(partFromGeo(cord, makeFixedWeight(BONES.Chest)));
  }

  // =========================================================
  // 4. ARMS, SLEEVE CUFFS & NATURAL RELAXED HANDS
  // =========================================================
  for (const isLeft of [true, false]) {
    const s = isLeft ? -1 : 1;
    const bSh = isLeft ? BONES.LeftShoulder : BONES.RightShoulder;
    const bUp = isLeft ? BONES.LeftUpperArm : BONES.RightUpperArm;
    const bLo = isLeft ? BONES.LeftForeArm : BONES.RightForeArm;
    const bHa = isLeft ? BONES.LeftHand : BONES.RightHand;

    const sx = s * 0.195;
    const armTarget = spec.sleeveless ? skinParts : topParts;
    const rArm = spec.sleeveless ? 0.044 : 0.058;

    const armLoft = createLoftedGeometry([
      { pos: [s * 0.155, 1.26, 0.002], rx: rArm * 1.15, rz: rArm * 1.15, tiltZ: s * 0.45, boneA: bSh, boneB: bUp, blend: 0.45 },
      { pos: [sx, 1.22, 0.002], rx: rArm * 1.05, rz: rArm * 1.05, creaseAmp: 0.025, creaseFreq: 5, boneA: bUp },
      { pos: [sx, 1.12, 0.002], rx: rArm * 0.94, rz: rArm * 0.94, boneA: bUp },
      { pos: [sx, 1.03, 0.003], rx: rArm * 0.88, rz: rArm * 0.88, boneA: bUp, boneB: bLo, blend: 0.48 },
      { pos: [sx, 0.96, 0.0], rx: rArm * 0.92, rz: rArm * 0.92, creaseAmp: 0.03, creaseFreq: 5, boneA: bLo },
      { pos: [sx, 0.87, -0.003], rx: rArm * 0.78, rz: rArm * 0.78, boneA: bLo },
      { pos: [sx, 0.835, -0.004], rx: 0.035, rz: 0.035, boneA: bLo, boneB: bHa, blend: 0.35 }
    ], 16, true, true);
    armTarget.push({ geometry: armLoft, rawSkinned: armLoft });

    // Stylized Palm + Slightly Curled Relaxed Fingers + Thumb
    const palmLoft = createLoftedGeometry([
      { pos: [sx, 0.83, -0.004], rx: 0.022, rz: 0.034, boneA: bHa },
      { pos: [sx, 0.785, -0.006], rx: 0.020, rz: 0.040, power: 2.3, boneA: bHa },
      { pos: [sx, 0.745, -0.006], rx: 0.016, rz: 0.038, power: 2.3, boneA: bHa }
    ], 14, true, true);
    skinParts.push({ geometry: palmLoft, rawSkinned: palmLoft });

    const fingerSpecs = [
      { zOff: -0.026, len: 0.056, rad: 0.0095 },
      { zOff: -0.008, len: 0.062, rad: 0.010 },
      { zOff: 0.010, len: 0.056, rad: 0.0095 },
      { zOff: 0.026, len: 0.045, rad: 0.0085 }
    ];
    for (const f of fingerSpecs) {
      const fg = new THREE.CapsuleGeometry(f.rad, f.len, 4, 8);
      fg.rotateZ(s * -0.18); // relaxed inward curl toward body
      fg.translate(sx - s * 0.008, 0.742 - f.len * 0.45, -0.006 + f.zOff);
      skinParts.push(partFromGeo(fg, makeFixedWeight(bHa)));
    }
    const thumb = new THREE.CapsuleGeometry(0.010, 0.038, 4, 8);
    thumb.rotateX(-0.55);
    thumb.rotateZ(s * -0.28);
    thumb.translate(sx - s * 0.016, 0.78, -0.040);
    skinParts.push(partFromGeo(thumb, makeFixedWeight(bHa)));
  }

  // =========================================================
  // 5. STYLIZED LEGS, ROLLED CUFFS & CHUNKY SNEAKERS
  // =========================================================
  for (const isLeft of [true, false]) {
    const s = isLeft ? -1 : 1;
    const bUp = isLeft ? BONES.LeftUpLeg : BONES.RightUpLeg;
    const bLo = isLeft ? BONES.LeftLeg : BONES.RightLeg;
    const bFo = isLeft ? BONES.LeftFoot : BONES.RightFoot;
    const lx = s * 0.095;

    // Tapered stylized street trousers + chunky rolled cuff above sneakers!
    const legLoft = createLoftedGeometry([
      { pos: [lx, 0.79, 0.002], rx: 0.088, rz: 0.094, power: 2.2, boneA: BONES.Hips, boneB: bUp, blend: 0.6 },
      { pos: [lx, 0.68, 0.0], rx: 0.076, rz: 0.080, boneA: bUp },
      { pos: [lx, 0.50, -0.002], rx: 0.064, rz: 0.068, boneA: bUp, boneB: bLo, blend: 0.45 },
      { pos: [lx, 0.36, 0.004], rx: 0.060, rz: 0.064, boneA: bLo },
      { pos: [lx, 0.24, 0.004], rx: 0.056, rz: 0.060, boneA: bLo },
      // Chunky rolled jeans cuff!
      { pos: [lx, 0.225, 0.002], rx: 0.072, rz: 0.078, power: 2.3, boneA: bLo, boneB: bFo, blend: 0.2 },
      { pos: [lx, 0.165, 0.002], rx: 0.070, rz: 0.076, power: 2.3, boneA: bLo, boneB: bFo, blend: 0.3 }
    ], 18, true, true);
    bottomParts.push({ geometry: legLoft, rawSkinned: legLoft });

    // Oversized Chunky Stylized Sneakers (White sculpted sole + colored upper + tongue + laces!)
    const soleLoft = createLoftedGeometry([
      { pos: [lx, 0.0, -0.036], rx: 0.070, rz: 0.148, power: 2.7, frontScale: 1.10, backScale: 0.90, boneA: bFo },
      { pos: [lx, 0.032, -0.034], rx: 0.074, rz: 0.152, power: 2.7, frontScale: 1.08, backScale: 0.92, boneA: bFo },
      { pos: [lx, 0.058, -0.030], rx: 0.068, rz: 0.144, power: 2.6, boneA: bFo }
    ], 20, true, true);
    shoeSoleParts.push({ geometry: soleLoft, rawSkinned: soleLoft });

    const upperLoft = createLoftedGeometry([
      { pos: [lx, 0.054, -0.028], rx: 0.068, rz: 0.142, power: 2.5, boneA: bFo },
      { pos: [lx, 0.102, -0.018], rx: 0.064, rz: 0.124, power: 2.4, boneA: bFo },
      { pos: [lx, 0.145, 0.006], rx: 0.060, rz: 0.078, power: 2.2, boneA: bFo },
      { pos: [lx, 0.175, 0.010], rx: 0.058, rz: 0.064, power: 2.1, boneA: bFo, boneB: bLo, blend: 0.2 }
    ], 20, true, true);
    shoeUpperParts.push({ geometry: upperLoft, rawSkinned: upperLoft });

    // Chunky Sneaker Tongue & Toe Cap Trim
    const tongue = new THREE.SphereGeometry(0.044, 10, 8);
    tongue.scale(1.05, 1.35, 0.45);
    tongue.rotateX(-0.45);
    tongue.translate(lx, 0.155, -0.044);
    shoeUpperParts.push(partFromGeo(tongue, makeFixedWeight(bFo)));

    const toeCap = new THREE.SphereGeometry(0.064, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
    toeCap.scale(1.0, 0.65, 1.15);
    toeCap.translate(lx, 0.055, -0.125);
    shoeSoleParts.push(partFromGeo(toeCap, makeFixedWeight(bFo)));

    // Thick Stylized Cross-Straps / Laces
    for (let k = 0; k < 2; k++) {
      const strap = new THREE.BoxGeometry(0.088, 0.026, 0.036);
      strap.rotateX(-0.35);
      strap.translate(lx, 0.112 + k * 0.026, -0.074 + k * 0.024);
      vestParts.push(partFromGeo(strap, makeFixedWeight(bFo)));
    }
  }

  // =========================================================
  // 6. STYLIZED STREET BACKPACK (Visible in gameplay chase cam!)
  // =========================================================
  const packLoft = createLoftedGeometry([
    { pos: [0, 0.94, 0.155], rx: 0.128, rz: 0.066, power: 2.7, boneA: BONES.Chest, boneB: BONES.Spine, blend: 0.25 },
    { pos: [0, 1.06, 0.168], rx: 0.138, rz: 0.076, power: 2.7, boneA: BONES.Chest },
    { pos: [0, 1.18, 0.162], rx: 0.126, rz: 0.070, power: 2.6, boneA: BONES.Chest },
    { pos: [0, 1.25, 0.140], rx: 0.098, rz: 0.050, power: 2.4, boneA: BONES.Chest }
  ], 18, true, true);
  backpackParts.push({ geometry: packLoft, rawSkinned: packLoft });

  const pouch = new THREE.SphereGeometry(0.095, 14, 10);
  pouch.scale(1.12, 0.88, 0.42);
  pouch.translate(0, 1.03, 0.228);
  backpackParts.push(partFromGeo(pouch, makeFixedWeight(BONES.Chest)));

  for (const side of [-1, 1]) {
    const strap = new THREE.TorusGeometry(0.092, 0.014, 8, 16, Math.PI * 1.1);
    strap.rotateY(Math.PI / 2);
    strap.rotateX(-0.2);
    strap.translate(side * 0.105, 1.14, 0.03);
    backpackParts.push(partFromGeo(strap, makeFixedWeight(BONES.Chest)));
  }

  // =========================================================
  // 7. ASSEMBLE NAMED SKINNED MESHES (Stylized Matte PBR!)
  // =========================================================
  const makeMat = (color, roughness = 0.68, metalness = 0.04) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const addSkinned = (name, parts, mat) => {
    if (!parts.length) return null;
    const merged = mergeAnySkinnedParts(parts);
    const sm = new THREE.SkinnedMesh(merged, mat);
    sm.name = name;
    sm.castShadow = true;
    sm.receiveShadow = true;
    sm.bind(skeleton, new THREE.Matrix4());
    group.add(sm);
    return sm;
  };

  addSkinned('SkinMesh', skinParts, makeMat(spec.colors.skin, 0.58, 0.02));
  addSkinned('HeadFaceMesh', headFaceParts, makeMat(0xffffff, 0.58, 0.02));
  addSkinned('TopMesh', topParts, makeMat(spec.colors.top, 0.78, 0.02));
  addSkinned('VestMesh', vestParts, makeMat(spec.colors.vest, 0.72, 0.06));
  addSkinned('BottomMesh', bottomParts, makeMat(spec.colors.bottom, 0.80, 0.02));
  addSkinned('ShoesMesh', shoeUpperParts, makeMat(spec.colors.shoes, 0.48, 0.08));
  addSkinned('ShoeSoleMesh', shoeSoleParts, makeMat(0xffffff, 0.62, 0.02));
  addSkinned('HairMesh', hairParts, makeMat(spec.colors.hair, 0.65, 0.04));
  addSkinned('HatMesh', hatParts, makeMat(spec.colors.hat, 0.60, 0.05));
  addSkinned('BackpackMesh', backpackParts, makeMat(spec.colors.backpack, 0.68, 0.08));

  return { group, skeleton, bones };
}

function buildStylizedHairAndCap(spec, hairParts, hatParts) {
  const bH = BONES.Head;

  // Side & back hair curls peeking under cap or full sculpted hair
  const hairBase = createLoftedGeometry([
    { pos: [0, 1.49, 0.020], rx: 0.136, rz: 0.145, frontScale: 0.85, backScale: 1.08, power: 2.0, boneA: bH },
    { pos: [0, 1.545, 0.015], rx: 0.134, rz: 0.144, power: 2.0, boneA: bH },
    { pos: [0, 1.600, 0.012], rx: 0.105, rz: 0.115, power: 2.0, boneA: bH },
    { pos: [0, 1.635, 0.010], rx: 0.055, rz: 0.062, power: 2.0, boneA: bH }
  ], 22, true, true);
  hairParts.push({ geometry: hairBase, rawSkinned: hairBase });

  if (spec.hairStyle === 'cap') {
    // Stylized Street Cap sitting snugly above eyebrows
    const crown = new THREE.SphereGeometry(0.144, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56);
    crown.scale(0.98, 0.90, 1.06);
    crown.rotateX(-0.14);
    crown.translate(0, 1.520, 0.006);
    hatParts.push(partFromGeo(crown, makeFixedWeight(bH)));

    const brim = new THREE.CylinderGeometry(0.128, 0.135, 0.016, 16, 1, false, -Math.PI * 0.36, Math.PI * 0.72);
    brim.rotateY(Math.PI);
    brim.rotateX(0.14);
    brim.translate(0, 1.508, -0.098);
    hatParts.push(partFromGeo(brim, makeFixedWeight(bH)));
  } else if (spec.hairStyle === 'ponytail') {
    const pony = createLoftedGeometry([
      { pos: [0, 1.56, 0.145], rx: 0.040, rz: 0.040, boneA: bH },
      { pos: [0, 1.50, 0.195], rx: 0.052, rz: 0.052, boneA: bH },
      { pos: [0, 1.40, 0.210], rx: 0.044, rz: 0.044, boneA: bH },
      { pos: [0, 1.30, 0.190], rx: 0.022, rz: 0.022, boneA: bH }
    ], 12, true, true);
    hairParts.push({ geometry: pony, rawSkinned: pony });
    // Visor on forehead
    const visor = new THREE.CylinderGeometry(0.136, 0.136, 0.042, 18, 1, true, -Math.PI * 0.36, Math.PI * 0.72);
    visor.rotateY(Math.PI);
    visor.translate(0, 1.535, -0.020);
    hatParts.push(partFromGeo(visor, makeFixedWeight(bH)));
  } else if (spec.hairStyle === 'mohawk' || spec.hairStyle === 'spiky') {
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.ConeGeometry(0.036, 0.11, 8);
      sp.rotateX(-0.35 + i * 0.18);
      sp.translate(0, 1.645 - i * 0.014, -0.055 + i * 0.042);
      hairParts.push(partFromGeo(sp, makeFixedWeight(bH)));
    }
  } else if (spec.hairStyle === 'hightop') {
    const top = createLoftedGeometry([
      { pos: [0, 1.58, 0.006], rx: 0.112, rz: 0.118, power: 2.5, boneA: bH },
      { pos: [0, 1.68, 0.008], rx: 0.118, rz: 0.124, power: 2.5, boneA: bH },
      { pos: [0, 1.73, 0.008], rx: 0.095, rz: 0.100, power: 2.4, boneA: bH }
    ], 18, true, true);
    hairParts.push({ geometry: top, rawSkinned: top });
  } else if (spec.hairStyle === 'goggles') {
    for (const side of [-1, 1]) {
      const lens = new THREE.CylinderGeometry(0.036, 0.036, 0.024, 14);
      lens.rotateX(Math.PI / 2);
      lens.translate(side * 0.048, 1.555, -0.135);
      hatParts.push(partFromGeo(lens, makeFixedWeight(bH)));
    }
  }
}

/**
 * 13 Smooth Keyframed Skeletal Animations
 */
export function createCharacterAnimations() {
  const qFromEuler = (x, y, z) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'));
    return [q.x, q.y, q.z, q.w];
  };

  const buildClip = (name, duration, boneTracks, posTracks = []) => {
    const tracks = [];
    for (const pt of posTracks) {
      tracks.push(new THREE.VectorKeyframeTrack(`${pt.bone}.position`, pt.times, pt.values));
    }
    for (const [boneName, keyframes] of Object.entries(boneTracks)) {
      const times = [];
      const values = [];
      for (const kf of keyframes) {
        times.push(kf[0]);
        const q = qFromEuler(kf[1], kf[2], kf[3]);
        values.push(q[0], q[1], q[2], q[3]);
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values));
    }
    return new THREE.AnimationClip(name, duration, tracks);
  };

  // 1. IDLE (2.0s bouncy athletic stance)
  const idle = buildClip('Idle', 2.0, {
    Hips: [[0, 0, 0.06, 0], [1.0, 0.02, -0.06, 0], [2.0, 0, 0.06, 0]],
    Spine: [[0, -0.04, 0, 0], [1.0, -0.08, 0, 0], [2.0, -0.04, 0, 0]],
    Chest: [[0, 0.02, -0.04, 0], [1.0, 0.05, 0.04, 0], [2.0, 0.02, -0.04, 0]],
    Head: [[0, 0.02, 0.05, 0], [1.0, -0.02, -0.05, 0], [2.0, 0.02, 0.05, 0]],
    LeftUpperArm: [[0, 0.08, 0, -0.22], [1.0, -0.06, 0, -0.26], [2.0, 0.08, 0, -0.22]],
    LeftForeArm: [[0, 0.45, 0, 0], [1.0, 0.55, 0, 0], [2.0, 0.45, 0, 0]],
    RightUpperArm: [[0, -0.06, 0, 0.22], [1.0, 0.08, 0, 0.26], [2.0, -0.06, 0, 0.22]],
    RightForeArm: [[0, 0.55, 0, 0], [1.0, 0.45, 0, 0], [2.0, 0.55, 0, 0]],
    LeftUpLeg: [[0, 0.10, 0, -0.05], [1.0, 0.14, 0, -0.05], [2.0, 0.10, 0, -0.05]],
    LeftLeg: [[0, -0.14, 0, 0], [1.0, -0.20, 0, 0], [2.0, -0.14, 0, 0]],
    RightUpLeg: [[0, -0.06, 0, 0.05], [1.0, -0.02, 0, 0.05], [2.0, -0.06, 0, 0.05]],
    RightLeg: [[0, -0.10, 0, 0], [1.0, -0.15, 0, 0], [2.0, -0.10, 0, 0]]
  }, [
    { bone: 'Hips', times: [0, 1.0, 2.0], values: [0, 0.79, 0, 0, 0.77, 0, 0, 0.79, 0] }
  ]);

  // 2. RUN (0.58s snappy energetic cartoon-parkour sprint cycle!)
  const T = 0.58;
  const run = buildClip('Run', T, {
    Hips: [
      [0, -0.06, 0.14, 0.04],
      [T * 0.25, -0.04, 0.0, -0.02],
      [T * 0.5, -0.06, -0.14, -0.04],
      [T * 0.75, -0.04, 0.0, 0.02],
      [T, -0.06, 0.14, 0.04]
    ],
    Spine: [
      [0, -0.14, -0.07, 0],
      [T * 0.25, -0.16, 0.0, 0],
      [T * 0.5, -0.14, 0.07, 0],
      [T * 0.75, -0.16, 0.0, 0],
      [T, -0.14, -0.07, 0]
    ],
    Chest: [
      [0, -0.08, -0.16, 0],
      [T * 0.25, -0.06, 0.0, 0],
      [T * 0.5, -0.08, 0.16, 0],
      [T * 0.75, -0.06, 0.0, 0],
      [T, -0.08, -0.16, 0]
    ],
    Head: [
      [0, 0.22, 0.08, 0],
      [T * 0.25, 0.20, 0.0, 0],
      [T * 0.5, 0.22, -0.08, 0],
      [T * 0.75, 0.20, 0.0, 0],
      [T, 0.22, 0.08, 0]
    ],
    LeftUpperArm: [
      [0, -0.95, 0, -0.22],
      [T * 0.25, 0.05, 0, -0.18],
      [T * 0.5, 1.02, 0, -0.16],
      [T * 0.75, 0.05, 0, -0.18],
      [T, -0.95, 0, -0.22]
    ],
    LeftForeArm: [
      [0, 1.45, 0, 0],
      [T * 0.25, 1.25, 0, 0],
      [T * 0.5, 1.65, 0, 0],
      [T * 0.75, 1.25, 0, 0],
      [T, 1.45, 0, 0]
    ],
    RightUpperArm: [
      [0, 1.02, 0, 0.16],
      [T * 0.25, 0.05, 0, 0.18],
      [T * 0.5, -0.95, 0, 0.22],
      [T * 0.75, 0.05, 0, 0.18],
      [T, 1.02, 0, 0.16]
    ],
    RightForeArm: [
      [0, 1.65, 0, 0],
      [T * 0.25, 1.25, 0, 0],
      [T * 0.5, 1.45, 0, 0],
      [T * 0.75, 1.25, 0, 0],
      [T, 1.65, 0, 0]
    ],
    LeftUpLeg: [
      [0, 1.12, 0, -0.04],
      [T * 0.25, 0.08, 0, -0.02],
      [T * 0.5, -0.92, 0, -0.04],
      [T * 0.75, 0.42, 0, -0.02],
      [T, 1.12, 0, -0.04]
    ],
    LeftLeg: [
      [0, -0.75, 0, 0],
      [T * 0.25, -0.25, 0, 0],
      [T * 0.5, -1.15, 0, 0],
      [T * 0.75, -1.55, 0, 0],
      [T, -0.75, 0, 0]
    ],
    LeftFoot: [
      [0, 0.25, 0, 0],
      [T * 0.25, 0.05, 0, 0],
      [T * 0.5, -0.45, 0, 0],
      [T * 0.75, 0.15, 0, 0],
      [T, 0.25, 0, 0]
    ],
    RightUpLeg: [
      [0, -0.92, 0, 0.04],
      [T * 0.25, 0.42, 0, 0.02],
      [T * 0.5, 1.12, 0, 0.04],
      [T * 0.75, 0.08, 0, 0.02],
      [T, -0.92, 0, 0.04]
    ],
    RightLeg: [
      [0, -1.15, 0, 0],
      [T * 0.25, -1.55, 0, 0],
      [T * 0.5, -0.75, 0, 0],
      [T * 0.75, -0.25, 0, 0],
      [T, -1.15, 0, 0]
    ],
    RightFoot: [
      [0, -0.45, 0, 0],
      [T * 0.25, 0.15, 0, 0],
      [T * 0.5, 0.25, 0, 0],
      [T * 0.75, 0.05, 0, 0],
      [T, -0.45, 0, 0]
    ]
  }, [
    {
      bone: 'Hips',
      times: [0, T * 0.125, T * 0.25, T * 0.375, T * 0.5, T * 0.625, T * 0.75, T * 0.875, T],
      values: [
        0, 0.78, 0,
        0, 0.83, 0,
        0, 0.74, 0,
        0, 0.80, 0,
        0, 0.78, 0,
        0, 0.83, 0,
        0, 0.74, 0,
        0, 0.80, 0,
        0, 0.78, 0
      ]
    }
  ]);

  // 3. JUMP START (0.16s crouch anticipation -> explosive takeoff)
  const jumpStart = buildClip('JumpStart', 0.16, {
    Hips: [[0, -0.20, 0, 0], [0.06, -0.28, 0, 0], [0.16, 0.06, 0, 0]],
    Spine: [[0, -0.25, 0, 0], [0.06, -0.32, 0, 0], [0.16, -0.05, 0, 0]],
    LeftUpperArm: [[0, -0.5, 0, -0.25], [0.16, 1.5, 0, -0.35]],
    RightUpperArm: [[0, -0.5, 0, 0.25], [0.16, 1.2, 0, 0.35]],
    LeftUpLeg: [[0, 0.9, 0, 0], [0.16, 1.15, 0, 0]],
    LeftLeg: [[0, -1.4, 0, 0], [0.16, -1.45, 0, 0]],
    RightUpLeg: [[0, 0.8, 0, 0], [0.16, 0.35, 0, 0]],
    RightLeg: [[0, -1.3, 0, 0], [0.16, -0.65, 0, 0]]
  }, [
    { bone: 'Hips', times: [0, 0.06, 0.16], values: [0, 0.66, 0, 0, 0.60, 0, 0, 0.82, 0] }
  ]);

  // 4. JUMP AIR (0.52s airborne dynamic tuck pose)
  const jumpAir = buildClip('JumpAir', 0.52, {
    Hips: [[0, 0.04, 0, 0], [0.26, -0.04, 0, 0], [0.52, -0.10, 0, 0]],
    Spine: [[0, -0.06, 0, 0], [0.52, -0.14, 0, 0]],
    Chest: [[0, 0.04, 0, 0], [0.52, -0.08, 0, 0]],
    Head: [[0, 0.06, 0, 0], [0.52, 0.16, 0, 0]],
    LeftUpperArm: [[0, 1.55, 0, -0.45], [0.26, 1.75, 0, -0.50], [0.52, 0.85, 0, -0.35]],
    LeftForeArm: [[0, 0.85, 0, 0], [0.52, 0.95, 0, 0]],
    RightUpperArm: [[0, 1.15, 0, 0.45], [0.26, 1.40, 0, 0.50], [0.52, 0.65, 0, 0.35]],
    RightForeArm: [[0, 0.95, 0, 0], [0.52, 1.05, 0, 0]],
    LeftUpLeg: [[0, 1.25, 0, 0], [0.26, 1.35, 0, 0], [0.52, 0.70, 0, 0]],
    LeftLeg: [[0, -1.65, 0, 0], [0.26, -1.75, 0, 0], [0.52, -0.60, 0, 0]],
    RightUpLeg: [[0, 0.45, 0, 0], [0.26, 0.70, 0, 0], [0.52, 0.25, 0, 0]],
    RightLeg: [[0, -0.80, 0, 0], [0.26, -1.10, 0, 0], [0.52, -0.45, 0, 0]]
  });

  // 5. LAND (0.28s impact absorb & spring)
  const land = buildClip('Land', 0.28, {
    Hips: [[0, -0.10, 0, 0], [0.10, -0.25, 0, 0], [0.28, -0.06, 0, 0]],
    Spine: [[0, -0.20, 0, 0], [0.10, -0.32, 0, 0], [0.28, -0.14, 0, 0]],
    Head: [[0, 0.22, 0, 0], [0.10, 0.36, 0, 0], [0.28, 0.18, 0, 0]],
    LeftUpperArm: [[0, 0.3, 0, -0.45], [0.10, -0.35, 0, -0.55], [0.28, -0.5, 0, -0.20]],
    RightUpperArm: [[0, 0.3, 0, 0.45], [0.10, -0.35, 0, 0.55], [0.28, 0.5, 0, 0.20]],
    LeftUpLeg: [[0, 0.80, 0, -0.08], [0.10, 1.08, 0, -0.10], [0.28, 0.65, 0, -0.03]],
    LeftLeg: [[0, -1.20, 0, 0], [0.10, -1.55, 0, 0], [0.28, -0.65, 0, 0]],
    RightUpLeg: [[0, 0.65, 0, 0.08], [0.10, 0.98, 0, 0.10], [0.28, -0.45, 0, 0.03]],
    RightLeg: [[0, -1.05, 0, 0], [0.10, -1.45, 0, 0], [0.28, -0.75, 0, 0]]
  }, [
    { bone: 'Hips', times: [0, 0.10, 0.28], values: [0, 0.72, 0, 0, 0.56, 0, 0, 0.78, 0] }
  ]);

  // 6. SLIDE (0.68s low parkour baseball slide)
  const slide = buildClip('Slide', 0.68, {
    Hips: [[0, 0.42, -0.18, 0], [0.14, 0.68, -0.25, 0], [0.54, 0.68, -0.25, 0], [0.68, 0.15, 0, 0]],
    Spine: [[0, 0.12, 0, 0], [0.14, 0.24, 0.12, 0], [0.54, 0.24, 0.12, 0], [0.68, -0.08, 0, 0]],
    Chest: [[0, 0.10, 0, 0], [0.14, 0.18, 0.15, 0], [0.54, 0.18, 0.15, 0], [0.68, -0.05, 0, 0]],
    Head: [[0, -0.25, 0.15, 0], [0.14, -0.45, 0.20, 0], [0.54, -0.45, 0.20, 0], [0.68, 0.12, 0, 0]],
    LeftUpperArm: [[0, -0.2, 0, -0.4], [0.14, -0.55, 0, -0.55], [0.54, -0.55, 0, -0.55], [0.68, 0.2, 0, -0.20]],
    LeftForeArm: [[0, 0.5, 0, 0], [0.14, 0.35, 0, 0], [0.54, 0.35, 0, 0], [0.68, 1.1, 0, 0]],
    RightUpperArm: [[0, 0.4, 0, 0.35], [0.14, 0.85, 0, 0.55], [0.54, 0.85, 0, 0.55], [0.68, -0.2, 0, 0.20]],
    RightForeArm: [[0, 0.8, 0, 0], [0.14, 0.95, 0, 0], [0.54, 0.95, 0, 0], [0.68, 1.1, 0, 0]],
    RightUpLeg: [[0, 0.5, 0, 0], [0.14, 0.95, 0, 0.08], [0.54, 0.95, 0, 0.08], [0.68, 0.3, 0, 0]],
    RightLeg: [[0, -0.3, 0, 0], [0.14, -0.12, 0, 0], [0.54, -0.12, 0, 0], [0.68, -0.5, 0, 0]],
    LeftUpLeg: [[0, 0.7, 0, -0.2], [0.14, 1.05, 0, -0.45], [0.54, 1.05, 0, -0.45], [0.68, 0.4, 0, 0]],
    LeftLeg: [[0, -1.3, 0, 0], [0.14, -1.95, 0, 0], [0.54, -1.95, 0, 0], [0.68, -0.7, 0, 0]]
  }, [
    { bone: 'Hips', times: [0, 0.14, 0.54, 0.68], values: [0, 0.56, 0, 0, 0.30, 0.05, 0, 0.30, 0.05, 0, 0.74, 0] }
  ]);

  // 7 & 8. LANE SWITCH LEFT / RIGHT (0.22s crisp lateral lean)
  const makeLaneClip = (name, dir) => buildClip(name, 0.22, {
    Hips: [[0, -0.06, 0, 0], [0.11, -0.06, dir * -0.22, dir * -0.24], [0.22, -0.06, 0, 0]],
    Spine: [[0, -0.12, 0, 0], [0.11, -0.14, dir * -0.12, dir * -0.14], [0.22, -0.12, 0, 0]],
    Chest: [[0, -0.06, 0, 0], [0.11, -0.08, dir * -0.10, dir * -0.08], [0.22, -0.06, 0, 0]],
    Head: [[0, 0.16, 0, 0], [0.11, 0.16, dir * -0.16, dir * 0.12], [0.22, 0.16, 0, 0]],
    LeftUpperArm: [[0, 0.2, 0, -0.22], [0.11, 0.35, 0, -0.55], [0.22, 0.2, 0, -0.22]],
    RightUpperArm: [[0, 0.2, 0, 0.22], [0.11, 0.35, 0, 0.55], [0.22, 0.2, 0, 0.22]],
    LeftUpLeg: [[0, 0.5, 0, 0], [0.11, 0.75, 0, dir * -0.25], [0.22, 0.5, 0, 0]],
    LeftLeg: [[0, -0.7, 0, 0], [0.11, -1.05, 0, 0], [0.22, -0.7, 0, 0]],
    RightUpLeg: [[0, -0.3, 0, 0], [0.11, 0.25, 0, dir * -0.25], [0.22, -0.3, 0, 0]],
    RightLeg: [[0, -0.6, 0, 0], [0.11, -0.95, 0, 0], [0.22, -0.6, 0, 0]]
  });
  const laneLeft = makeLaneClip('LaneLeft', -1);
  const laneRight = makeLaneClip('LaneRight', 1);

  // 9. STUMBLE & 10. RECOVER
  const stumble = buildClip('Stumble', 0.42, {
    Hips: [[0, -0.1, 0, 0], [0.16, -0.35, 0.25, 0.20], [0.42, -0.18, -0.14, -0.08]],
    Spine: [[0, -0.15, 0, 0], [0.16, -0.45, -0.2, 0.15], [0.42, -0.20, 0, 0]],
    Head: [[0, 0.2, 0, 0], [0.16, 0.40, 0.2, -0.2], [0.42, 0.20, 0, 0]],
    LeftUpperArm: [[0, 0.2, 0, -0.25], [0.16, 1.35, 0, -0.85], [0.42, -0.2, 0, -0.3]],
    RightUpperArm: [[0, 0.2, 0, 0.25], [0.16, -0.5, 0, 0.85], [0.42, 0.9, 0, 0.3]]
  }, [
    { bone: 'Hips', times: [0, 0.16, 0.42], values: [0, 0.76, 0, 0, 0.62, 0.08, 0, 0.72, 0] }
  ]);

  const recover = buildClip('Recover', 0.26, {
    Hips: [[0, -0.18, 0, 0], [0.26, -0.06, 0, 0]],
    Spine: [[0, -0.24, 0, 0], [0.26, -0.14, 0, 0]],
    LeftUpperArm: [[0, -0.2, 0, -0.3], [0.26, 0.5, 0, -0.2]],
    RightUpperArm: [[0, 0.6, 0, 0.3], [0.26, -0.5, 0, 0.2]]
  }, [
    { bone: 'Hips', times: [0, 0.26], values: [0, 0.72, 0, 0, 0.79, 0] }
  ]);

  // 11. CRASH (GameOver)
  const crash = buildClip('Crash', 0.80, {
    Hips: [[0, 0, 0, 0], [0.22, 0.35, 0.15, 0.10], [0.55, 0.75, 0.10, 0.18], [0.80, 0.85, 0.08, 0.20]],
    Spine: [[0, 0, 0, 0], [0.25, 0.25, 0, 0], [0.80, -0.35, 0, 0.1]],
    Chest: [[0, 0, 0, 0], [0.25, 0.2, 0, 0], [0.80, -0.25, 0, 0]],
    Head: [[0, 0, 0, 0], [0.25, 0.45, -0.2, 0], [0.80, -0.55, 0.15, 0.20]],
    LeftUpperArm: [[0, 0.3, 0, -0.4], [0.25, 0.8, 0, -0.9], [0.80, -0.15, 0, -0.55]],
    RightUpperArm: [[0, 0.3, 0, 0.4], [0.25, 0.9, 0, 0.85], [0.80, 0.25, 0, 0.65]],
    LeftUpLeg: [[0, 0.3, 0, 0], [0.80, 0.95, 0, -0.30]],
    LeftLeg: [[0, -0.4, 0, 0], [0.80, -0.95, 0, 0]],
    RightUpLeg: [[0, -0.1, 0, 0], [0.80, 0.70, 0, 0.28]],
    RightLeg: [[0, -0.3, 0, 0], [0.80, -0.75, 0, 0]]
  }, [
    { bone: 'Hips', times: [0, 0.22, 0.55, 0.80], values: [0, 0.79, 0, 0, 0.65, 0.18, 0, 0.28, 0.24, 0, 0.22, 0.28] }
  ]);

  // 12. VICTORY (Character Select confident friendly pose)
  const victory = buildClip('Victory', 1.6, {
    Hips: [[0, 0, 0.08, 0], [0.8, 0, -0.08, 0], [1.6, 0, 0.08, 0]],
    Spine: [[0, -0.04, 0, 0], [0.8, 0.02, 0, 0], [1.6, -0.04, 0, 0]],
    Chest: [[0, 0.04, -0.05, 0], [0.8, 0.08, 0.05, 0], [1.6, 0.04, -0.05, 0]],
    Head: [[0, 0.04, 0.06, 0], [0.8, -0.02, -0.06, 0], [1.6, 0.04, 0.06, 0]],
    RightUpperArm: [[0, 0.25, 0, 0.28], [0.45, 2.25, 0, 0.42], [0.8, 2.05, 0, 0.35], [1.15, 2.25, 0, 0.42], [1.6, 0.25, 0, 0.28]],
    RightForeArm: [[0, 0.55, 0, 0], [0.45, 0.95, 0, 0], [0.8, 1.35, 0, 0], [1.15, 0.95, 0, 0], [1.6, 0.55, 0, 0]],
    LeftUpperArm: [[0, 0.1, 0, -0.26], [0.8, -0.05, 0, -0.32], [1.6, 0.1, 0, -0.26]],
    LeftForeArm: [[0, 0.55, 0, 0], [0.8, 0.65, 0, 0], [1.6, 0.55, 0, 0]],
    LeftUpLeg: [[0, 0.12, 0, -0.06], [0.8, 0.16, 0, -0.06], [1.6, 0.12, 0, -0.06]],
    LeftLeg: [[0, -0.18, 0, 0], [0.8, -0.24, 0, 0], [1.6, -0.18, 0, 0]],
    RightUpLeg: [[0, -0.08, 0, 0.06], [0.8, -0.04, 0, 0.06], [1.6, -0.08, 0, 0.06]],
    RightLeg: [[0, -0.10, 0, 0], [0.8, -0.14, 0, 0], [1.6, -0.10, 0, 0]]
  }, [
    { bone: 'Hips', times: [0, 0.8, 1.6], values: [0, 0.79, 0, 0, 0.77, 0, 0, 0.79, 0] }
  ]);

  // 13. JETPACK FLY
  const jetpack = buildClip('Jetpack', 0.9, {
    Hips: [[0, -0.35, 0, 0.04], [0.45, -0.32, 0, -0.04], [0.9, -0.35, 0, 0.04]],
    Spine: [[0, -0.15, 0, 0], [0.45, -0.18, 0, 0], [0.9, -0.15, 0, 0]],
    Head: [[0, 0.42, 0, 0], [0.45, 0.45, 0, 0], [0.9, 0.42, 0, 0]],
    LeftUpperArm: [[0, -0.45, 0, -0.65], [0.45, -0.35, 0, -0.75], [0.9, -0.45, 0, -0.65]],
    RightUpperArm: [[0, -0.45, 0, 0.65], [0.45, -0.35, 0, 0.75], [0.9, -0.45, 0, 0.65]],
    LeftUpLeg: [[0, -0.2, 0, -0.06], [0.45, -0.35, 0, -0.08], [0.9, -0.2, 0, -0.06]],
    LeftLeg: [[0, -0.45, 0, 0], [0.45, -0.30, 0, 0], [0.9, -0.45, 0, 0]],
    RightUpLeg: [[0, 0.15, 0, 0.06], [0.45, -0.05, 0, 0.08], [0.9, 0.15, 0, 0.06]],
    RightLeg: [[0, -0.75, 0, 0], [0.45, -0.55, 0, 0], [0.9, -0.75, 0, 0]]
  });

  return [idle, run, jumpStart, jumpAir, land, slide, laneLeft, laneRight, stumble, recover, crash, victory, jetpack];
}

export const CHARACTER_SPECS = [
  {
    id: 'kai',
    name: 'Kai',
    hairStyle: 'cap',
    hasVest: true,
    hoodUp: true,
    sleeveless: false,
    colors: {
      skin: 0xf4b68c,
      top: 0xf5f7fa,
      vest: 0x3b82f6,
      bottom: 0x2563eb,
      shoes: 0x22c55e,
      hair: 0x231815,
      hat: 0xef4444,
      backpack: 0x1e293b
    }
  },
  {
    id: 'nova',
    name: 'Nova',
    hairStyle: 'ponytail',
    hasVest: true,
    hoodUp: false,
    sleeveless: false,
    colors: {
      skin: 0xf7c5a5,
      top: 0xff9f1c,
      vest: 0x7c3aed,
      bottom: 0x312e81,
      shoes: 0xec4899,
      hair: 0xff2a85,
      hat: 0x06b6d4,
      backpack: 0x1e1b4b
    }
  },
  {
    id: 'blaze',
    name: 'Blaze',
    hairStyle: 'mohawk',
    hasVest: true,
    hoodUp: false,
    sleeveless: true,
    colors: {
      skin: 0x9c6142,
      top: 0xef4444,
      vest: 0x18181b,
      bottom: 0x1e293b,
      shoes: 0xfacc15,
      hair: 0xdc2626,
      hat: 0xf59e0b,
      backpack: 0x27272a
    }
  },
  {
    id: 'echo',
    name: 'Echo',
    hairStyle: 'spiky',
    hasVest: false,
    hoodUp: true,
    sleeveless: false,
    colors: {
      skin: 0xf0c2a2,
      top: 0x0d9488,
      vest: 0x0f172a,
      bottom: 0x1e293b,
      shoes: 0x38bdf8,
      hair: 0xe2e8f0,
      hat: 0x14b8a6,
      backpack: 0x0f172a
    }
  },
  {
    id: 'rex',
    name: 'Rex',
    hairStyle: 'hightop',
    hasVest: true,
    hoodUp: false,
    sleeveless: false,
    colors: {
      skin: 0xb6724c,
      top: 0xfef08a,
      vest: 0x16a34a,
      bottom: 0x1d4ed8,
      shoes: 0xff5a36,
      hair: 0x1c1412,
      hat: 0xfacc15,
      backpack: 0x334155
    }
  },
  {
    id: 'zephyr',
    name: 'Zephyr',
    hairStyle: 'goggles',
    hasVest: true,
    hoodUp: false,
    sleeveless: false,
    colors: {
      skin: 0xf5c4a3,
      top: 0xe0f2fe,
      vest: 0x0284c7,
      bottom: 0x0f172a,
      shoes: 0xf59e0b,
      hair: 0xb45309,
      hat: 0x38bdf8,
      backpack: 0x1e3a8a
    }
  }
];
