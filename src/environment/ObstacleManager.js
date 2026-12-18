import * as THREE from 'three';
import { LANE_X } from '../player/Player.js';

export class ObstacleManager {
  constructor(scene, textureFactory) {
    this.scene = scene;
    this.textureFactory = textureFactory;
    this.group = new THREE.Group();
    this.group.name = 'ObstaclePool';
    scene.add(this.group);

    this.pool = [];
    this._buildPool();
  }

  _buildPool() {
    const redWhiteTex = this.textureFactory.get('barrier_stripes') || this.textureFactory.get('hazard');
    const barrierMat = new THREE.MeshStandardMaterial({
      map: redWhiteTex,
      color: 0xffffff,
      roughness: 0.42,
      metalness: 0.1
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.68 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 0.35, roughness: 0.35 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
    const cyanGlowMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00bcd4, emissiveIntensity: 0.85, roughness: 0.2 });
    const cargoMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.5, metalness: 0.25 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78, metalness: 0.05 });
    const pitMat = new THREE.MeshStandardMaterial({ color: 0x070a12, roughness: 0.95 });

    const kinds = [
      'low_barrier',
      'high_barrier',
      'signal_post',
      'roadblock',
      'tunnel_pillar',
      'cargo',
      'gap',
      'moving_drone'
    ];

    for (const kind of kinds) {
      const count = kind === 'low_barrier' || kind === 'high_barrier' ? 8 : 5;
      for (let i = 0; i < count; i++) {
        const mesh = this._createObstacleMesh(kind, {
          barrierMat,
          steelMat,
          orangeMat,
          yellowMat,
          cyanGlowMat,
          cargoMat,
          concreteMat,
          pitMat
        });
        mesh.visible = false;
        this.group.add(mesh);
        this.pool.push({
          kind,
          mesh,
          active: false,
          laneIndex: 1,
          passed: false,
          phase: Math.random() * Math.PI * 2,
          getBounds: () => this._getBoundsForKind(kind, mesh.position)
        });
      }
    }
  }

  _createObstacleMesh(kind, mats) {
    const g = new THREE.Group();
    const add = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = kind !== 'gap';
      m.receiveShadow = true;
      g.add(m);
      return m;
    };

    if (kind === 'low_barrier') {
      // Iconic Subway-style red & white striped sawhorse hurdle (~0.92m tall)
      for (const s of [-0.90, 0.90]) {
        add(new THREE.CylinderGeometry(0.06, 0.08, 0.95, 10), mats.steelMat, s, 0.475, 0);
        add(new THREE.BoxGeometry(0.24, 0.08, 0.42), mats.steelMat, s, 0.04, 0);
      }
      add(new THREE.BoxGeometry(2.08, 0.44, 0.16), mats.barrierMat, 0, 0.72, 0);
      add(new THREE.BoxGeometry(2.10, 0.08, 0.20), mats.yellowMat, 0, 0.94, 0);
    } else if (kind === 'high_barrier') {
      // Slide-under overhead gantry (bottom clearance at 1.02m, solid beam 1.02..2.25m)
      for (const s of [-1.04, 1.04]) {
        add(new THREE.CylinderGeometry(0.08, 0.095, 2.35, 10), mats.steelMat, s, 1.175, 0);
      }
      add(new THREE.BoxGeometry(2.26, 0.64, 0.24), mats.barrierMat, 0, 1.54, 0);
      add(new THREE.BoxGeometry(2.30, 0.14, 0.28), mats.yellowMat, 0, 1.96, 0);
    } else if (kind === 'signal_post') {
      add(new THREE.CylinderGeometry(0.11, 0.14, 3.1, 10), mats.steelMat, 0.72, 1.55, 0);
      add(new THREE.BoxGeometry(1.15, 0.12, 0.14), mats.steelMat, 0.20, 2.55, 0);
      add(new THREE.BoxGeometry(0.46, 0.85, 0.32), mats.steelMat, -0.15, 2.15, 0);
      add(new THREE.SphereGeometry(0.11, 10, 10), mats.orangeMat, -0.15, 2.32, 0.16);
      add(new THREE.BoxGeometry(0.9, 1.1, 0.45), mats.concreteMat, 0.72, 0.55, 0);
    } else if (kind === 'roadblock') {
      add(new THREE.BoxGeometry(2.1, 0.52, 0.34), mats.orangeMat, 0, 0.56, 0);
      add(new THREE.BoxGeometry(2.14, 0.24, 0.38), mats.barrierMat, 0, 0.56, 0);
      for (const s of [-0.75, 0.75]) {
        add(new THREE.BoxGeometry(0.18, 0.88, 0.44), mats.steelMat, s, 0.44, 0);
        add(new THREE.SphereGeometry(0.10, 10, 8), mats.yellowMat, s, 0.96, 0);
      }
    } else if (kind === 'tunnel_pillar') {
      add(new THREE.BoxGeometry(1.15, 3.6, 1.15), mats.concreteMat, 0, 1.8, 0);
      add(new THREE.BoxGeometry(1.22, 0.45, 1.22), mats.barrierMat, 0, 0.75, 0);
      add(new THREE.BoxGeometry(1.22, 0.25, 1.22), mats.steelMat, 0, 3.5, 0);
    } else if (kind === 'cargo') {
      add(new THREE.BoxGeometry(1.88, 1.52, 2.35), mats.cargoMat, 0, 0.76, 0);
      for (let z = -0.88; z <= 0.88; z += 0.44) {
        add(new THREE.BoxGeometry(1.94, 1.38, 0.12), mats.steelMat, 0, 0.76, z);
      }
    } else if (kind === 'gap') {
      add(new THREE.BoxGeometry(2.35, 0.12, 6.0), mats.pitMat, 0, 0.04, 0);
      for (const zEnd of [-3.0, 3.0]) {
        add(new THREE.BoxGeometry(2.4, 0.16, 0.26), mats.barrierMat, 0, 0.08, zEnd);
      }
    } else if (kind === 'moving_drone') {
      const hull = add(new THREE.SphereGeometry(0.55, 14, 12), mats.steelMat, 0, 1.05, 0);
      hull.scale.set(1.45, 0.65, 1.1);
      const ring = add(new THREE.TorusGeometry(0.75, 0.06, 8, 20), mats.cyanGlowMat, 0, 1.05, 0, Math.PI / 2, 0, 0);
      ring.name = 'DroneRing';
      add(new THREE.SphereGeometry(0.18, 10, 10), mats.orangeMat, 0, 1.28, 0);
    }

    return g;
  }

  _getBoundsForKind(kind, p) {
    if (kind === 'low_barrier' || kind === 'roadblock') {
      return { minX: p.x - 0.92, maxX: p.x + 0.92, minY: 0, maxY: 0.94, minZ: p.z - 0.32, maxZ: p.z + 0.32 };
    }
    if (kind === 'high_barrier') {
      return { minX: p.x - 1.00, maxX: p.x + 1.00, minY: 1.02, maxY: 2.35, minZ: p.z - 0.28, maxZ: p.z + 0.28 };
    }
    if (kind === 'signal_post') {
      return { minX: p.x - 0.55, maxX: p.x + 0.92, minY: 0, maxY: 3.0, minZ: p.z - 0.38, maxZ: p.z + 0.38 };
    }
    if (kind === 'tunnel_pillar') {
      return { minX: p.x - 0.58, maxX: p.x + 0.58, minY: 0, maxY: 3.6, minZ: p.z - 0.58, maxZ: p.z + 0.58 };
    }
    if (kind === 'cargo') {
      return { minX: p.x - 0.92, maxX: p.x + 0.92, minY: 0, maxY: 1.52, minZ: p.z - 1.18, maxZ: p.z + 1.18 };
    }
    if (kind === 'gap') {
      return { minX: p.x - 1.05, maxX: p.x + 1.05, minY: -1, maxY: 0.24, minZ: p.z - 2.9, maxZ: p.z + 2.9 };
    }
    if (kind === 'moving_drone') {
      return { minX: p.x - 0.70, maxX: p.x + 0.70, minY: 0.45, maxY: 1.52, minZ: p.z - 0.55, maxZ: p.z + 0.55 };
    }
    return { minX: p.x - 0.8, maxX: p.x + 0.8, minY: 0, maxY: 1.5, minZ: p.z - 0.5, maxZ: p.z + 0.5 };
  }

  reset() {
    for (const o of this.pool) {
      o.active = false;
      o.mesh.visible = false;
    }
  }

  spawn(kind, laneIndex, zPos) {
    const candidate = this.pool.find((o) => !o.active && o.kind === kind);
    if (!candidate) return null;
    candidate.active = true;
    candidate.laneIndex = laneIndex;
    candidate.passed = false;
    candidate.mesh.position.set(LANE_X[laneIndex], 0, zPos);
    candidate.mesh.visible = true;
    return candidate;
  }

  update(dt, worldSpeed, time, onPass) {
    for (const o of this.pool) {
      if (!o.active) continue;
      o.mesh.position.z += worldSpeed * dt;

      if (o.kind === 'moving_drone') {
        o.mesh.position.x = Math.sin(time * 2.1 + o.phase) * LANE_X[2];
        const ring = o.mesh.getObjectByName('DroneRing');
        if (ring) ring.rotation.z += dt * 4.5;
      }

      if (!o.passed && o.mesh.position.z > 4) {
        o.passed = true;
        onPass?.();
      }

      if (o.mesh.position.z > 20) {
        o.active = false;
        o.mesh.visible = false;
      }
    }
  }
}
