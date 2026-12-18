export function renderMetroRushLogo(compact = false) {
  return `
    <div class="mr-logo">
      <svg width="${compact ? 42 : 56}" height="${compact ? 42 : 56}" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="mrGrad" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#ff5a36"/>
            <stop offset="55%" stop-color="#ffc82c"/>
            <stop offset="100%" stop-color="#00e5ff"/>
          </linearGradient>
        </defs>
        <rect x="4" y="4" width="56" height="56" rx="16" fill="#0b1224" stroke="url(#mrGrad)" stroke-width="3.5"/>
        <path d="M16 44L23 18H31L32 31L39 18H47L48 44H41L40.5 29L34 41H29L24.5 29L22.5 44H16Z" fill="url(#mrGrad)"/>
        <path d="M14 50H50" stroke="#00e5ff" stroke-width="3" stroke-linecap="round"/>
      </svg>
      <div class="mr-logo-wordmark">
        <div class="mr-logo-title">METRO <span>RUSH</span></div>
        ${compact ? '' : '<div class="mr-logo-sub">HYPER RAIL RUNNER</div>'}
      </div>
    </div>
  `;
}
