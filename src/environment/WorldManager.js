import * as THREE from 'three';
import { CHUNK_COUNT, CHUNK_LENGTH, TrackGenerator } from './TrackGenerator.js';

export class WorldManager {
  constructor(scene, textureFactory, trainManager, obstacleManager, coinManager, powerUpManager) {
    this.scene = scene;
    this.trackGen = new TrackGenerator(textureFactory);
    this.trainManager = trainManager;
    this.obstacleManager = obstacleManager;
    this.coinManager = coinManager;
    this.powerUpManager = powerUpManager;

    this.chunksGroup = new THREE.Group();
    this.chunksGroup.name = 'TrackChunks';
    scene.add(this.chunksGroup);

    this.chunks = [];
    this.currentTheme = null;
    this.spawnDistCursor = 24;
    this.chunkCounter = 0;
  }

  buildThemeWorld(theme) {
    this.currentTheme = theme;
    while (this.chunksGroup.children.length > 0) {
      this.chunksGroup.remove(this.chunksGroup.children[0]);
    }
    this.chunks = [];
    this.chunkCounter = 0;

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const zCenter = 15 - i * CHUNK_LENGTH;
      const chunk = this.trackGen.buildChunk(this.chunkCounter++, theme);
      chunk.position.z = zCenter;
      this.chunksGroup.add(chunk);
      this.chunks.push(chunk);
    }
  }

  resetRun() {
    this.spawnDistCursor = 22;
  }

  update(dt, worldSpeed, time, difficulty, isPlaying, isJetpackActive) {
    const scrollSpeed = isPlaying ? worldSpeed : 0;

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      chunk.position.z += scrollSpeed * dt;
    }

    // Recycle chunks that pass behind camera
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      if (chunk.position.z > CHUNK_LENGTH * 1.15) {
        let minZ = Infinity;
        for (const c of this.chunks) {
          if (c.position.z < minZ) minZ = c.position.z;
        }
        chunk.position.z = minZ - CHUNK_LENGTH;
      }
    }

    if (!isPlaying) return;

    // Procedural Hazard, Coin & Power-Up Pattern Spawner
    this.spawnDistCursor -= worldSpeed * dt;
    if (this.spawnDistCursor <= 0) {
      const gap = this._spawnNextWave(difficulty, isJetpackActive);
      this.spawnDistCursor = gap;
    }
  }

  _spawnNextWave(difficulty, isJetpackActive) {
    const spawnZ = -135;
    const minGap = difficulty.getMinPatternGap();

    if (isJetpackActive) {
      this.coinManager.spawnPattern(spawnZ, 'sky_jetpack', 1);
      return 22;
    }

    const styles = this.currentTheme.trainStyles;
    const trainStyle = styles[Math.floor(Math.random() * styles.length)];

    // Pick 1 or 2 lanes for obstacles, ALWAYS leaving at least 1 clear or jumpable/slidable lane!
    const lanes = [0, 1, 2];
    const roll = Math.random();

    if (roll < 0.28) {
      // Train(s) pattern + optional ramp onto train roof + safe lane with coins
      const trainLane = lanes[Math.floor(Math.random() * 3)];
      const moving = Math.random() < difficulty.movingTrainChance;
      const withRamp = !moving && Math.random() < 0.45;
      this.trainManager.spawnTrain(trainLane, spawnZ, trainStyle, moving, 11 + difficulty.tier * 1.4, withRamp);

      if (withRamp) {
        // Place rooftop coins above the train!
        for (let i = -2; i <= 2; i++) {
          this.coinManager.spawnCoin(
            trainLane === 0 ? -2.6 : trainLane === 2 ? 2.6 : 0,
            4.1,
            spawnZ + i * 2.1,
            trainLane
          );
        }
      }

      const safeLane = (trainLane + 1 + Math.floor(Math.random() * 2)) % 3;
      this.coinManager.spawnPattern(spawnZ + 2, Math.random() > 0.45 ? 'line' : 'curve', safeLane);

      if (Math.random() < difficulty.hazardDensity * 0.65) {
        const thirdLane = 3 - trainLane - safeLane;
        const obsKind = Math.random() > 0.5 ? 'low_barrier' : 'high_barrier';
        this.obstacleManager.spawn(obsKind, thirdLane, spawnZ);
      }
      return Math.max(minGap, 22);
    }

    if (roll < 0.62) {
      // Varied barrier/roadblock/cargo/signal wave across 1 or 2 lanes
      const primaryLane = Math.floor(Math.random() * 3);
      const kinds = ['low_barrier', 'high_barrier', 'roadblock', 'cargo', 'signal_post', 'tunnel_pillar'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      this.obstacleManager.spawn(kind, primaryLane, spawnZ);

      if (kind === 'low_barrier' || kind === 'roadblock') {
        this.coinManager.spawnPattern(spawnZ + 3.8, 'jump_arc', primaryLane);
      } else {
        const coinLane = (primaryLane + 1) % 3;
        this.coinManager.spawnPattern(spawnZ + 2, 'line', coinLane);
      }

      if (Math.random() < difficulty.hazardDensity * 0.7) {
        const secondLane = (primaryLane + 1 + Math.floor(Math.random() * 2)) % 3;
        const secondKind = Math.random() > 0.5 ? 'low_barrier' : 'high_barrier';
        this.obstacleManager.spawn(secondKind, secondLane, spawnZ);
      }

      // Chance to spawn Power-Up in clear lane!
      if (Math.random() < 0.24) {
        const puLane = (primaryLane + 2) % 3;
        this.powerUpManager.spawnRandom(puLane, spawnZ - 6);
      }
      return minGap;
    }

    if (roll < 0.80) {
      // Track Gap or Moving Drone special hazard!
      const lane = Math.floor(Math.random() * 3);
      if (Math.random() > 0.42) {
        this.obstacleManager.spawn('gap', lane, spawnZ);
        this.coinManager.spawnPattern(spawnZ + 3.5, 'jump_arc', lane);
      } else {
        this.obstacleManager.spawn('moving_drone', lane, spawnZ);
        this.coinManager.spawnPattern(spawnZ + 2, 'triple', 1);
      }
      return minGap + 3;
    }

    // Coin Showcase + PowerUp wave
    this.coinManager.spawnPattern(spawnZ, Math.random() > 0.5 ? 'curve' : 'triple', 1);
    if (Math.random() < 0.45) {
      this.powerUpManager.spawnRandom(Math.floor(Math.random() * 3), spawnZ - 10);
    }
    return minGap;
  }
}
