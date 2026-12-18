export class PlayerController {
  constructor() {
    this.enabled = false;
    this.handlers = {
      left: null,
      right: null,
      jump: null,
      slide: null,
      pause: null
    };

    this._touchStartX = 0;
    this._touchStartY = 0;
    this._touchActive = false;
    this._swipeConsumed = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onTouchStart = this._onTouchStart.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);
    this._onTouchEnd = this._onTouchEnd.bind(this);
  }

  attach(domElement) {
    window.addEventListener('keydown', this._onKeyDown);
    domElement.addEventListener('touchstart', this._onTouchStart, { passive: true });
    domElement.addEventListener('touchmove', this._onTouchMove, { passive: false });
    domElement.addEventListener('touchend', this._onTouchEnd, { passive: true });
  }

  detach(domElement) {
    window.removeEventListener('keydown', this._onKeyDown);
    domElement.removeEventListener('touchstart', this._onTouchStart);
    domElement.removeEventListener('touchmove', this._onTouchMove);
    domElement.removeEventListener('touchend', this._onTouchEnd);
  }

  _onKeyDown(e) {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (this.handlers.pause) this.handlers.pause();
      return;
    }
    if (!this.enabled) return;

    switch (e.code) {
      case 'ArrowLeft':
      case 'KeyA':
        e.preventDefault();
        this.handlers.left?.();
        break;
      case 'ArrowRight':
      case 'KeyD':
        e.preventDefault();
        this.handlers.right?.();
        break;
      case 'ArrowUp':
      case 'KeyW':
      case 'Space':
        e.preventDefault();
        this.handlers.jump?.();
        break;
      case 'ArrowDown':
      case 'KeyS':
        e.preventDefault();
        this.handlers.slide?.();
        break;
    }
  }

  _onTouchStart(e) {
    if (!this.enabled || e.touches.length === 0) return;
    this._touchStartX = e.touches[0].clientX;
    this._touchStartY = e.touches[0].clientY;
    this._touchActive = true;
    this._swipeConsumed = false;
  }

  _onTouchMove(e) {
    if (!this.enabled || !this._touchActive || this._swipeConsumed || e.touches.length === 0) return;
    e.preventDefault();
    const dx = e.touches[0].clientX - this._touchStartX;
    const dy = e.touches[0].clientY - this._touchStartY;
    const threshold = 26;

    if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

    this._swipeConsumed = true;
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) this.handlers.left?.();
      else this.handlers.right?.();
    } else {
      if (dy < 0) this.handlers.jump?.();
      else this.handlers.slide?.();
    }
  }

  _onTouchEnd() {
    this._touchActive = false;
    this._swipeConsumed = false;
  }
}
