import * as THREE from 'three';
import { LANE_X } from '../player/Player.js';

export const POWERUP_DEFS = [
  { id: 'magnet', name: 'Coin Magnet', desc: 'Pulls all nearby coins straight to you.', baseDuration: 9, color: '#ff2e54', icon: '🧲', upgradeCost: 220 },
  { id: 'jetpack', name: 'Aero Jetpack', desc: 'Soar high above trains through sky coin trails.', baseDuration: 7, color: '#ff6b2b', icon: '🚀', upgradeCost: 300 },
  { id: 'superjump', name: 'Spring Boots', desc: 'Boosts jump height to clear tall obstacles.', baseDuration: 10, color: '#10b981', icon: '👟', upgradeCost: 200 },
  { id: 'multiplier', name: '2X Multiplier', desc: 'Doubles all score earned while active.', baseDuration: 10, color: '#a855f7', icon: '⚡', upgradeCost: 260 },
  { id: 'coinboost', name: '2X Coin Boost', desc: 'Doubles the value of every coin collected.', baseDuration: 10, color: '#f59e0b', icon: '🪙', upgradeCost: 260 },
  { id: 'shield', name: 'Energy Shield', desc: 'Absorbs one collision hazard safely.', baseDuration: 14, color: '#06b6d4', icon: '🛡️', upgradeCost: 240 }
];

export class PowerUpManager {
  constructor(scene, modelLoader, saveSystem) {
    this.scene = scene;
    this.saveSystem = saveSystem;
    this.group = new THREE.Group();
    this.group.name = 'PowerUpPool';
    scene.add(this.group);

    this.pool = [];
    for (const def of POWERUP_DEFS) {
      for (let i = 0; i < 2; i++) {
        const mesh = modelLoader.cloneStatic(`powerup_${def.id}`) || new THREE.Group();
        const halo = new THREE.Mesh(
          new THREE.RingGeometry(0.45, 0.60, 20),
          new THREE.MeshBasicMaterial({ color: def.color, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = -0.45;
        mesh.add(halo);
        mesh.visible = false;
        this.group.add(mesh);
        this.pool.push({
          type: def.id,
          def,
          mesh,
          active: false,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    // Active timers map: id -> { remaining, maxDuration, def }
    this.activeTimers = new Map();
  }

  reset() {
    for (const p of this.pool) {
      p.active = false;
      p.mesh.visible = false;
    }
    this.activeTimers.clear();
  }

  getDurationFor(id) {
    const def = POWERUP_DEFS.find((d) => d.id === id);
    const level = this.saveSystem.data.powerUpLevels[id] || 1;
    return def.baseDuration + (level - 1) * 2.2;
  }

  spawnRandom(laneIndex, zPos) {
    const def = POWERUP_DEFS[Math.floor(Math.random() * POWERUP_DEFS.length)];
    const candidate = this.pool.find((p) => !p.active && p.type === def.id);
    if (!candidate) return null;
    candidate.active = true;
    candidate.mesh.position.set(LANE_X[laneIndex], 1.15, zPos);
    candidate.mesh.visible = true;
    return candidate;
  }

  activate(type, player, scoreSystem) {
    const def = POWERUP_DEFS.find((d) => d.id === type);
    const dur = this.getDurationFor(type);
    this.activeTimers.set(type, { remaining: dur, maxDuration: dur, def });

    if (type === 'magnet') {
      player.isMagnetActive = true;
      player.magnetRing.visible = true;
    } else if (type === 'jetpack') {
      player.setJetpack(true);
    } else if (type === 'superjump') {
      player.isSuperJumpActive = true;
    } else if (type === 'multiplier') {
      scoreSystem.tempMultiplier = 2;
    } else if (type === 'coinboost') {
      scoreSystem.coinValueMultiplier = 2;
    } else if (type === 'shield') {
      player.hasShield = true;
      player.shieldMesh.visible = true;
    }
  }

  consumeShield(player) {
    player.hasShield = false;
    player.shieldMesh.visible = false;
    this.activeTimers.delete('shield');
  }

  update(dt, worldSpeed, player, scoreSystem, particleSystem, onPickup) {
    const t = performance.now() * 0.0025;
    const px = player.position.x;
    const py = player.position.y + 0.9;
    const pz = player.position.z;

    for (const p of this.pool) {
      if (!p.active) continue;
      p.mesh.position.z += worldSpeed * dt;
      p.mesh.rotation.y = t + p.phase;
      p.mesh.position.y = 1.15 + Math.sin(t * 2 + p.phase) * 0.16;

      const dx = px - p.mesh.position.x;
      const dy = py - p.mesh.position.y;
      const dz = pz - p.mesh.position.z;
      if (dx * dx + dy * dy + dz * dz < 1.6) {
        p.active = false;
        p.mesh.visible = false;
        this.activate(p.type, player, scoreSystem);
        particleSystem.emit(p.mesh.position.x, p.mesh.position.y, p.mesh.position.z, 18, {
          color: new THREE.Color(p.def.color).getHex(),
          speed: 6,
          vyBase: 2.5,
          life: 0.48
        });
        onPickup?.(p.type);
        continue;
      }

      if (p.mesh.position.z > 14) {
        p.active = false;
        p.mesh.visible = false;
      }
    }

    // Tick active power-up durations
    for (const [id, info] of this.activeTimers.entries()) {
      info.remaining -= dt;
      if (id === 'jetpack' && player.isJetpackActive) {
        particleSystem.emitJetpackFlame(player.position.x, player.position.y, player.position.z);
      }

      if (info.remaining <= 0) {
        this.activeTimers.delete(id);
        if (id === 'magnet') {
          player.isMagnetActive = false;
          player.magnetRing.visible = false;
        } else if (id === 'jetpack') {
          player.setJetpack(false);
        } else if (id === 'superjump') {
          player.isSuperJumpActive = false;
        } else if (id === 'multiplier') {
          scoreSystem.tempMultiplier = 1;
        } else if (id === 'coinboost') {
          scoreSystem.coinValueMultiplier = 1;
        } else if (id === 'shield') {
          player.hasShield = false;
          player.shieldMesh.visible = false;
        }
      }
    }
  }
}
