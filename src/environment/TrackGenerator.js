import * as THREE from 'three';
import { LANE_X } from '../player/Player.js';

export const CHUNK_LENGTH = 30;
export const CHUNK_COUNT = 8;

export class TrackGenerator {
  constructor(textureFactory) {
    this.texFactory = textureFactory;
    this.sharedGeos = this._createSharedGeometries();
  }

  _createSharedGeometries() {
    // Sagging catenary power wire geometry
    const wireCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 6.0, -CHUNK_LENGTH / 2),
      new THREE.Vector3(0, 5.15, 0),
      new THREE.Vector3(0, 6.0, CHUNK_LENGTH / 2)
    );

    return {
      ballast: new THREE.BoxGeometry(9.6, 0.25, CHUNK_LENGTH),
      sleeper: new THREE.BoxGeometry(1.96, 0.12, 0.30),
      rail: new THREE.BoxGeometry(0.11, 0.15, CHUNK_LENGTH),
      platform: new THREE.BoxGeometry(3.8, 0.9, CHUNK_LENGTH),
      curb: new THREE.BoxGeometry(0.32, 0.96, CHUNK_LENGTH),
      safetyStrip: new THREE.BoxGeometry(0.28, 0.04, CHUNK_LENGTH),
      fencePost: new THREE.BoxGeometry(0.12, 1.05, 0.12),
      fenceRail: new THREE.BoxGeometry(0.08, 0.08, CHUNK_LENGTH),
      pole: new THREE.CylinderGeometry(0.08, 0.11, 5.8, 8),
      lampArm: new THREE.BoxGeometry(1.2, 0.1, 0.12),
      lampHead: new THREE.BoxGeometry(0.45, 0.12, 0.28),
      benchSeat: new THREE.BoxGeometry(0.55, 0.08, 2.1),
      benchBack: new THREE.BoxGeometry(0.08, 0.45, 2.1),
      adFrame: new THREE.BoxGeometry(0.18, 2.4, 4.6),
      adFace: new THREE.PlaneGeometry(4.3, 2.1),
      gantryPillar: new THREE.BoxGeometry(0.36, 6.3, 0.36),
      gantryBeam: new THREE.BoxGeometry(10.8, 0.38, 0.38),
      catenaryWire: new THREE.TubeGeometry(wireCurve, 12, 0.032, 5, false),
      building: new THREE.BoxGeometry(1, 1, 1),
      ocean: new THREE.PlaneGeometry(50, CHUNK_LENGTH),
      palmTrunk: new THREE.CylinderGeometry(0.16, 0.28, 5.4, 8),
      palmFrond: new THREE.ConeGeometry(1.4, 2.6, 6),
      treeTrunk: new THREE.CylinderGeometry(0.20, 0.34, 2.4, 8),
      treeFoliage: new THREE.DodecahedronGeometry(1.15, 1),
      smokeStack: new THREE.CylinderGeometry(0.55, 0.85, 14, 12),
      neonArch: new THREE.TorusGeometry(5.8, 0.18, 8, 28, Math.PI)
    };
  }

  buildChunk(chunkIndex, theme) {
    const group = new THREE.Group();
    group.name = `TrackChunk_${chunkIndex}`;

    const ballastTex = this.texFactory.get(theme.ballastTexKey) || this.texFactory.get('ballast_warm');
    const platTex = this.texFactory.get(theme.platformTexKey) || this.texFactory.get('platform_tiles');

    const ballastMat = new THREE.MeshStandardMaterial({
      map: ballastTex,
      color: theme.ballastColor,
      roughness: theme.id === 'night_city' ? 0.38 : 0.86,
      metalness: theme.id === 'night_city' ? 0.22 : 0.04
    });
    const platformMat = new THREE.MeshStandardMaterial({
      map: platTex,
      color: theme.platformColor,
      roughness: theme.id === 'night_city' ? 0.3 : 0.72,
      metalness: 0.08
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xe2d8c5, roughness: 0.65 });
    const railMat = new THREE.MeshStandardMaterial({ color: theme.railColor, roughness: 0.52, metalness: 0.48 });
    const sleeperMat = new THREE.MeshStandardMaterial({
      color: theme.id === 'futuristic_city' ? 0x1e293b : 0x6f4528,
      roughness: 0.82
    });
    const safetyMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 });
    const accentMat = new THREE.MeshStandardMaterial({
      color: theme.accentColor,
      emissive: theme.accentColor,
      emissiveIntensity: theme.emissiveBoost,
      roughness: 0.35
    });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45, metalness: 0.65 });
    const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

    // 1. Warm Ballast Bed
    const bed = new THREE.Mesh(this.sharedGeos.ballast, ballastMat);
    bed.position.set(0, -0.14, 0);
    bed.receiveShadow = true;
    group.add(bed);

    // 2. Instanced Wooden/Concrete Sleepers & Gleaming Steel Rails
    const sleepersPerLane = 20;
    const sleeperInst = new THREE.InstancedMesh(this.sharedGeos.sleeper, sleeperMat, sleepersPerLane * 3);
    sleeperInst.receiveShadow = true;
    sleeperInst.castShadow = true;
    const dummy = new THREE.Object3D();
    let sIdx = 0;

    for (const lx of LANE_X) {
      for (const railOff of [-0.72, 0.72]) {
        const rail = new THREE.Mesh(this.sharedGeos.rail, railMat);
        rail.position.set(lx + railOff, 0.06, 0);
        rail.receiveShadow = true;
        group.add(rail);
      }
      for (let i = 0; i < sleepersPerLane; i++) {
        const z = -CHUNK_LENGTH / 2 + (i + 0.5) * (CHUNK_LENGTH / sleepersPerLane);
        dummy.position.set(lx, 0.01, z);
        dummy.updateMatrix();
        sleeperInst.setMatrixAt(sIdx++, dummy.matrix);
      }
    }
    sleeperInst.instanceMatrix.needsUpdate = true;
    group.add(sleeperInst);

    // 3. Left & Right Tiled Platforms, Stone Curbs, Streetlights, Benches & Billboards
    for (const side of [-1, 1]) {
      const px = side * 6.65;
      const plat = new THREE.Mesh(this.sharedGeos.platform, platformMat);
      plat.position.set(px, 0.32, 0);
      plat.receiveShadow = true;
      group.add(plat);

      const curb = new THREE.Mesh(this.sharedGeos.curb, curbMat);
      curb.position.set(side * 4.82, 0.34, 0);
      curb.receiveShadow = true;
      group.add(curb);

      const strip = new THREE.Mesh(this.sharedGeos.safetyStrip, safetyMat);
      strip.position.set(side * 4.92, 0.80, 0);
      group.add(strip);

      const railBar = new THREE.Mesh(this.sharedGeos.fenceRail, metalMat);
      railBar.position.set(side * 8.4, 1.32, 0);
      group.add(railBar);
      for (let z = -12; z <= 12; z += 6) {
        const post = new THREE.Mesh(this.sharedGeos.fencePost, metalMat);
        post.position.set(side * 8.4, 1.25, z);
        group.add(post);
      }

      for (const z of [-9, 6]) {
        const pole = new THREE.Mesh(this.sharedGeos.pole, metalMat);
        pole.position.set(side * 7.2, 3.6, z);
        pole.castShadow = true;
        group.add(pole);
        const arm = new THREE.Mesh(this.sharedGeos.lampArm, metalMat);
        arm.position.set(side * 6.65, 6.45, z);
        group.add(arm);
        const head = new THREE.Mesh(this.sharedGeos.lampHead, accentMat);
        head.position.set(side * 6.15, 6.38, z);
        group.add(head);
      }

      const benchSeat = new THREE.Mesh(this.sharedGeos.benchSeat, sleeperMat);
      benchSeat.position.set(side * 6.4, 1.12, -2);
      group.add(benchSeat);
      const benchBack = new THREE.Mesh(this.sharedGeos.benchBack, accentMat);
      benchBack.position.set(side * 6.65, 1.35, -2);
      group.add(benchBack);

      const adKeys = ['ad_voltedge', 'ad_aerokicks', 'ad_hypertransit', 'ad_sonicbrew'];
      const adTex = this.texFactory.get(adKeys[(chunkIndex + (side > 0 ? 1 : 0)) % adKeys.length]);
      const adFrame = new THREE.Mesh(this.sharedGeos.adFrame, metalMat);
      adFrame.position.set(side * 7.9, 2.85, 5);
      group.add(adFrame);

      const adMat = new THREE.MeshStandardMaterial({
        map: adTex,
        emissiveMap: adTex,
        emissive: 0xffffff,
        emissiveIntensity: theme.id === 'night_city' || theme.id === 'futuristic_city' ? 0.55 : 0.12,
        roughness: 0.35
      });
      const adFace = new THREE.Mesh(this.sharedGeos.adFace, adMat);
      adFace.position.set(side * 7.78, 2.85, 5);
      adFace.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      group.add(adFace);
    }

    // 4. Overhead Wooden/Steel Gantries + Sagging Catenary Wires OR Bright Vaulted Station Archway!
    const isStationCanopy = chunkIndex % 4 === 3;
    if (isStationCanopy) {
      if (theme.id === 'futuristic_city') {
        for (const z of [-10, 0, 10]) {
          const arch = new THREE.Mesh(this.sharedGeos.neonArch, accentMat);
          arch.position.set(0, 0.2, z);
          group.add(arch);
        }
      } else {
        // Open-air sunlit vaulted station canopy (instead of a pitch-black tunnel box!)
        const canopyMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.45 });
        const pillarMat = new THREE.MeshStandardMaterial({ color: 0xf4ede0, roughness: 0.6 });
        for (const side of [-1, 1]) {
          for (const z of [-11, 0, 11]) {
            const p = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 6.2, 12), pillarMat);
            p.position.set(side * 5.2, 3.1, z);
            p.castShadow = true;
            group.add(p);
          }
        }
        const archRoof = new THREE.Mesh(
          new THREE.CylinderGeometry(5.45, 5.45, CHUNK_LENGTH, 20, 1, true, Math.PI * 0.58, Math.PI * 0.84),
          canopyMat
        );
        archRoof.rotation.set(Math.PI / 2, 0, 0);
        archRoof.position.set(0, 4.75, 0);
        archRoof.material.side = THREE.DoubleSide;
        group.add(archRoof);
      }
    } else {
      const gantryMat = theme.id === 'modern_metro' || theme.id === 'beach_city' ? sleeperMat : metalMat;
      for (const side of [-1, 1]) {
        const gp = new THREE.Mesh(this.sharedGeos.gantryPillar, gantryMat);
        gp.position.set(side * 5.2, 3.15, -14);
        gp.castShadow = true;
        group.add(gp);
      }
      const gb = new THREE.Mesh(this.sharedGeos.gantryBeam, gantryMat);
      gb.position.set(0, 6.1, -14);
      group.add(gb);

      // Sagging overhead catenary power lines over all 3 lanes!
      for (const lx of LANE_X) {
        const wire = new THREE.Mesh(this.sharedGeos.catenaryWire, wireMat);
        wire.position.set(lx, 0, 0);
        group.add(wire);
      }
    }

    // 5. Rich Architectural Scenery, Clustered Trees, Ocean & Palms
    this._populateThemeScenery(group, chunkIndex, theme, accentMat, metalMat, sleeperMat);

    return group;
  }

  _populateThemeScenery(group, chunkIndex, theme, accentMat, metalMat, woodMat) {
    const texKeys = theme.buildingTexKeys || ['building_cream'];

    if (theme.id === 'beach_city') {
      const oceanMat = new THREE.MeshStandardMaterial({
        color: 0x06b6d4,
        roughness: 0.15,
        metalness: 0.45,
        emissive: 0x0e7490,
        emissiveIntensity: 0.22
      });
      const oceanR = new THREE.Mesh(this.sharedGeos.ocean, oceanMat);
      oceanR.rotation.x = -Math.PI / 2;
      oceanR.position.set(34, -0.25, 0);
      group.add(oceanR);

      const sandMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9 });
      const sandL = new THREE.Mesh(this.sharedGeos.ocean, sandMat);
      sandL.rotation.x = -Math.PI / 2;
      sandL.position.set(-34, -0.15, 0);
      group.add(sandL);

      const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65 });
      for (const side of [-1, 1]) {
        for (const z of [-10, 4]) {
          const palm = new THREE.Group();
          const trunk = new THREE.Mesh(this.sharedGeos.palmTrunk, woodMat);
          trunk.position.y = 2.7;
          trunk.rotation.z = side * -0.15;
          palm.add(trunk);
          for (let f = 0; f < 6; f++) {
            const frond = new THREE.Mesh(this.sharedGeos.palmFrond, leafMat);
            frond.position.set(side * 0.35, 5.2, 0);
            frond.rotation.z = Math.PI * 0.44;
            frond.rotation.y = (f / 6) * Math.PI * 2;
            palm.add(frond);
          }
          palm.position.set(side * 9.8, 0, z);
          group.add(palm);
        }
      }

      for (const z of [-7, 8]) {
        const tex = this.texFactory.get(texKeys[(chunkIndex + Math.abs(z)) % texKeys.length]);
        const bMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65 });
        const h = 13 + ((chunkIndex * 7 + Math.abs(z)) % 12);
        const b = new THREE.Mesh(this.sharedGeos.building, bMat);
        b.scale.set(9, h, 11);
        b.position.set(-16.5, h / 2 - 0.5, z);
        group.add(b);
      }
      return;
    }

    // Multi-part Architectural Buildings with Storefront Awnings, Roof Cornices & Clustered Trees
    const awningMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.5 });
    const corniceMat = new THREE.MeshStandardMaterial({ color: 0xf4ede0, roughness: 0.6 });

    for (const side of [-1, 1]) {
      for (const z of [-8, 7]) {
        const seed = (chunkIndex * 13 + (side > 0 ? 5 : 2) + Math.abs(z)) % 17;
        const tex = this.texFactory.get(texKeys[(chunkIndex + seed) % texKeys.length]);
        const bldgMat = new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.62,
          metalness: 0.1,
          emissiveMap: tex,
          emissive: theme.id === 'night_city' || theme.id === 'futuristic_city' ? 0xffffff : 0x000000,
          emissiveIntensity: theme.id === 'night_city' ? 0.52 : theme.id === 'futuristic_city' ? 0.42 : 0
        });

        const h = theme.id === 'industrial_zone' ? 11 + (seed % 8) : 15 + (seed % 18);
        const w = 8 + (seed % 4);
        const d = 11 + (seed % 3);
        const bx = side * (13.6 + w * 0.45);

        const b = new THREE.Mesh(this.sharedGeos.building, bldgMat);
        b.scale.set(w, h, d);
        b.position.set(bx, h / 2 - 0.4, z);
        b.receiveShadow = true;
        group.add(b);

        // Roof cornice ledge
        const cornice = new THREE.Mesh(this.sharedGeos.building, corniceMat);
        cornice.scale.set(w + 0.5, 0.55, d + 0.5);
        cornice.position.set(bx, h - 0.25, z);
        group.add(cornice);

        // Ground-floor shop awning facing the railway!
        const awning = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.35, d * 0.72), awningMat);
        awning.position.set(bx - side * (w * 0.5 + 0.55), 3.6, z);
        awning.rotation.z = side * 0.28;
        group.add(awning);

        if (theme.id === 'night_city' || theme.id === 'futuristic_city') {
          const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 0.35, d + 0.25), accentMat);
          trim.position.set(bx, h - 0.7, z);
          group.add(trim);
        }
      }

      if (theme.id === 'modern_metro') {
        // Multi-Clustered Stylized Cartoon Tree in Planter Box!
        const tree = new THREE.Group();
        const planter = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 1.7), corniceMat);
        planter.position.y = 0.75;
        tree.add(planter);

        const t = new THREE.Mesh(this.sharedGeos.treeTrunk, woodMat);
        t.position.y = 2.0;
        t.castShadow = true;
        tree.add(t);

        const leafColors = [0x16a34a, 0x22c55e, 0x4ade80];
        const offsets = [
          [0, 3.7, 0, 1.25],
          [-0.75, 3.35, 0.45, 0.92],
          [0.75, 3.35, -0.35, 0.95],
          [0.25, 3.45, 0.7, 0.88],
          [-0.25, 4.25, -0.25, 0.95]
        ];
        offsets.forEach(([ox, oy, oz, sc], idx) => {
          const lMat = new THREE.MeshStandardMaterial({ color: leafColors[idx % leafColors.length], roughness: 0.72 });
          const puff = new THREE.Mesh(this.sharedGeos.treeFoliage, lMat);
          puff.position.set(ox, oy, oz);
          puff.scale.setScalar(sc);
          puff.castShadow = true;
          tree.add(puff);
        });
        tree.position.set(side * 9.2, 0, 0);
        group.add(tree);
      } else if (theme.id === 'industrial_zone') {
        const stack = new THREE.Mesh(this.sharedGeos.smokeStack, metalMat);
        stack.position.set(side * 10.5, 6.5, -3);
        group.add(stack);
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.64, 1.0, 12), accentMat);
        band.position.set(side * 10.5, 11.5, -3);
        group.add(band);
      }
    }
  }
}
