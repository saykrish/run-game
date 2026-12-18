import * as THREE from 'three';
import { LANE_X } from '../player/Player.js';

export class TrainManager {
  constructor(scene, modelLoader) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = 'TrainPool';
    scene.add(this.group);

    this.pool = [];
    const styles = ['metro', 'freight', 'futuristic'];
    for (const style of styles) {
      for (let i = 0; i < 4; i++) {
        const mesh = modelLoader.cloneStatic(`train_${style}`);
        mesh.visible = false;
        const wheels = [];
        mesh.traverse((o) => {
          if (o.name === 'TrainWheel') wheels.push(o);
        });

        // Build optional front sloped access ramp (shown on select stationary trains!)
        const rampGroup = this._createRampMesh();
        rampGroup.visible = false;
        mesh.add(rampGroup);

        this.group.add(mesh);
        this.pool.push({
          style,
          mesh,
          wheels,
          rampGroup,
          hasRamp: false,
          active: false,
          laneIndex: 1,
          moving: false,
          ownSpeed: 0,
          passed: false,
          getBounds() {
            const p = this.mesh.position;
            return {
              minX: p.x - 1.05,
              maxX: p.x + 1.05,
              minY: 0,
              maxY: 3.28,
              minZ: p.z - 6.0,
              maxZ: p.z + 6.0
            };
          },
          getRampBounds() {
            if (!this.hasRamp) return null;
            const p = this.mesh.position;
            return {
              minX: p.x - 1.0,
              maxX: p.x + 1.0,
              minZ: p.z + 5.8,
              maxZ: p.z + 10.6,
              topY: 3.30
            };
          }
        });
      }
    }
  }

  _createRampMesh() {
    const g = new THREE.Group();
    // Sloped ramp from z=+10.6 (y=0) up to z=+5.9 (y=3.30)
    const length = 5.75;
    const angle = Math.atan2(3.30, 4.7); // ~35 deg slope
    const rampGeo = new THREE.BoxGeometry(2.05, 0.22, length);
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.45, metalness: 0.15 });
    const deck = new THREE.Mesh(rampGeo, rampMat);
    deck.position.set(0, 1.62, 8.25);
    deck.rotation.x = angle;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);

    // Yellow side rails on ramp
    const railMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
    for (const sx of [-0.98, 0.98]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.36, length), railMat);
      rail.position.set(sx, 1.75, 8.25);
      rail.rotation.x = angle;
      g.add(rail);
    }
    return g;
  }

  reset() {
    for (const t of this.pool) {
      t.active = false;
      t.hasRamp = false;
      t.rampGroup.visible = false;
      t.mesh.visible = false;
    }
  }

  spawnTrain(laneIndex, zPos, style = 'metro', moving = false, ownSpeed = 12, withRamp = false) {
    for (const other of this.pool) {
      if (other.active && other.laneIndex === laneIndex && Math.abs(other.mesh.position.z - zPos) < 18) {
        return null;
      }
    }

    const candidate = this.pool.find((t) => !t.active && t.style === style) || this.pool.find((t) => !t.active);
    if (!candidate) return null;

    candidate.active = true;
    candidate.laneIndex = laneIndex;
    candidate.moving = moving;
    candidate.ownSpeed = moving ? ownSpeed : 0;
    candidate.hasRamp = !moving && withRamp;
    candidate.rampGroup.visible = candidate.hasRamp;
    candidate.passed = false;
    candidate.mesh.position.set(LANE_X[laneIndex], 0, zPos);
    candidate.mesh.visible = true;
    return candidate;
  }

  update(dt, worldSpeed, onPass) {
    for (const t of this.pool) {
      if (!t.active) continue;

      const totalSpeed = worldSpeed + (t.moving ? t.ownSpeed : 0);
      t.mesh.position.z += totalSpeed * dt;

      if (t.moving) {
        const wheelSpin = (t.ownSpeed * dt) / 0.30;
        for (const w of t.wheels) {
          w.rotation.x += wheelSpin;
        }
      }

      if (!t.passed && t.mesh.position.z > 8) {
        t.passed = true;
        onPass?.();
      }

      if (t.mesh.position.z > 24) {
        t.active = false;
        t.hasRamp = false;
        t.rampGroup.visible = false;
        t.mesh.visible = false;
      }
    }
  }
}
