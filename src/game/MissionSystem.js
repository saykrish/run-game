export const MISSIONS_CATALOG = [
  { id: 'coins_100', title: 'Coin Collector', desc: 'Collect 100 coins total', stat: 'coins', target: 100, rewardCoins: 120, rewardXP: 80 },
  { id: 'dist_1000', title: 'Metro Marathon', desc: 'Run 1,000 meters total', stat: 'distance', target: 1000, rewardCoins: 180, rewardXP: 120 },
  { id: 'jumps_20', title: 'Sky Vaulter', desc: 'Jump 20 times', stat: 'jumps', target: 20, rewardCoins: 90, rewardXP: 60 },
  { id: 'avoid_30', title: 'Hazard Dodger', desc: 'Pass 30 obstacles safely', stat: 'obstaclesAvoided', target: 30, rewardCoins: 140, rewardXP: 100 },
  { id: 'powerup_5', title: 'Power Surge', desc: 'Activate 5 power-ups', stat: 'powerupsUsed', target: 5, rewardCoins: 150, rewardXP: 110 },
  { id: 'three_lanes', title: 'Triple Threat', desc: 'Collect coins in all 3 lanes in one run', stat: 'threeLaneCoinsRun', target: 1, rewardCoins: 160, rewardXP: 100 },
  { id: 'coins_500', title: 'Vault Raider', desc: 'Collect 500 coins total', stat: 'coins', target: 500, rewardCoins: 350, rewardXP: 220 },
  { id: 'dist_3500', title: 'Express Legend', desc: 'Run 3,500 meters total', stat: 'distance', target: 3500, rewardCoins: 450, rewardXP: 300 }
];

export const ACHIEVEMENTS_CATALOG = [
  { id: 'first_run', name: 'First Boarding', desc: 'Complete your first run', icon: '🚆' },
  { id: 'high_10k', name: 'Metro Ace', desc: 'Reach 10,000 score in one run', icon: '⚡' },
  { id: 'char_3', name: 'Squad Goals', desc: 'Unlock 3 runners', icon: '👟' },
  { id: 'map_3', name: 'World Traveler', desc: 'Unlock 3 environments', icon: '🌆' },
  { id: 'mission_3', name: 'Task Master', desc: 'Complete 3 missions', icon: '🏆' },
  { id: 'rich_2k', name: 'Gold Baron', desc: 'Hold 2,000 coins in balance', icon: '🪙' }
];

export class MissionSystem {
  constructor(saveSystem) {
    this.saveSystem = saveSystem;
    this.runLanesWithCoins = new Set();
    this.runCompletedMissions = [];
    this.onMissionComplete = null;
    this.onAchievementUnlock = null;
    this._lastDistWhole = 0;
  }

  resetRun() {
    this.runLanesWithCoins.clear();
    this.runCompletedMissions = [];
    this._lastDistWhole = 0;
  }

  recordJump() {
    this.saveSystem.data.missionStats.jumps += 1;
    this.checkMissions();
  }

  recordSlide() {
    this.saveSystem.data.missionStats.slides += 1;
  }

  recordPowerUp() {
    this.saveSystem.data.missionStats.powerupsUsed += 1;
    this.checkMissions();
  }

  recordObstacleAvoided() {
    this.saveSystem.data.missionStats.obstaclesAvoided += 1;
    this.checkMissions();
  }

  recordCoin(laneIndex, amount = 1) {
    this.saveSystem.data.missionStats.coins += amount;
    this.runLanesWithCoins.add(laneIndex);
    if (this.runLanesWithCoins.size >= 3) {
      this.saveSystem.data.missionStats.threeLaneCoinsRun = Math.max(
        this.saveSystem.data.missionStats.threeLaneCoinsRun,
        1
      );
    }
    this.checkMissions();
  }

  recordDistance(runDistance) {
    const whole = Math.floor(runDistance);
    const delta = whole - this._lastDistWhole;
    if (delta > 0) {
      this._lastDistWhole = whole;
      this.saveSystem.data.missionStats.distance += delta;
      this.checkMissions();
    }
  }

  checkMissions() {
    const data = this.saveSystem.data;
    for (const m of MISSIONS_CATALOG) {
      if (data.completedMissions.includes(m.id)) continue;
      const val = data.missionStats[m.stat] || 0;
      if (val >= m.target) {
        data.completedMissions.push(m.id);
        data.totalCoins += m.rewardCoins;
        this.saveSystem.addXP(m.rewardXP);
        this.saveSystem.save();
        this.runCompletedMissions.push(m);
        if (this.onMissionComplete) this.onMissionComplete(m);
      }
    }
    this.checkAchievements(0);
  }

  checkAchievements(lastRunScore = 0) {
    const data = this.saveSystem.data;
    const unlock = (id) => {
      if (!data.achievements.includes(id)) {
        data.achievements.push(id);
        this.saveSystem.save();
        const badge = ACHIEVEMENTS_CATALOG.find((a) => a.id === id);
        if (badge && this.onAchievementUnlock) this.onAchievementUnlock(badge);
      }
    };

    if (data.totalRuns >= 1) unlock('first_run');
    if (lastRunScore >= 10000 || data.highScore >= 10000) unlock('high_10k');
    if (data.unlockedCharacters.length >= 3) unlock('char_3');
    if (data.unlockedMaps.length >= 3) unlock('map_3');
    if (data.completedMissions.length >= 3) unlock('mission_3');
    if (data.totalCoins >= 2000) unlock('rich_2k');
  }
}
