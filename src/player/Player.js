import * as THREE from 'three';
import { PlayerAnimation } from './PlayerAnimation.js';
import { OUTFIT_SKINS } from './CharacterData.js';

export const LANE_WIDTH = 2.6;
export const LANE_X = [-LANE_WIDTH, 0, LANE_WIDTH];

export const MOVE_STATE = {
  IDLE: 'IDLE',
  RUNNING: 'RUNNING',
  JUMP_START: 'JUMP_START',
  JUMP_AIR: 'JUMP_AIR',
  LANDING: 'LANDING',
  SLIDING: 'SLIDING',
  STUMBLING: 'STUMBLING',
  JETPACK: 'JETPACK',
  DEAD: 'DEAD'
};

export class Player {
  constructor(modelLoader) {
    this.modelLoader = modelLoader;
    this.group = new THREE.Group();
    this.group.name = 'PlayerRoot';

    this.modelContainer = new THREE.Group();
    this.group.add(this.modelContainer);

    this.animator = new PlayerAnimation();
    this.animator.onClipComplete = (clipName) => this._handleClipComplete(clipName);

    // Formal Movement State Machine
    this.moveState = MOVE_STATE.IDLE;

    // Exact Deterministic Three-Lane Interpolation
    this.laneIndex = 1;
    this.prevLaneIndex = 1;
    this.laneFromX = 0;
    this.laneToX = 0;
    this.laneTimer = 1;
    this.laneDuration = 0.135;
    this.isLaneSwitching = false;

    // Vertical Physics
    this.position = this.group.position;
    this.velocityY = 0;
    this.gravity = -44;
    this.jumpForce = 15.6;
    this.superJumpMultiplier = 1.36;
    this.isGrounded = true;
    this.groundY = 0;

    // Timers
    this.slideTimer = 0;
    this.slideDuration = 0.66;
    this.stumbleTimer = 0;
    this.bufferedAction = null;
    this.bufferTimer = 0;

    // Power-up flags
    this.hasShield = false;
    this.isJetpackActive = false;
    this.isSuperJumpActive = false;
    this.isMagnetActive = false;

    this._buildVFXAttachments();

    this.currentCharId = null;
    this.currentOutfitId = 'default';
    this.onJump = null;
    this.onLand = null;
    this.onSlide = null;
    this.onLaneSwitch = null;
  }

  get isSliding() {
    return this.moveState === MOVE_STATE.SLIDING;
  }

  get isDead() {
    return this.moveState === MOVE_STATE.DEAD;
  }

  _handleClipComplete(clipName) {
    if (this.isDead || this.isJetpackActive) return;

    if (clipName === 'JumpStart') {
      if (!this.isGrounded) {
        this.moveState = MOVE_STATE.JUMP_AIR;
        this.animator.play('JumpAir', 0.08);
      }
    } else if (clipName === 'Land' || clipName === 'Recover' || clipName === 'LaneLeft' || clipName === 'LaneRight') {
      if (this.isGrounded && this.moveState !== MOVE_STATE.SLIDING) {
        this.moveState = MOVE_STATE.RUNNING;
        this.animator.play('Run', 0.10);
      }
    } else if (clipName === 'Stumble') {
      if (this.isGrounded) {
        this.animator.play('Recover', 0.08);
      }
    }
  }

  _buildVFXAttachments() {
    const shieldGeo = new THREE.SphereGeometry(1.08, 22, 16);
    const shieldMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00bcd4,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
      depthWrite: false
    });
    this.shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    this.shieldMesh.position.set(0, 0.88, 0);
    this.shieldMesh.visible = false;
    this.group.add(this.shieldMesh);

    const wireGeo = new THREE.IcosahedronGeometry(1.10, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      wireframe: true,
      transparent: true,
      opacity: 0.35
    });
    this.shieldWire = new THREE.Mesh(wireGeo, wireMat);
    this.shieldMesh.add(this.shieldWire);

    const magGeo = new THREE.TorusGeometry(0.92, 0.032, 8, 28);
    magGeo.rotateX(Math.PI / 2);
    const magMat = new THREE.MeshBasicMaterial({ color: 0xff3b6b, transparent: true, opacity: 0.72 });
    this.magnetRing = new THREE.Mesh(magGeo, magMat);
    this.magnetRing.position.set(0, 0.82, 0);
    this.magnetRing.visible = false;
    this.group.add(this.magnetRing);

    this.jetpackAttach = this.modelLoader.cloneStatic('powerup_jetpack') || new THREE.Group();
    this.jetpackAttach.scale.setScalar(1.1);
    this.jetpackAttach.position.set(0, 1.08, 0.22);
    this.jetpackAttach.visible = false;
    this.group.add(this.jetpackAttach);
  }

  loadCharacter(charId, outfitId = 'default') {
    this.currentCharId = charId;
    this.currentOutfitId = outfitId;

    while (this.modelContainer.children.length > 0) {
      this.modelContainer.remove(this.modelContainer.children[0]);
    }

    const { scene, animations } = this.modelLoader.cloneCharacter(charId);
    this.modelContainer.add(scene);
    this.applyOutfitSkin(outfitId);
    this.animator.bind(scene, animations);
  }

  applyOutfitSkin(outfitId) {
    this.currentOutfitId = outfitId;
    const skin = OUTFIT_SKINS.find((s) => s.id === outfitId);
    const root = this.modelContainer.children[0];
    if (!root) return;

    if (!skin || !skin.colors) {
      const fresh = this.modelLoader.cloneCharacter(this.currentCharId);
      const colorMap = new Map();
      fresh.scene.traverse((o) => {
        if (o.isMesh && o.material) colorMap.set(o.name, o.material.color.clone());
      });
      root.traverse((o) => {
        if (o.isMesh && colorMap.has(o.name)) {
          o.material.color.copy(colorMap.get(o.name));
        }
      });
      return;
    }

    const c = skin.colors;
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      if (obj.name === 'TopMesh') obj.material.color.setHex(c.top);
      else if (obj.name === 'VestMesh') obj.material.color.setHex(c.accent);
      else if (obj.name === 'BottomMesh') obj.material.color.setHex(c.bottom);
      else if (obj.name === 'ShoesMesh') obj.material.color.setHex(c.shoes);
      else if (obj.name === 'BackpackMesh') obj.material.color.setHex(c.backpack);
    });
  }

  resetForRun() {
    this.moveState = MOVE_STATE.RUNNING;
    this.laneIndex = 1;
    this.prevLaneIndex = 1;
    this.laneFromX = 0;
    this.laneToX = 0;
    this.laneTimer = 1;
    this.isLaneSwitching = false;

    this.position.set(0, 0, 0);
    this.modelContainer.rotation.set(0, 0, 0);
    this.velocityY = 0;
    this.isGrounded = true;
    this.groundY = 0;
    this.slideTimer = 0;
    this.stumbleTimer = 0;
    this.bufferedAction = null;
    this.bufferTimer = 0;

    this.hasShield = false;
    this.isJetpackActive = false;
    this.isSuperJumpActive = false;
    this.isMagnetActive = false;
    this.shieldMesh.visible = false;
    this.magnetRing.visible = false;
    this.jetpackAttach.visible = false;

    this.animator.play('Run', 0.10);
  }

  switchLane(delta) {
    if (this.isDead) return;
    const nextLane = Math.max(0, Math.min(2, this.laneIndex + delta));
    if (nextLane === this.laneIndex) return;

    this.prevLaneIndex = this.laneIndex;
    this.laneIndex = nextLane;
    this.laneFromX = this.position.x;
    this.laneToX = LANE_X[this.laneIndex];
    this.laneTimer = 0;
    this.isLaneSwitching = true;
    this.onLaneSwitch?.(delta);

    if (this.isGrounded && !this.isSliding && !this.isJetpackActive) {
      this.animator.play(delta < 0 ? 'LaneLeft' : 'LaneRight', 0.06);
    }
  }

  jump() {
    if (this.isDead || this.isJetpackActive) return;
    if (!this.isGrounded) {
      this.bufferedAction = 'jump';
      this.bufferTimer = 0.16;
      return;
    }
    this._executeJump();
  }

  _executeJump() {
    this.isGrounded = false;
    this.slideTimer = 0;
    this.moveState = MOVE_STATE.JUMP_START;
    const boost = this.isSuperJumpActive ? this.superJumpMultiplier : 1.0;
    this.velocityY = this.jumpForce * boost;
    this.animator.play('JumpStart', 0.05);
    this.onJump?.(this.isSuperJumpActive);
  }

  slide() {
    if (this.isDead || this.isJetpackActive) return;
    if (!this.isGrounded) {
      // Fast-fall slam directly into slide on touchdown!
      this.velocityY = Math.min(this.velocityY, -32);
      this.bufferedAction = 'slide';
      this.bufferTimer = 0.25;
      return;
    }
    this._executeSlide();
  }

  _executeSlide() {
    if (this.moveState === MOVE_STATE.SLIDING) {
      this.slideTimer = this.slideDuration;
      return;
    }
    this.moveState = MOVE_STATE.SLIDING;
    this.slideTimer = this.slideDuration;
    this.animator.play('Slide', 0.07);
    this.onSlide?.();
  }

  triggerStumble(pushBackLane = false) {
    if (this.isDead) return;
    if (pushBackLane) {
      this.laneIndex = this.prevLaneIndex;
      this.laneFromX = this.position.x;
      this.laneToX = LANE_X[this.laneIndex];
      this.laneTimer = 0;
    }
    this.moveState = MOVE_STATE.STUMBLING;
    this.stumbleTimer = 0.45;
    this.animator.play('Stumble', 0.05);
  }

  triggerCrash() {
    this.moveState = MOVE_STATE.DEAD;
    this.isJetpackActive = false;
    this.jetpackAttach.visible = false;
    this.shieldMesh.visible = false;
    this.magnetRing.visible = false;
    this.modelContainer.rotation.set(0, 0, 0);
    this.animator.play('Crash', 0.07);
  }

  setJetpack(active) {
    this.isJetpackActive = active;
    this.jetpackAttach.visible = active;
    if (active) {
      this.isGrounded = false;
      this.moveState = MOVE_STATE.JETPACK;
      this.animator.play('Jetpack', 0.14);
    } else {
      this.velocityY = 0;
      if (!this.isDead) {
        this.moveState = MOVE_STATE.JUMP_AIR;
        this.animator.play('JumpAir', 0.12);
      }
    }
  }

  update(dt, runSpeed, groundElevation = 0) {
    this.groundY = groundElevation;

    if (this.bufferTimer > 0) {
      this.bufferTimer -= dt;
      if (this.bufferTimer <= 0) this.bufferedAction = null;
    }

    // 1. Crisp, Drift-Free Deterministic Lane Transition (Ease-out cubic)
    if (this.laneTimer < 1) {
      this.laneTimer = Math.min(1, this.laneTimer + dt / this.laneDuration);
      const ease = 1 - Math.pow(1 - this.laneTimer, 3);
      this.position.x = this.laneFromX + (this.laneToX - this.laneFromX) * ease;
      const velDir = (this.laneToX - this.laneFromX) * (1 - this.laneTimer);
      const targetTiltZ = THREE.MathUtils.clamp(-velDir * 0.08, -0.22, 0.22);
      this.modelContainer.rotation.z += (targetTiltZ - this.modelContainer.rotation.z) * Math.min(1, dt * 18);
      this.isLaneSwitching = this.laneTimer < 0.85;
    } else {
      this.position.x = this.laneToX;
      this.isLaneSwitching = false;
      this.modelContainer.rotation.z += (0 - this.modelContainer.rotation.z) * Math.min(1, dt * 18);
    }

    // Ensure character stays strictly forward-aligned (no unwanted yaw/pitch drift)
    this.modelContainer.rotation.x = 0;
    this.modelContainer.rotation.y = 0;

    // 2. Vertical & State Physics
    if (!this.isDead) {
      if (this.isJetpackActive) {
        const targetY = 5.2;
        this.position.y += (targetY - this.position.y) * Math.min(1, dt * 6);
      } else {
        if (!this.isGrounded || this.position.y > this.groundY + 0.02) {
          this.isGrounded = false;
          this.velocityY += this.gravity * dt;
          this.position.y += this.velocityY * dt;
          if (this.position.y <= this.groundY) {
            this.position.y = this.groundY;
            const impactVy = Math.abs(this.velocityY);
            this.velocityY = 0;
            this.isGrounded = true;
            this.onLand?.(impactVy);

            if (this.bufferedAction === 'jump') {
              this.bufferedAction = null;
              this._executeJump();
            } else if (this.bufferedAction === 'slide') {
              this.bufferedAction = null;
              this._executeSlide();
            } else {
              this.moveState = MOVE_STATE.LANDING;
              this.animator.play('Land', 0.05);
            }
          }
        } else {
          this.position.y = this.groundY;
        }

        if (this.moveState === MOVE_STATE.SLIDING) {
          this.slideTimer -= dt;
          if (this.slideTimer <= 0) {
            this.moveState = this.isGrounded ? MOVE_STATE.RUNNING : MOVE_STATE.JUMP_AIR;
            if (this.isGrounded) this.animator.play('Run', 0.12);
          }
        }
      }

      if (this.stumbleTimer > 0) {
        this.stumbleTimer -= dt;
      }

      this.animator.setRunSpeedScale(runSpeed);
    }

    if (this.shieldMesh.visible) {
      this.shieldWire.rotation.y += dt * 1.4;
      this.shieldWire.rotation.x += dt * 0.7;
    }
    if (this.magnetRing.visible) {
      this.magnetRing.rotation.z += dt * 4.5;
      const pulse = 1 + Math.sin(performance.now() * 0.01) * 0.08;
      this.magnetRing.scale.set(pulse, pulse, 1);
    }

    this.animator.update(dt);
  }
}
