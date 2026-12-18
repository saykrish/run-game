import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { GameState, STATES } from './GameState.js';
import { SaveSystem } from './SaveSystem.js';
import { DifficultySystem } from './DifficultySystem.js';
import { ScoreSystem } from './ScoreSystem.js';
import { MissionSystem } from './MissionSystem.js';
import { CollisionSystem } from './CollisionSystem.js';
import { GameLoop } from './GameLoop.js';

import { TextureFactory } from '../utils/TextureFactory.js';
import { ModelLoader } from '../utils/ModelLoader.js';
import { AudioManager } from '../audio/AudioManager.js';

import { Player } from '../player/Player.js';
import { PlayerController } from '../player/PlayerController.js';

import { Environment } from '../environment/Environment.js';
import { ParticleSystem } from '../environment/ParticleSystem.js';
import { CoinManager } from '../environment/CoinManager.js';
import { TrainManager } from '../environment/TrainManager.js';
import { ObstacleManager } from '../environment/ObstacleManager.js';
import { WorldManager } from '../environment/WorldManager.js';
import { PowerUpManager } from '../powerups/PowerUpManager.js';

import { UIManager } from '../ui/UIManager.js';

export class Game {
  constructor(canvas, uiRoot) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;

    this.gameState = new GameState();
    this.saveSystem = new SaveSystem();
    this.difficulty = new DifficultySystem();
    this.scoreSystem = new ScoreSystem(this.saveSystem);
    this.missionSystem = new MissionSystem(this.saveSystem);
    this.collisionSystem = new CollisionSystem();

    this.textureFactory = new TextureFactory();
    this.modelLoader = new ModelLoader();
    this.modelLoader.setTextureFactory(this.textureFactory);
    this.audioManager = new AudioManager(this.saveSystem);

    // Three.js Core
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 360);
    this.cameraLookAt = new THREE.Vector3(0, 1.3, -12);
    this.cameraShake = 0;
    this._menuOrbitAngle = 0;

    // Post-processing (Subtle crisp bloom on High quality only)
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.10,
      0.22,
      0.97
    );
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);

    this.ui = new UIManager(this.uiRoot, this._buildUIActions());

    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);
    this._onResize();

    this.loop = new GameLoop(
      (dt, t) => this._update(dt, t),
      () => this._render()
    );
  }

  async init() {
    this.gameState.setState(STATES.LOADING);
    this.ui.syncState(STATES.LOADING, this.saveSystem);

    let progress = 0;
    await this.textureFactory.preload(() => {
      progress += 0.04;
      this.ui.loading.setProgress(progress, 'GENERATING PBR TEXTURES');
    });

    await this.modelLoader.preload((ratio, key) => {
      this.ui.loading.setProgress(0.15 + ratio * 0.72, `LOADING ${key.toUpperCase()}`);
    });

    this.ui.loading.setProgress(0.92, 'INITIALIZING AUDIO ENGINE');
    await this.audioManager.preload();

    // Instantiate Gameplay & World Subsystems
    this.environment = new Environment(this.scene);
    this.particleSystem = new ParticleSystem(this.scene, this.textureFactory);
    this.coinManager = new CoinManager(this.scene, this.modelLoader, this.particleSystem);
    this.trainManager = new TrainManager(this.scene, this.modelLoader);
    this.obstacleManager = new ObstacleManager(this.scene, this.textureFactory);
    this.powerUpManager = new PowerUpManager(this.scene, this.modelLoader, this.saveSystem);
    this.worldManager = new WorldManager(
      this.scene,
      this.textureFactory,
      this.trainManager,
      this.obstacleManager,
      this.coinManager,
      this.powerUpManager
    );

    this.player = new Player(this.modelLoader);
    this.scene.add(this.player.group);
    this._wirePlayerHooks();

    this.controller = new PlayerController();
    this.controller.attach(this.canvas);
    this.controller.handlers = {
      left: () => this.player.switchLane(-1),
      right: () => this.player.switchLane(1),
      jump: () => this.player.jump(),
      slide: () => this.player.slide(),
      pause: () => this._togglePauseShortcut()
    };

    this.missionSystem.onMissionComplete = (m) => {
      this.audioManager.playSFX('mission', 0);
      this.ui.hud.showToast(`✓ Mission: ${m.title} (+${m.rewardCoins} 🪙)`);
    };
    this.missionSystem.onAchievementUnlock = (badge) => {
      this.ui.hud.showToast(`${badge.icon} Badge Unlocked: ${badge.name}!`);
    };

    // Apply initial theme, character, and graphics settings
    this.applyMapTheme(this.saveSystem.data.selectedMap);
    this.applySelectedCharacter();
    this.applyGraphicsSettings();

    this.ui.loading.setProgress(1, 'READY TO BOARD');
    await new Promise((r) => setTimeout(r, 320));

    this._enterMenuState(STATES.MAIN_MENU);
    this.loop.start();
  }

  _wirePlayerHooks() {
    this.player.onJump = () => {
      this.audioManager.playSFX('jump');
      this.missionSystem.recordJump();
      this.particleSystem.emitLandDust(this.player.position.x, this.player.position.y, this.player.position.z);
    };
    this.player.onLand = (impactVy) => {
      if (impactVy > 6) {
        this.audioManager.playSFX('land');
        this.particleSystem.emitLandDust(this.player.position.x, this.player.position.y, this.player.position.z);
        this.cameraShake = Math.max(this.cameraShake, 0.08);
      }
    };
    this.player.onSlide = () => {
      this.audioManager.playSFX('slide');
      this.missionSystem.recordSlide();
    };
    this.player.onLaneSwitch = () => {
      this.audioManager.playSFX('click', 0.14);
    };
  }

  _buildUIActions() {
    return {
      play: () => {
        this.audioManager.unlock();
        this.audioManager.playSFX('click');
        this.audioManager.startMusic();
        this.startRun();
      },
      pause: () => this.pauseGame(),
      resume: () => this.resumeGame(),
      restart: () => {
        this.audioManager.playSFX('click');
        this.startRun();
      },
      mainMenu: () => {
        this.audioManager.playSFX('click');
        this._enterMenuState(STATES.MAIN_MENU);
      },
      openCharacters: () => {
        this.audioManager.unlock();
        this.audioManager.playSFX('click');
        this._enterMenuState(STATES.CHARACTER_SELECT);
      },
      openMaps: () => {
        this.audioManager.playSFX('click');
        this.gameState.setState(STATES.MAP_SELECT);
        this.ui.syncState(STATES.MAP_SELECT, this.saveSystem);
      },
      openShop: () => {
        this.audioManager.playSFX('click');
        this.gameState.setState(STATES.SHOP);
        this.ui.syncState(STATES.SHOP, this.saveSystem);
      },
      openMissions: () => {
        this.audioManager.playSFX('click');
        this.gameState.setState(STATES.MISSIONS);
        this.ui.syncState(STATES.MISSIONS, this.saveSystem);
      },
      openSettings: () => {
        this.audioManager.playSFX('click');
        this.gameState.setState(STATES.SETTINGS);
        this.ui.syncState(STATES.SETTINGS, this.saveSystem);
      },
      back: () => {
        this.audioManager.playSFX('click');
        this.applySelectedCharacter();
        this._enterMenuState(STATES.MAIN_MENU);
      },
      previewCharacter: (charId) => {
        this.audioManager.playSFX('click');
        const outfit = this.saveSystem.data.equippedOutfits[charId] || 'default';
        this.player.loadCharacter(charId, outfit);
        this.player.animator.play('Victory', 0.12);
      },
      selectCharacter: (charId) => {
        this.audioManager.playSFX('powerup');
        this.saveSystem.data.selectedCharacter = charId;
        this.saveSystem.save();
        this.applySelectedCharacter();
      },
      unlockCharacter: (charId, cost) => {
        if (!this.saveSystem.spendCoins(cost)) return false;
        if (!this.saveSystem.data.unlockedCharacters.includes(charId)) {
          this.saveSystem.data.unlockedCharacters.push(charId);
        }
        this.saveSystem.data.selectedCharacter = charId;
        this.saveSystem.save();
        this.missionSystem.checkAchievements();
        this.audioManager.playSFX('mission');
        this.applySelectedCharacter();
        return true;
      },
      selectMap: (mapId) => {
        this.audioManager.playSFX('click');
        this.saveSystem.data.selectedMap = mapId;
        this.saveSystem.save();
        this.applyMapTheme(mapId);
      },
      unlockMap: (mapId, cost) => {
        if (!this.saveSystem.spendCoins(cost)) return false;
        if (!this.saveSystem.data.unlockedMaps.includes(mapId)) {
          this.saveSystem.data.unlockedMaps.push(mapId);
        }
        this.saveSystem.data.selectedMap = mapId;
        this.saveSystem.save();
        this.missionSystem.checkAchievements();
        this.audioManager.playSFX('mission');
        this.applyMapTheme(mapId);
        return true;
      },
      upgradePowerUp: (id, cost) => {
        if (!this.saveSystem.spendCoins(cost)) return false;
        this.saveSystem.data.powerUpLevels[id] = (this.saveSystem.data.powerUpLevels[id] || 1) + 1;
        this.saveSystem.save();
        this.audioManager.playSFX('powerup');
        return true;
      },
      unlockOutfit: (outfitId, cost) => {
        if (!this.saveSystem.spendCoins(cost)) return false;
        if (!this.saveSystem.data.unlockedOutfits.includes(outfitId)) {
          this.saveSystem.data.unlockedOutfits.push(outfitId);
        }
        this.saveSystem.data.equippedOutfits[this.saveSystem.data.selectedCharacter] = outfitId;
        this.saveSystem.save();
        this.audioManager.playSFX('mission');
        this.applySelectedCharacter();
        return true;
      },
      equipOutfit: (outfitId) => {
        this.audioManager.playSFX('click');
        this.saveSystem.data.equippedOutfits[this.saveSystem.data.selectedCharacter] = outfitId;
        this.saveSystem.save();
        this.applySelectedCharacter();
      },
      setMusicVol: (v) => {
        this.saveSystem.data.settings.musicVolume = v;
        this.saveSystem.save();
        this.audioManager.applySettings();
      },
      setSfxVol: (v) => {
        this.saveSystem.data.settings.sfxVolume = v;
        this.saveSystem.save();
        this.audioManager.applySettings();
      },
      toggleMute: () => {
        this.saveSystem.data.settings.muted = !this.saveSystem.data.settings.muted;
        this.saveSystem.save();
        this.audioManager.applySettings();
      },
      setQuality: (q) => {
        this.saveSystem.data.settings.graphicsQuality = q;
        this.saveSystem.save();
        this.applyGraphicsSettings();
      },
      toggleFullscreen: () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      },
      resetSave: () => {
        this.saveSystem.reset();
        this.applyMapTheme(this.saveSystem.data.selectedMap);
        this.applySelectedCharacter();
        this.applyGraphicsSettings();
      }
    };
  }

  applyMapTheme(mapId) {
    const theme = this.environment.applyTheme(mapId);
    this.worldManager.buildThemeWorld(theme);
  }

  applySelectedCharacter() {
    const charId = this.saveSystem.data.selectedCharacter;
    const outfitId = this.saveSystem.data.equippedOutfits[charId] || 'default';
    this.player.loadCharacter(charId, outfitId);
    this.player.position.set(0, 0, 0);
    this.player.modelContainer.rotation.set(0, 0, 0);
    this.player.animator.play('Idle', 0.15);
  }

  applyGraphicsSettings() {
    const q = this.saveSystem.data.settings.graphicsQuality;
    const pr = Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1);
    this.renderer.setPixelRatio(pr);
    this.environment.applyGraphicsQuality(q);
    this.useBloom = q === 'high';
  }

  _enterMenuState(state) {
    this.controller.enabled = false;
    this.trainManager.reset();
    this.obstacleManager.reset();
    this.coinManager.reset();
    this.powerUpManager.reset();
    this.player.position.set(0, 0, 0);
    this.player.modelContainer.rotation.set(0, 0, 0);
    this.player.shieldMesh.visible = false;
    this.player.magnetRing.visible = false;
    this.player.jetpackAttach.visible = false;
    this.player.animator.play(state === STATES.CHARACTER_SELECT ? 'Victory' : 'Idle', 0.15);

    this.gameState.setState(state);
    this.ui.syncState(state, this.saveSystem);
  }

  startRun() {
    this.difficulty.reset();
    this.scoreSystem.reset();
    this.missionSystem.resetRun();

    this.trainManager.reset();
    this.obstacleManager.reset();
    this.coinManager.reset();
    this.powerUpManager.reset();
    this.worldManager.resetRun();

    this.applySelectedCharacter();
    this.player.resetForRun();
    this.controller.enabled = true;
    this._gameOverPending = false;

    this.gameState.setState(STATES.PLAYING);
    this.ui.syncState(STATES.PLAYING, this.saveSystem);
  }

  pauseGame() {
    if (!this.gameState.is(STATES.PLAYING) || this._gameOverPending) return;
    this.controller.enabled = false;
    this.gameState.setState(STATES.PAUSED);
    this.ui.syncState(STATES.PAUSED, this.saveSystem);
  }

  resumeGame() {
    if (!this.gameState.is(STATES.PAUSED)) return;
    this.controller.enabled = true;
    this.gameState.setState(STATES.PLAYING);
    this.ui.syncState(STATES.PLAYING, this.saveSystem);
  }

  _togglePauseShortcut() {
    if (this.gameState.is(STATES.PLAYING)) this.pauseGame();
    else if (this.gameState.is(STATES.PAUSED)) this.resumeGame();
  }

  _handleCrash(source) {
    if (this.player.isDead || this._gameOverPending) return;

    if (this.player.hasShield) {
      this.powerUpManager.consumeShield(this.player);
      this.particleSystem.emitShieldBreak(this.player.position.x, this.player.position.y, this.player.position.z);
      this.audioManager.playSFX('shield');
      this.cameraShake = 0.42;
      // Clear collided hazard cleanly so player keeps running
      if (source) {
        source.active = false;
        source.mesh.visible = false;
      }
      this.ui.hud.showToast('🛡️ Shield Absorbed Impact!');
      return;
    }

    this._gameOverPending = true;
    this.controller.enabled = false;
    this.player.triggerCrash();
    this.particleSystem.emitCrash(this.player.position.x, this.player.position.y, this.player.position.z);
    this.audioManager.playSFX('crash');
    this.cameraShake = 0.65;

    setTimeout(() => {
      if (!this.gameState.is(STATES.PLAYING)) return;
      const summary = this.scoreSystem.commitRun();
      this.missionSystem.checkAchievements(summary.finalScore);
      this.ui.gameOver.setSummary(summary, this.saveSystem, this.missionSystem.runCompletedMissions);
      this.gameState.setState(STATES.GAME_OVER);
      this.ui.syncState(STATES.GAME_OVER, this.saveSystem);
    }, 900);
  }

  _update(dt, time) {
    const state = this.gameState.current;

    if (state === STATES.LOADING) return;
    if (state === STATES.PAUSED) return;

    const isPlaying = state === STATES.PLAYING && !this._gameOverPending;
    const speed = isPlaying ? this.difficulty.currentSpeed : 0;

    // 1. Update World, Trains, Obstacles, Coins, Power-ups
    this.worldManager.update(
      dt,
      speed,
      time,
      this.difficulty,
      isPlaying,
      this.player.isJetpackActive
    );

    if (isPlaying) {
      this.difficulty.update(this.scoreSystem.distance);
      this.scoreSystem.update(dt, speed);
      this.missionSystem.recordDistance(this.scoreSystem.distance);

      this.trainManager.update(dt, speed, () => this.missionSystem.recordObstacleAvoided());
      this.obstacleManager.update(dt, speed, time, () => this.missionSystem.recordObstacleAvoided());

      this.coinManager.update(dt, speed, this.player, (laneIdx) => {
        const gained = this.scoreSystem.collectCoin(1);
        this.missionSystem.recordCoin(laneIdx, gained);
        this.audioManager.playSFX('coin');
      });

      this.powerUpManager.update(
        dt,
        speed,
        this.player,
        this.scoreSystem,
        this.particleSystem,
        () => {
          this.audioManager.playSFX('powerup');
          this.missionSystem.recordPowerUp();
        }
      );

      // Check Collisions & Train-roof elevation
      const hit = this.collisionSystem.checkHazards(
        this.player,
        this.obstacleManager.pool,
        this.trainManager.pool
      );

      let groundElev = 0;
      if (hit) {
        if (hit.type === 'roof') {
          groundElev = hit.roofY;
        } else if (hit.type === 'stumble') {
          if (this.player.stumbleTimer <= 0) {
            this.player.triggerStumble(true);
            this.audioManager.playSFX('land');
            this.cameraShake = Math.max(this.cameraShake, 0.25);
          }
        } else if (hit.type === 'crash') {
          this._handleCrash(hit.source);
        }
      }

      this.player.update(dt, speed, groundElev);
      this.ui.hud.update(this.scoreSystem, this.powerUpManager);
    } else {
      // Animate character in menus / crash pose
      this.player.animator.update(dt);
    }

    this.particleSystem.update(
      dt,
      this.camera,
      speed,
      this.environment.currentTheme?.ambientParticle || 'dust',
      isPlaying
    );

    this._updateCamera(dt, state, speed);
  }

  _updateCamera(dt, state, speed) {
    if (
      state === STATES.MAIN_MENU ||
      state === STATES.CHARACTER_SELECT ||
      state === STATES.MAP_SELECT ||
      state === STATES.SHOP ||
      state === STATES.MISSIONS ||
      state === STATES.SETTINGS
    ) {
      // Showcase Front-3/4 Orbit Camera facing the character's stylized face & streetwear!
      this._menuOrbitAngle += dt * 0.42;
      const radius = state === STATES.CHARACTER_SELECT ? 2.75 : 3.15;
      const angle = state === STATES.CHARACTER_SELECT ? Math.sin(this._menuOrbitAngle) * 0.65 : 0.35;
      const cx = Math.sin(angle) * radius - (state === STATES.MAIN_MENU ? 0.35 : 0);
      const cz = -Math.cos(angle) * radius;
      this.camera.position.lerp(new THREE.Vector3(cx, 1.32, cz), Math.min(1, dt * 6));
      this.cameraLookAt.lerp(new THREE.Vector3(0, 0.92, 0), Math.min(1, dt * 6));
      this.camera.lookAt(this.cameraLookAt);
      this.camera.fov += (46 - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
      return;
    }

    // Polished Subway-Surfers-Grade Third-Person Chase Camera
    // Elevated perspective looking down the 3 railway tracks so character, sneaker kicks, coins & upcoming trains are crystal clear!
    const px = this.player.position.x;
    const py = this.player.position.y;
    const slideDrop = this.player.isSliding ? -0.35 : 0;
    const targetCamX = px * 0.58;
    const targetCamY = 4.35 + py * 0.62 + slideDrop;
    const targetCamZ = this.player.isJetpackActive ? 7.4 : 5.85;

    this.camera.position.x += (targetCamX - this.camera.position.x) * Math.min(1, dt * 12);
    this.camera.position.y += (targetCamY - this.camera.position.y) * Math.min(1, dt * 10);
    this.camera.position.z += (targetCamZ - this.camera.position.z) * Math.min(1, dt * 8);

    if (this.cameraShake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake;
      this.cameraShake *= Math.pow(0.02, dt);
    } else {
      this.cameraShake = 0;
    }

    const lookX = px * 0.42;
    const lookY = 1.32 + py * 0.45;
    this.cameraLookAt.set(lookX, lookY, -13.5);
    this.camera.lookAt(this.cameraLookAt);

    const targetFov = 62 + Math.max(0, speed - 16.5) * 0.35 + (this.player.isJetpackActive ? 5 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 5);
    this.camera.updateProjectionMatrix();
  }

  _render() {
    if (this.useBloom) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }
}
