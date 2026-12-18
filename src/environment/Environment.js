import * as THREE from 'three';
import { getMapTheme } from './MapThemes.js';

export class Environment {
  constructor(scene) {
    this.scene = scene;
    this.currentTheme = null;

    const skyGeo = new THREE.SphereGeometry(280, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x1b7ced) },
        bottomColor: { value: new THREE.Color(0xbde7ff) }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          float t = clamp(h * 1.4 + 0.14, 0.0, 1.0);
          gl_FragColor = vec4(mix(bottomColor, topColor, pow(t, 0.72)), 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    scene.add(this.skyDome);

    // Bright, warm, stylized lighting so character faces, buildings, and trains pop cleanly!
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x9c7a5b, 1.3);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5de, 2.3);
    this.sunLight.position.set(16, 28, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 115;
    const d = 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    scene.add(this.sunLight);

    // Soft Front-Left Fill Light so menu character & oncoming trains never have muddy dark faces
    this.fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.95);
    this.fillLight.position.set(-14, 12, -16);
    scene.add(this.fillLight);
  }

  applyTheme(themeId) {
    const theme = getMapTheme(themeId);
    this.currentTheme = theme;

    this.skyMat.uniforms.topColor.value.setHex(theme.skyTop);
    this.skyMat.uniforms.bottomColor.value.setHex(theme.skyBottom);

    this.scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear, theme.fogFar);

    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity;

    this.sunLight.color.setHex(theme.sunColor);
    this.sunLight.intensity = theme.sunIntensity;

    this.fillLight.color.setHex(theme.hemiSky);
    return theme;
  }

  applyGraphicsQuality(quality) {
    if (quality === 'low') {
      this.sunLight.castShadow = false;
    } else if (quality === 'medium') {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
    } else {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
    }
    if (this.sunLight.shadow.map) {
      this.sunLight.shadow.map.dispose();
      this.sunLight.shadow.map = null;
    }
  }
}
