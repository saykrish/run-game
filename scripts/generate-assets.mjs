import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  buildCharacterModel,
  createCharacterAnimations,
  CHARACTER_SPECS
} from './lib/characterBuilder.mjs';
import {
  buildTrainModel,
  buildCoinModel,
  buildPowerUpModel
} from './lib/propBuilder.mjs';

// Minimal Node FileReader shim for GLTFExporter binary mode
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => {
        this.result = buf;
        this.onloadend?.();
      });
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const mime = blob.type || 'application/octet-stream';
        this.result = `data:${mime};base64,${Buffer.from(buf).toString('base64')}`;
        this.onloadend?.();
      });
    }
  };
}

const ROOT = process.cwd();
const MODELS_DIR = path.join(ROOT, 'public', 'assets', 'models');
const TEXTURES_DIR = path.join(ROOT, 'public', 'assets', 'textures');
const AUDIO_DIR = path.join(ROOT, 'public', 'assets', 'audio');

for (const dir of [MODELS_DIR, TEXTURES_DIR, AUDIO_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const exporter = new GLTFExporter();
const loader = new GLTFLoader();

function exportGLB(object3D, outPath, animations = []) {
  return new Promise((resolve, reject) => {
    exporter.parse(
      object3D,
      (result) => {
        const buffer = Buffer.from(result);
        fs.writeFileSync(outPath, buffer);
        // Verify roundtrip
        loader.parse(
          result,
          '',
          (gltf) => resolve({ bytes: buffer.byteLength, anims: gltf.animations.length }),
          (err) => reject(err)
        );
      },
      (err) => reject(err),
      { binary: true, animations }
    );
  });
}

// =========================================================
// Minimal Pure-JS PNG Encoder for public/assets/textures/
// =========================================================
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcBuf), 0);
  return Buffer.concat([len, t, data, crc]);
}

function writeRGBA_PNG(filePath, width, height, pixelFn) {
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    raw[rowStart] = 0; // filter type 0
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixelFn(x, y, width, height);
      const p = rowStart + 1 + x * 4;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const compressed = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
  fs.writeFileSync(filePath, png);
}

// =========================================================
// Minimal Pure-JS WAV Generator for public/assets/audio/
// =========================================================
function writeWAV(filePath, durationSec, sampleRate, sampleFn) {
  const numSamples = Math.floor(durationSec * sampleRate);
  const dataSize = numSamples * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // Mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const v = Math.max(-1, Math.min(1, sampleFn(t, durationSec)));
    buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(filePath, buf);
}

async function main() {
  console.log('=== Generating METRO RUSH 3D GLB Models ===');

  for (const spec of CHARACTER_SPECS) {
    const { group, bones } = buildCharacterModel(spec);
    const animations = createCharacterAnimations(bones);
    const outPath = path.join(MODELS_DIR, `char_${spec.id}.glb`);
    const res = await exportGLB(group, outPath, animations);
    console.log(`  [GLB] char_${spec.id}.glb -> ${(res.bytes / 1024).toFixed(1)} KB, ${res.anims} animations`);
  }

  for (const style of ['metro', 'freight', 'futuristic']) {
    const train = buildTrainModel(style);
    const outPath = path.join(MODELS_DIR, `train_${style}.glb`);
    const res = await exportGLB(train, outPath);
    console.log(`  [GLB] train_${style}.glb -> ${(res.bytes / 1024).toFixed(1)} KB`);
  }

  const coin = buildCoinModel();
  const coinRes = await exportGLB(coin, path.join(MODELS_DIR, 'coin.glb'));
  console.log(`  [GLB] coin.glb -> ${(coinRes.bytes / 1024).toFixed(1)} KB`);

  for (const pType of ['magnet', 'jetpack', 'superjump', 'multiplier', 'coinboost', 'shield']) {
    const pu = buildPowerUpModel(pType);
    const res = await exportGLB(pu, path.join(MODELS_DIR, `powerup_${pType}.glb`));
    console.log(`  [GLB] powerup_${pType}.glb -> ${(res.bytes / 1024).toFixed(1)} KB`);
  }

  console.log('=== Generating PBR PNG Textures ===');
  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };

  writeRGBA_PNG(path.join(TEXTURES_DIR, 'track_ballast.png'), 256, 256, (x, y) => {
    const n = hash(Math.floor(x / 2), Math.floor(y / 2));
    const n2 = hash(x, y);
    const base = 54 + Math.floor(n * 28 + n2 * 14);
    return [base + 4, base + 2, base, 255];
  });

  writeRGBA_PNG(path.join(TEXTURES_DIR, 'concrete_platform.png'), 256, 256, (x, y, w, h) => {
    const seam = x % 64 < 2 || y % 64 < 2 ? -18 : 0;
    const grit = Math.floor(hash(x, y) * 16);
    const v = Math.max(20, Math.min(255, 132 + seam + grit));
    return [v, v + 3, v + 8, 255];
  });

  writeRGBA_PNG(path.join(TEXTURES_DIR, 'hazard_stripes.png'), 256, 64, (x, y) => {
    const band = ((x + y) >> 5) & 1;
    return band ? [245, 185, 22, 255] : [26, 28, 36, 255];
  });
  console.log('  [PNG] Generated track_ballast.png, concrete_platform.png, hazard_stripes.png');

  console.log('=== Generating WAV Audio Assets ===');
  const sr = 22050;
  writeWAV(path.join(AUDIO_DIR, 'coin.wav'), 0.16, sr, (t, d) => {
    const freq = t < 0.065 ? 987.77 : 1318.51;
    const env = Math.exp(-t * 18);
    return (Math.sin(2 * Math.PI * freq * t) * 0.7 + Math.sin(4 * Math.PI * freq * t) * 0.25) * env * 0.6;
  });
  writeWAV(path.join(AUDIO_DIR, 'jump.wav'), 0.22, sr, (t, d) => {
    const f = 190 + t * 1400;
    const env = Math.exp(-t * 12) * (1 - t / d);
    return Math.sin(2 * Math.PI * f * t) * env * 0.55;
  });
  writeWAV(path.join(AUDIO_DIR, 'land.wav'), 0.14, sr, (t, d) => {
    const f = 120 * Math.exp(-t * 18);
    const noise = (Math.sin(t * 9200) * 0.35 + Math.sin(t * 4100) * 0.25);
    return (Math.sin(2 * Math.PI * f * t) * 0.7 + noise * 0.4) * Math.exp(-t * 24) * 0.65;
  });
  writeWAV(path.join(AUDIO_DIR, 'slide.wav'), 0.28, sr, (t, d) => {
    const n = Math.sin(t * 7100) * Math.cos(t * 3300);
    const sweep = Math.sin(2 * Math.PI * (340 - t * 650) * t);
    return (n * 0.45 + sweep * 0.35) * Math.sin((t / d) * Math.PI) * 0.45;
  });
  writeWAV(path.join(AUDIO_DIR, 'powerup.wav'), 0.42, sr, (t, d) => {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const idx = Math.min(3, Math.floor((t / d) * 4));
    const f = notes[idx];
    const env = (1 - t / d) * 0.7;
    return (Math.sin(2 * Math.PI * f * t) * 0.65 + Math.sin(4 * Math.PI * f * t) * 0.25) * env;
  });
  writeWAV(path.join(AUDIO_DIR, 'shield.wav'), 0.36, sr, (t, d) => {
    const f = 440 + Math.sin(t * 35) * 90;
    return Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 6) * 0.5;
  });
  writeWAV(path.join(AUDIO_DIR, 'crash.wav'), 0.45, sr, (t, d) => {
    const boom = Math.sin(2 * Math.PI * (95 * Math.exp(-t * 9)) * t);
    const crunch = Math.sin(t * 14321) * Math.cos(t * 5312);
    return (boom * 0.65 + crunch * 0.5) * Math.exp(-t * 7.5) * 0.75;
  });
  writeWAV(path.join(AUDIO_DIR, 'click.wav'), 0.06, sr, (t, d) => {
    return Math.sin(2 * Math.PI * 1100 * t) * Math.exp(-t * 65) * 0.45;
  });
  writeWAV(path.join(AUDIO_DIR, 'mission.wav'), 0.55, sr, (t, d) => {
    const chord = t < 0.18 ? 523.25 : t < 0.34 ? 659.25 : 1046.5;
    return (Math.sin(2 * Math.PI * chord * t) + 0.5 * Math.sin(2 * Math.PI * chord * 1.5 * t)) * Math.exp(-t * 4) * 0.45;
  });
  console.log('  [WAV] Generated 9 sound effect WAVs in public/assets/audio/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
