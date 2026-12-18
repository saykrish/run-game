import * as THREE from 'three';

export class ParticleSystem {
  constructor(scene, textureFactory) {
    this.scene = scene;
    this.maxParticles = 240;
    this.particles = [];
    this.group = new THREE.Group();
    this.group.name = 'ParticlePool';
    scene.add(this.group);

    const tex = textureFactory.get('particle_glow');
    const geo = new THREE.PlaneGeometry(0.32, 0.32);

    for (let i = 0; i < this.maxParticles; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.particles.push({
        mesh,
        mat,
        active: false,
        life: 0,
        maxLife: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        scaleStart: 1,
        scaleEnd: 0.1
      });
    }

    this._ambientTimer = 0;
  }

  emit(x, y, z, count, opts = {}) {
    const {
      color = 0xffc82c,
      speed = 4,
      spread = 1,
      vyBase = 2.5,
      gravity = -8,
      life = 0.45,
      scaleStart = 1.0,
      scaleEnd = 0.1
    } = opts;

    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (p.active) continue;

      p.active = true;
      p.life = life * (0.75 + Math.random() * 0.5);
      p.maxLife = p.life;
      p.vx = (Math.random() - 0.5) * speed * spread;
      p.vy = vyBase + Math.random() * speed * 0.7;
      p.vz = (Math.random() - 0.5) * speed * spread;
      p.gravity = gravity;
      p.scaleStart = scaleStart;
      p.scaleEnd = scaleEnd;

      p.mat.color.setHex(color);
      p.mat.opacity = 1;
      p.mesh.position.set(
        x + (Math.random() - 0.5) * 0.25,
        y + (Math.random() - 0.5) * 0.2,
        z + (Math.random() - 0.5) * 0.25
      );
      p.mesh.scale.setScalar(scaleStart);
      p.mesh.visible = true;
      spawned++;
    }
  }

  emitCoinBurst(x, y, z) {
    this.emit(x, y, z, 10, { color: 0xffd740, speed: 5.5, vyBase: 3.0, gravity: -9, life: 0.42, scaleStart: 1.15 });
  }

  emitLandDust(x, y, z) {
    this.emit(x, y + 0.08, z, 12, { color: 0xdbeafe, speed: 5.2, spread: 1.5, vyBase: 0.9, gravity: -3, life: 0.36, scaleStart: 1.4 });
  }

  emitCrash(x, y, z) {
    this.emit(x, y + 0.8, z, 28, { color: 0xff5a36, speed: 9.5, spread: 1.6, vyBase: 4.5, gravity: -14, life: 0.65, scaleStart: 1.8 });
    this.emit(x, y + 0.8, z, 16, { color: 0xffc82c, speed: 7.5, spread: 1.4, vyBase: 3.5, gravity: -10, life: 0.55, scaleStart: 1.3 });
  }

  emitShieldBreak(x, y, z) {
    this.emit(x, y + 1.0, z, 24, { color: 0x00e5ff, speed: 10, spread: 1.8, vyBase: 3.5, gravity: -6, life: 0.58, scaleStart: 1.5 });
  }

  emitJetpackFlame(x, y, z) {
    this.emit(x - 0.14, y + 0.85, z + 0.28, 2, { color: 0xff6b2b, speed: 1.5, vyBase: -4.5, gravity: 0, life: 0.22, scaleStart: 1.25 });
    this.emit(x + 0.14, y + 0.85, z + 0.28, 2, { color: 0x38bdf8, speed: 1.5, vyBase: -4.5, gravity: 0, life: 0.22, scaleStart: 1.15 });
  }

  update(dt, camera, worldSpeed, ambientType = 'dust', isPlaying = false) {
    // Ambient environmental motes
    this._ambientTimer += dt;
    if (this._ambientTimer > 0.06) {
      this._ambientTimer = 0;
      const colorMap = {
        dust: 0xe2e8f0,
        neon: Math.random() > 0.5 ? 0xff2a85 : 0x00e5ff,
        sunmote: 0xfef08a,
        steam: 0xd6d3d1,
        cyber: 0x00ffc8
      };
      this.emit((Math.random() - 0.5) * 18, 1.5 + Math.random() * 6, -24 - Math.random() * 25, 1, {
        color: colorMap[ambientType] || 0xffffff,
        speed: 1.2,
        vyBase: ambientType === 'steam' ? 2.6 : -0.6,
        gravity: 0,
        life: 1.4,
        scaleStart: ambientType === 'steam' ? 2.8 : 0.75,
        scaleEnd: ambientType === 'steam' ? 4.2 : 0.15
      });
    }

    const quat = camera.quaternion;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += (p.vz + (isPlaying ? worldSpeed * 0.55 : 0)) * dt;
      p.mesh.quaternion.copy(quat);

      const t = 1 - p.life / p.maxLife;
      p.mat.opacity = 1 - t;
      const s = p.scaleStart + (p.scaleEnd - p.scaleStart) * t;
      p.mesh.scale.setScalar(s);
    }
  }
}
