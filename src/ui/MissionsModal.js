import { MISSIONS_CATALOG, ACHIEVEMENTS_CATALOG } from '../game/MissionSystem.js';

export class MissionsModal {
  constructor(actions) {
    this.el = document.createElement('div');
    this.el.className = 'screen screen-backdrop modal-center';
    this.el.innerHTML = `
      <div class="panel ui-interactive">
        <div class="panel-header">
          <div class="panel-title">Missions & Badges</div>
          <button class="btn btn-glass" id="mi-back">✕ Close</button>
        </div>
        <div class="panel-scroll" id="mi-body"></div>
      </div>
    `;
    this.el.querySelector('#mi-back').onclick = () => actions.back();
    this.body = this.el.querySelector('#mi-body');
  }

  refresh(saveSystem) {
    const d = saveSystem.data;
    let html = `<h4 style="color:var(--accent-secondary);letter-spacing:0.1em;text-transform:uppercase;font-size:13px;">Active & Completed Missions</h4>`;
    html += `<div class="cards-grid">`;

    for (const m of MISSIONS_CATALOG) {
      const done = d.completedMissions.includes(m.id);
      const cur = Math.min(m.target, d.missionStats[m.stat] || 0);
      const pct = Math.round((cur / m.target) * 100);
      html += `
        <div class="card ${done ? 'selected' : ''}">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="font-size:15px;">${m.title}</strong>
              <span class="card-badge" style="background:${done ? 'rgba(16,185,129,0.25);color:#34d399' : 'rgba(255,200,44,0.2);color:#fde047'}">
                ${done ? '✓ DONE' : `+${m.rewardCoins} 🪙`}
              </span>
            </div>
            <p style="font-size:12px;color:var(--text-muted);margin:5px 0 8px;">${m.desc}</p>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;">
              <span>Progress</span><span>${cur} / ${m.target}</span>
            </div>
            <div class="progress-bar-sm"><div style="width:${pct}%"></div></div>
          </div>
        </div>
      `;
    }
    html += `</div>`;

    html += `<h4 style="color:var(--accent-gold);letter-spacing:0.1em;text-transform:uppercase;font-size:13px;margin-top:10px;">Achievement Badges</h4>`;
    html += `<div class="cards-grid">`;
    for (const a of ACHIEVEMENTS_CATALOG) {
      const unlocked = d.achievements.includes(a.id);
      html += `
        <div class="card ${unlocked ? 'selected' : ''}" style="opacity:${unlocked ? 1 : 0.55}">
          <div style="display:flex;align-items:center;gap:12px;">
            <span style="font-size:28px;">${a.icon}</span>
            <div>
              <div style="font-weight:800;font-size:15px;">${a.name}</div>
              <div style="font-size:12px;color:var(--text-muted);">${a.desc}</div>
            </div>
          </div>
        </div>
      `;
    }
    html += `</div>`;
    this.body.innerHTML = html;
  }

  show() { this.el.classList.add('active'); }
  hide() { this.el.classList.remove('active'); }
}
