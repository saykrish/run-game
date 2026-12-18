const STORAGE_KEY = 'metro_rush_save_v1';

const DEFAULT_SAVE = {
  totalCoins: 150,
  highScore: 0,
  bestDistance: 0,
  totalRuns: 0,
  xp: 0,
  level: 1,
  unlockedCharacters: ['kai'],
  selectedCharacter: 'kai',
  unlockedOutfits: ['default'],
  equippedOutfits: {},
  unlockedMaps: ['modern_metro'],
  selectedMap: 'modern_metro',
  powerUpLevels: {
    magnet: 1,
    jetpack: 1,
    superjump: 1,
    multiplier: 1,
    coinboost: 1,
    shield: 1
  },
  missionStats: {
    coins: 0,
    distance: 0,
    jumps: 0,
    slides: 0,
    obstaclesAvoided: 0,
    powerupsUsed: 0,
    threeLaneCoinsRun: 0
  },
  completedMissions: [],
  achievements: [],
  settings: {
    musicVolume: 0.55,
    sfxVolume: 0.78,
    muted: false,
    graphicsQuality: 'high'
  }
};

export class SaveSystem {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_SAVE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_SAVE),
        ...parsed,
        powerUpLevels: { ...DEFAULT_SAVE.powerUpLevels, ...(parsed.powerUpLevels || {}) },
        missionStats: { ...DEFAULT_SAVE.missionStats, ...(parsed.missionStats || {}) },
        settings: { ...DEFAULT_SAVE.settings, ...(parsed.settings || {}) }
      };
    } catch {
      return structuredClone(DEFAULT_SAVE);
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) {
      console.warn('Could not save progress:', e);
    }
  }

  reset() {
    this.data = structuredClone(DEFAULT_SAVE);
    this.save();
  }

  addCoins(amount) {
    this.data.totalCoins = Math.max(0, this.data.totalCoins + amount);
    this.save();
  }

  spendCoins(amount) {
    if (this.data.totalCoins < amount) return false;
    this.data.totalCoins -= amount;
    this.save();
    return true;
  }

  addXP(amount) {
    this.data.xp += amount;
    let leveledUp = false;
    while (this.data.xp >= this.getXPForNextLevel()) {
      this.data.xp -= this.getXPForNextLevel();
      this.data.level += 1;
      leveledUp = true;
    }
    this.save();
    return leveledUp;
  }

  getXPForNextLevel() {
    return 250 + (this.data.level - 1) * 180;
  }
}
