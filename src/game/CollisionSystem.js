export class CollisionSystem {
  constructor() {
    this.playerBox = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 };
  }

  updatePlayerBox(player) {
    const pos = player.position;
    const hw = 0.32;
    const hd = 0.30;
    const h = player.isSliding ? 0.64 : 1.54;
    this.playerBox.minX = pos.x - hw;
    this.playerBox.maxX = pos.x + hw;
    this.playerBox.minY = pos.y + 0.05;
    this.playerBox.maxY = pos.y + h;
    this.playerBox.minZ = pos.z - hd;
    this.playerBox.maxZ = pos.z + hd;
  }

  intersects(a, b) {
    return (
      a.minX < b.maxX &&
      a.maxX > b.minX &&
      a.minY < b.maxY &&
      a.maxY > b.minY &&
      a.minZ < b.maxZ &&
      a.maxZ > b.minZ
    );
  }

  /**
   * Check player against active trains (including ramps & rooftops), obstacles, and track gaps.
   */
  checkHazards(player, obstacles, trains) {
    if (player.isJetpackActive) return null;

    this.updatePlayerBox(player);
    const pb = this.playerBox;
    const pos = player.position;

    // 1. Check Trains & Ramps
    for (const train of trains) {
      if (!train.active) continue;

      const rb = train.getRampBounds?.();
      if (rb && pos.x > rb.minX && pos.x < rb.maxX && pos.z <= rb.maxZ && pos.z >= rb.minZ) {
        const t = Math.max(0, Math.min(1, (rb.maxZ - pos.z) / (rb.maxZ - rb.minZ)));
        const rampY = t * rb.topY;
        if (pos.y <= rampY + 0.65) {
          return { type: 'roof', roofY: rampY, source: train };
        }
      }

      const tb = train.getBounds();
      if (!this.intersects(pb, tb)) continue;

      if (pb.minY > tb.maxY - 0.38 && player.velocityY <= 2) {
        return { type: 'roof', roofY: tb.maxY, source: train };
      }

      const xOverlap = Math.min(pb.maxX, tb.maxX) - Math.max(pb.minX, tb.minX);
      const zPenetration = Math.min(pb.maxZ, tb.maxZ) - Math.max(pb.minZ, tb.minZ);
      if (player.isLaneSwitching && xOverlap < 0.36 && zPenetration > 0.45) {
        return { type: 'stumble', source: train };
      }
      return { type: 'crash', source: train };
    }

    // 2. Check Obstacles & Track Gaps
    for (const obs of obstacles) {
      if (!obs.active) continue;

      if (obs.kind === 'gap') {
        const gb = obs.getBounds();
        if (
          pb.maxX > gb.minX + 0.15 &&
          pb.minX < gb.maxX - 0.15 &&
          pb.maxZ > gb.minZ + 0.3 &&
          pb.minZ < gb.maxZ - 0.3 &&
          pos.y < 0.26
        ) {
          return { type: 'crash', source: obs };
        }
        continue;
      }

      const ob = obs.getBounds();
      if (!this.intersects(pb, ob)) continue;

      const xOverlap = Math.min(pb.maxX, ob.maxX) - Math.max(pb.minX, ob.minX);
      if (player.isLaneSwitching && xOverlap < 0.24 && obs.kind !== 'high_barrier') {
        return { type: 'stumble', source: obs };
      }
      return { type: 'crash', source: obs };
    }

    return null;
  }
}
