import * as THREE from 'three';

export class PlayerAnimation {
  constructor() {
    this.mixer = null;
    this.actions = new Map();
    this.currentAction = null;
    this.currentName = '';
    this.onClipComplete = null;
    this._onFinished = this._onFinished.bind(this);
  }

  bind(rootObject, clips) {
    if (this.mixer) {
      this.mixer.removeEventListener('finished', this._onFinished);
      this.mixer.stopAllAction();
    }
    this.actions.clear();
    this.currentAction = null;
    this.currentName = '';

    this.mixer = new THREE.AnimationMixer(rootObject);
    this.mixer.addEventListener('finished', this._onFinished);

    const onceClips = new Set([
      'JumpStart',
      'JumpAir',
      'Land',
      'Slide',
      'LaneLeft',
      'LaneRight',
      'Stumble',
      'Recover',
      'Crash'
    ]);

    for (const clip of clips) {
      const action = this.mixer.clipAction(clip);
      if (onceClips.has(clip.name)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = clip.name === 'Crash' || clip.name === 'JumpAir';
      } else {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
      this.actions.set(clip.name, action);
    }

    this.play('Idle', 0);
  }

  play(name, fadeDuration = 0.12, timeScale = 1.0) {
    if (!this.mixer) return;
    const next = this.actions.get(name);
    if (!next) return;

    if (this.currentName === name && next.isRunning()) {
      next.timeScale = timeScale;
      return;
    }

    const prev = this.currentAction;
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    next.timeScale = timeScale;
    next.play();

    if (prev && prev !== next && fadeDuration > 0) {
      prev.crossFadeTo(next, fadeDuration, true);
    }

    this.currentAction = next;
    this.currentName = name;
  }

  _onFinished(e) {
    const name = e.action.getClip().name;
    if (this.onClipComplete) this.onClipComplete(name);
  }

  setRunSpeedScale(runSpeed) {
    const runAction = this.actions.get('Run');
    if (runAction && this.currentName === 'Run') {
      runAction.timeScale = 1.0 + (runSpeed - 16.5) * 0.032;
    }
  }

  update(dt) {
    if (this.mixer) {
      this.mixer.update(dt);
    }
  }
}
