import * as THREE from 'three';
import { LANE_X } from '../player/Player.js';

export class CoinManager {
  constructor(scene, modelLoader, particleSystem) {
    this.scene = scene;
    this.particleSystem = particleSystem;
    this.group = new THREE.Group();
    this.group.name = 'CoinPool';
    scene.add(this.group);

    this.pool = [];
    const poolSize = 110;
    for (let i = 0; i < poolSize; i++) {
      const mesh = modelLoader.cloneStatic('coin') || new THREE.Mesh(
        new THREE.CylinderGeometry(0.4, 0.4, 0.1, 16),
        new THREE.MeshStandardMaterial({ color: 0xffc82c, metalness: 0.85, roughness: 0.2 })
      );
      mesh.visible = false;
      this.group.add(mesh);
      this.pool.push({
        mesh,
        active: false,
        laneIndex: 1,
        baseY: 0.85,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  reset() {
    for (const c of this.pool) {
      c.active = false;
      c.mesh.visible = false;
    }
  }

  spawnCoin(x, y, z, laneIndex) {
    for (const c of this.pool) {
      if (c.active) continue;
      c.active = true;
      c.laneIndex = laneIndex;
      c.baseY = y;
      c.mesh.position.set(x, y, z);
      c.mesh.scale.setScalar(1);
      c.mesh.visible = true;
      return c;
    }
    return null;
  }

  /**
   * Spawn varied coin formations: straight lines, curved lane switches, jump arcs, triple-lane lines
   */
  spawnPattern(startZ, patternType, preferredLane = 1) {
    if (patternType === 'line') {
      const lane = preferredLane;
      for (let i = 0; i < 6; i++) {
        this.spawnCoin(LANE_X[lane], 0.85, startZ - i * 2.2, lane);
      }
    } else if (patternType === 'curve') {
      const fromLane = preferredLane;
      const toLane = fromLane === 1 ? (Math.random() > 0.5 ? 0 : 2) : 1;
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const x = THREE.MathUtils.lerp(LANE_X[fromLane], LANE_X[toLane], t);
        const laneIdx = t < 0.5 ? fromLane : toLane;
        this.spawnCoin(x, 0.85, startZ - i * 2.1, laneIdx);
      }
    } else if (patternType === 'jump_arc') {
      const lane = preferredLane;
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        const y = 0.9 + Math.sin(t * Math.PI) * 1.9;
        this.spawnCoin(LANE_X[lane], y, startZ - i * 1.9, lane);
      }
    } else if (patternType === 'triple') {
      for (let lane = 0; lane < 3; lane++) {
        for (let i = 0; i < 4; i++) {
          this.spawnCoin(LANE_X[lane], 0.85, startZ - i * 2.4, lane);
        }
      }
    } else if (patternType === 'sky_jetpack') {
      for (let i = 0; i < 9; i++) {
        const lane = (i >> 1) % 3;
        this.spawnCoin(LANE_X[lane], 5.3, startZ - i * 2.5, lane);
      }
    }
  }

  update(dt, worldSpeed, player, onCollect) {
    const px = player.position.x;
    const py = player.position.y + (player.isSliding ? 0.45 : 0.9);
    const pz = player.position.z;
    const spinTime = performance.now() * 0.0038;

    for (const c of this.pool) {
      if (!c.active) continue;

      c.mesh.position.z += worldSpeed * dt;
      c.mesh.rotation.y = spinTime + c.phase;
      c.mesh.position.y = c.baseY + Math.sin(spinTime * 1.4 + c.phase) * 0.10;

      // Magnet attraction!
      if (player.isMagnetActive) {
        const dx = px - c.mesh.position.x;
        const dy = py - c.mesh.position.y;
        const dz = pz - c.mesh.position.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < 155) {
          const pull = Math.min(1, dt * 15);
          c.mesh.position.x += dx * pull;
          c.baseY += (py - c.baseY) * pull;
          c.mesh.position.y = c.baseY;
          c.mesh.position.z += dz * pull;
        }
      }

      // Collection check
      const cdx = px - c.mesh.position.x;
      const cdy = py - c.mesh.position.y;
      const cdz = pz - c.mesh.position.z;
      if (cdx * cdx + cdy * cdy + cdz * cdz < 1.35) {
        c.active = false;
        c.mesh.visible = false;
        this.particleSystem.emitCoinBurst(c.mesh.position.x, c.mesh.position.y, c.mesh.position.z);
        onCollect(c.laneIndex);
        continue;
      }

      if (c.mesh.position.z > 14) {
        c.active = false;
        c.mesh.visible = false;
      }
    }
  }
}
