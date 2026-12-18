import * as THREE from 'three';

export class TextureFactory {
  constructor() {
    this.cache = new Map();
    this.loader = new THREE.TextureLoader();
  }

  async preload(onStep) {
    const pngs = [
      ['ballast_raw', './assets/textures/track_ballast.png', 4, 4],
      ['concrete_raw', './assets/textures/concrete_platform.png', 3, 3],
      ['hazard', './assets/textures/hazard_stripes.png', 2, 1]
    ];

    for (const [key, url, rx, ry] of pngs) {
      try {
        const tex = await this.loader.loadAsync(url);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(rx, ry);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        this.cache.set(key, tex);
      } catch (e) {
        console.warn(`Texture fallback for ${url}:`, e);
      }
      if (onStep) onStep();
    }

    // Stylized World Textures
    this.cache.set('ballast_warm', this.createBallastTexture('#b97d48', '#9c6233'));
    this.cache.set('ballast_dark', this.createBallastTexture('#2f3b52', '#1e2738'));
    this.cache.set('platform_tiles', this.createPlatformTiles('#ddd4c4', '#c5baa7'));
    this.cache.set('platform_dark', this.createPlatformTiles('#334155', '#1e293b'));
    this.cache.set('barrier_stripes', this.createBarrierStripes());

    // Branded Fictional Ad Billboards
    this.cache.set('ad_voltedge', this.createAdTexture('VOLT EDGE', 'HIGH VOLTAGE ENERGY', '#0f172a', '#00e5ff', '#ff5a36'));
    this.cache.set('ad_aerokicks', this.createAdTexture('AERO KICKS', 'STREETWEAR EDITION', '#2e1065', '#ff2a85', '#fde047'));
    this.cache.set('ad_hypertransit', this.createAdTexture('HYPER TRANSIT', 'METRO EXPRESS', '#064e3b', '#34d399', '#f8fafc'));
    this.cache.set('ad_sonicbrew', this.createAdTexture('SONIC BREW', 'FRESH ROAST', '#451a03', '#f59e0b', '#fef3c7'));

    // Warm Colorful Stylized Building Facades
    this.cache.set('building_cream', this.createStylizedFacade('#f3e5d0', '#38bdf8', '#d4bfa0', '#e07a5f'));
    this.cache.set('building_coral', this.createStylizedFacade('#d95d4b', '#7dd3fc', '#f4f1de', '#3d405b'));
    this.cache.set('building_cobalt', this.createStylizedFacade('#3d6cb9', '#bae6fd', '#e2e8f0', '#facc15'));
    this.cache.set('building_night', this.createNightFacade('#16203a', '#38bdf8', '#f43f5e'));
    this.cache.set('building_beach', this.createStylizedFacade('#fef3c7', '#38bdf8', '#ffffff', '#fb923c'));
    this.cache.set('building_industrial', this.createIndustrialTexture());
    this.cache.set('building_futuristic', this.createFuturisticFacade());
    this.cache.set('particle_glow', this.createGlowSprite());

    // Stylized Character Face Textures (matching CHARACTERS skin tones & eye colors!)
    this.cache.set('face_kai', this.createFaceTexture('#f4b68c', '#4a2c18', '#331d12'));
    this.cache.set('face_nova', this.createFaceTexture('#f7c5a5', '#7c3aed', '#3b1c32'));
    this.cache.set('face_blaze', this.createFaceTexture('#9c6142', '#d97706', '#1f1410'));
    this.cache.set('face_echo', this.createFaceTexture('#f0c2a2', '#0d9488', '#334155'));
    this.cache.set('face_rex', this.createFaceTexture('#b6724c', '#3b2416', '#1c1412'));
    this.cache.set('face_zephyr', this.createFaceTexture('#f5c4a3', '#0284c7', '#7c2d12'));
    this.cache.set('sneaker_sole', this.createSneakerSoleTexture());
  }

  get(key) {
    return this.cache.get(key) || null;
  }

  createFaceTexture(skinHex, irisHex, browHex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');

    // Warm skin base
    ctx.fillStyle = skinHex;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle facial shading & warm cheek blush
    const cheekGradL = ctx.createRadialGradient(178, 295, 6, 178, 295, 58);
    cheekGradL.addColorStop(0, 'rgba(244, 102, 82, 0.36)');
    cheekGradL.addColorStop(1, 'rgba(244, 102, 82, 0)');
    ctx.fillStyle = cheekGradL;
    ctx.fillRect(100, 220, 160, 150);

    const cheekGradR = ctx.createRadialGradient(334, 295, 6, 334, 295, 58);
    cheekGradR.addColorStop(0, 'rgba(244, 102, 82, 0.36)');
    cheekGradR.addColorStop(1, 'rgba(244, 102, 82, 0)');
    ctx.fillStyle = cheekGradR;
    ctx.fillRect(252, 220, 160, 150);

    // Expressive Cartoon Eyes (Remember canvas Y=0 is top, UV V=1 is top of head!)
    // Head loft V=0.35..0.65 is middle of face -> Canvas Y ~ 200..320
    const drawEye = (cx, isLeft) => {
      const cy = 246;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 26, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#1e1614';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 27, 22, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();

      ctx.fillStyle = irisHex;
      ctx.beginPath();
      ctx.arc(cx + (isLeft ? 2 : -2), cy + 1, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f0c0b';
      ctx.beginPath();
      ctx.arc(cx + (isLeft ? 2 : -2), cy + 1, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 5, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 6, cy + 5, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = browHex;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 24, cy - 32 + (isLeft ? 3 : -3));
      ctx.quadraticCurveTo(cx, cy - 41, cx + 24, cy - 32 + (isLeft ? -3 : 3));
      ctx.stroke();
    };

    drawEye(202, true);
    drawEye(310, false);

    // Subtle cute nose shadow under sculpted 3D nose
    ctx.fillStyle = 'rgba(130, 58, 34, 0.22)';
    ctx.beginPath();
    ctx.ellipse(256, 300, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Confident Friendly Smile
    ctx.strokeStyle = '#6b2d22';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(222, 348);
    ctx.quadraticCurveTo(256, 370, 290, 348);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  createSneakerSoleTexture() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#94a3b8';
    for (let y = 12; y < 248; y += 22) {
      ctx.fillRect(18, y, 220, 8);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createBallastTexture(c1, c2) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = c1;
    ctx.fillRect(0, 0, 256, 256);
    let seed = 77;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rand() > 0.5 ? c2 : 'rgba(255,255,255,0.09)';
      ctx.fillRect(rand() * 256, rand() * 256, 3 + rand() * 4, 3 + rand() * 4);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 6);
    tex.anisotropy = 8;
    return tex;
  }

  createPlatformTiles(base, grout) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = grout;
    ctx.lineWidth = 4;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(256, i);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 8);
    tex.anisotropy = 8;
    return tex;
  }

  createBarrierStripes() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#e63946';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x - 12, 64);
      ctx.lineTo(x - 36, 64);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  createAdTexture(brand, sub, bg, accent1, accent2) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, bg);
    grad.addColorStop(1, '#111827');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = accent1 + '44';
    for (let i = -1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 110, 0);
      ctx.lineTo(i * 110 + 48, 0);
      ctx.lineTo(i * 110 - 30, 256);
      ctx.lineTo(i * 110 - 78, 256);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = accent1;
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 236);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(brand, 256, 128);

    ctx.fillStyle = accent2;
    ctx.font = '700 22px sans-serif';
    ctx.fillText(sub, 256, 174);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  createStylizedFacade(wallHex, glassHex, trimHex, accentHex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d');

    ctx.fillStyle = wallHex;
    ctx.fillRect(0, 0, 256, 512);

    // Horizontal architectural ledge bands
    ctx.fillStyle = trimHex;
    for (let y = 0; y < 512; y += 128) {
      ctx.fillRect(0, y, 256, 10);
    }

    // Bright sky-reflecting framed windows
    const cols = 4;
    const rows = 8;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const wx = col * 64 + 14;
        const wy = r * 64 + 18;
        ctx.fillStyle = trimHex;
        ctx.fillRect(wx - 4, wy - 4, 42, 46);
        ctx.fillStyle = glassHex;
        ctx.fillRect(wx, wy, 34, 38);
        // Diagonal reflection gleam
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 16, wy);
        ctx.lineTo(wx, wy + 24);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Ground-floor accent band
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 488, 256, 24);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  createNightFacade(wallColor, winColor1, winColor2) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = wallColor;
    ctx.fillRect(0, 0, 256, 512);

    let seed = 42;
    const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

    for (let r = 0; r < 14; r++) {
      for (let c = 0; c < 6; c++) {
        const lit = rand() < 0.72;
        ctx.fillStyle = lit ? (rand() > 0.65 ? winColor2 : winColor1) : '#0b1120';
        ctx.fillRect(c * 42 + 7, r * 36 + 7, 28, 22);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createIndustrialTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#8b4a39';
    ctx.fillRect(0, 0, 256, 256);
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? '#a15844' : '#733b2d';
      ctx.fillRect(x, 0, 8, 256);
    }
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 220, 256, 16);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createFuturisticFacade() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 512);
    ctx.strokeStyle = '#00ffc8';
    ctx.lineWidth = 4;
    for (let y = 20; y < 512; y += 52) {
      ctx.beginPath();
      ctx.moveTo(12, y);
      ctx.lineTo(244, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#38bdf8';
    for (let x = 24; x < 240; x += 64) {
      ctx.fillRect(x, 0, 14, 512);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  createGlowSprite() {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  }
}
