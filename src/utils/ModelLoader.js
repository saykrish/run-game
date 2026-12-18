import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export class ModelLoader {
  constructor() {
    this.loader = new GLTFLoader();
    this.cache = new Map();
    this.textureFactory = null;
  }

  setTextureFactory(tf) {
    this.textureFactory = tf;
  }

  async preload(onProgress) {
    const manifest = [
      ['char_kai', './assets/models/char_kai.glb'],
      ['char_nova', './assets/models/char_nova.glb'],
      ['char_blaze', './assets/models/char_blaze.glb'],
      ['char_echo', './assets/models/char_echo.glb'],
      ['char_rex', './assets/models/char_rex.glb'],
      ['char_zephyr', './assets/models/char_zephyr.glb'],
      ['train_metro', './assets/models/train_metro.glb'],
      ['train_freight', './assets/models/train_freight.glb'],
      ['train_futuristic', './assets/models/train_futuristic.glb'],
      ['coin', './assets/models/coin.glb'],
      ['powerup_magnet', './assets/models/powerup_magnet.glb'],
      ['powerup_jetpack', './assets/models/powerup_jetpack.glb'],
      ['powerup_superjump', './assets/models/powerup_superjump.glb'],
      ['powerup_multiplier', './assets/models/powerup_multiplier.glb'],
      ['powerup_coinboost', './assets/models/powerup_coinboost.glb'],
      ['powerup_shield', './assets/models/powerup_shield.glb']
    ];

    let loaded = 0;
    for (const [key, url] of manifest) {
      const gltf = await this.loader.loadAsync(url);
      gltf.scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      this.cache.set(key, gltf);
      loaded++;
      if (onProgress) onProgress(loaded / manifest.length, key);
    }
  }

  cloneCharacter(charId) {
    const gltf = this.cache.get(`char_${charId}`) || this.cache.get('char_kai');
    const scene = SkeletonUtils.clone(gltf.scene);

    const faceTex = this.textureFactory?.get(`face_${charId}`) || this.textureFactory?.get('face_kai');
    const soleTex = this.textureFactory?.get('sneaker_sole');

    scene.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        obj.material = obj.material.clone();
        if (obj.name === 'HeadFaceMesh' && faceTex) {
          obj.material.map = faceTex;
          obj.material.color.setHex(0xffffff);
          obj.material.needsUpdate = true;
        } else if (obj.name === 'ShoeSoleMesh' && soleTex) {
          obj.material.map = soleTex;
          obj.material.needsUpdate = true;
        }
      }
    });
    return {
      scene,
      animations: gltf.animations
    };
  }

  cloneStatic(key) {
    const gltf = this.cache.get(key);
    if (!gltf) return null;
    return gltf.scene.clone(true);
  }
}
