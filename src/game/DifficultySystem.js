export class DifficultySystem {
  constructor() {
    this.baseSpeed = 16.5;
    this.maxSpeed = 38.0;
    this.currentSpeed = this.baseSpeed;
    this.tier = 1;
    this.hazardDensity = 0.35;
    this.movingTrainChance = 0.22;
  }

  reset() {
    this.currentSpeed = this.baseSpeed;
    this.tier = 1;
    this.hazardDensity = 0.35;
    this.movingTrainChance = 0.22;
  }

  update(distance) {
    // Smooth logarithmic-like ramp so early game feels fast & fun and late game is thrilling
    const progress = Math.min(1, distance / 2400);
    const eased = 1 - Math.pow(1 - progress, 1.55);
    this.currentSpeed = this.baseSpeed + (this.maxSpeed - this.baseSpeed) * eased;
    this.tier = 1 + Math.floor(distance / 350);
    this.hazardDensity = Math.min(0.86, 0.35 + eased * 0.50);
    this.movingTrainChance = Math.min(0.58, 0.22 + eased * 0.36);
  }

  /**
   * Minimum safe Z spacing between major lane hazards scaled by current run speed
   */
  getMinPatternGap() {
    return 14 + (this.currentSpeed - this.baseSpeed) * 0.55;
  }
}
