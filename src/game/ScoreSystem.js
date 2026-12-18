export class ScoreSystem {
  constructor(saveSystem) {
    this.saveSystem = saveSystem;
    this.reset();
  }

  reset() {
    this.score = 0;
    this.distance = 0;
    this.runCoins = 0;
    this.baseMultiplier = 1 + Math.floor((this.saveSystem.data.level - 1) * 0.5);
    this.tempMultiplier = 1;
    this.coinValueMultiplier = 1;
    this.isNewBest = false;
  }

  getTotalMultiplier() {
    return this.baseMultiplier * this.tempMultiplier;
  }

  update(dt, speed) {
    const distDelta = speed * dt;
    this.distance += distDelta;
    this.score += distDelta * 10 * this.getTotalMultiplier();
    if (Math.floor(this.score) > this.saveSystem.data.highScore) {
      this.isNewBest = true;
    }
  }

  collectCoin(count = 1) {
    const val = count * this.coinValueMultiplier;
    this.runCoins += val;
    this.score += 15 * val * this.getTotalMultiplier();
    return val;
  }

  commitRun() {
    const finalScore = Math.floor(this.score);
    const finalDist = Math.floor(this.distance);
    const data = this.saveSystem.data;

    data.totalRuns += 1;
    data.totalCoins += this.runCoins;
    if (finalScore > data.highScore) data.highScore = finalScore;
    if (finalDist > data.bestDistance) data.bestDistance = finalDist;

    const xpEarned = Math.max(20, Math.floor(finalDist * 0.45 + this.runCoins * 2));
    const leveledUp = this.saveSystem.addXP(xpEarned);
    this.saveSystem.save();

    return {
      finalScore,
      finalDist,
      runCoins: this.runCoins,
      xpEarned,
      leveledUp,
      isNewBest: this.isNewBest
    };
  }
}
