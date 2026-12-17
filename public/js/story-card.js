/**
 * Renderiza a experiência desbloqueada estilo Spotify Wrapped 2026
 * e o Card oficial 9:16 exportável via html2canvas com Twemoji blindado via CORS.
 */

const TWEMOJI_BASE = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Converte emojis Unicode nativos em tags <img> Twemoji PNG de alta resolução com crossorigin="anonymous".
 */
export function renderTwemojiHtml(rawText) {
  const safeText = escapeHtml(rawText);
  if (typeof window !== 'undefined' && window.twemoji && typeof window.twemoji.parse === 'function') {
    return window.twemoji.parse(safeText, {
      base: TWEMOJI_BASE,
      folder: '72x72',
      ext: '.png',
      className: 'emoji',
      attributes: () => ({ crossorigin: 'anonymous' }),
    });
  }
  return safeText;
}

export function getDisplayDomain() {
  if (typeof window === 'undefined') return 'MEUZAPWRAPPED.COM';
  if (window.SITE_DOMAIN) return String(window.SITE_DOMAIN).toUpperCase();
  const host = window.location.host || '';
  if (!host || host.startsWith('localhost') || host.startsWith('127.0.0.1')) {
    return 'MEUZAPWRAPPED.COM';
  }
  return host.toUpperCase();
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString('pt-BR');
}

function formatReplyTime(minutes) {
  if (minutes === null || minutes === undefined) return '—';
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function getWhatsappIconSvg(size = 22, bgColor = '#bef264', iconColor = '#07051c') {
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" style="display: block; flex-shrink: 0;">
      <circle cx="16" cy="16" r="16" fill="${bgColor}" />
      <path d="M16.02 7.5C11.32 7.5 7.5 11.31 7.5 16.01C7.5 17.65 7.97 19.25 8.85 20.62L7.97 23.86L11.29 22.99C12.61 23.71 14.3 24.51 16.02 24.51C20.72 24.51 24.54 20.7 24.54 16C24.54 11.3 20.72 7.5 16.02 7.5ZM20.99 19.48C20.78 20.07 19.95 20.57 19.29 20.71C18.83 20.81 18.23 20.89 16.21 20.05C13.62 18.98 11.95 16.34 11.82 16.17C11.7 16 10.77 14.77 10.77 13.5C10.77 12.23 11.43 11.61 11.67 11.36C11.87 11.15 12.19 11.06 12.5 11.06C12.6 11.06 12.69 11.07 12.77 11.07C13.01 11.08 13.13 11.1 13.29 11.48C13.49 11.96 13.97 13.23 14.03 13.36C14.09 13.49 14.15 13.67 14.07 13.84C13.99 14.01 13.93 14.09 13.81 14.23C13.69 14.37 13.57 14.48 13.45 14.63C13.34 14.76 13.21 14.9 13.35 15.14C13.49 15.38 13.98 16.17 14.69 16.81C15.61 17.63 16.35 17.89 16.62 18.01C16.83 18.1 17.07 18.08 17.22 17.92C17.41 17.71 17.65 17.37 17.89 17.03C18.06 16.79 18.28 16.76 18.51 16.85C18.74 16.93 19.99 17.55 20.24 17.68C20.49 17.81 20.66 17.87 20.72 17.98C20.78 18.09 20.78 18.61 20.99 19.48Z" fill="${iconColor}" />
    </svg>
  `;
}

/**
 * Recorta a foto escolhida pelo usuário em quadrado 1:1 no navegador
 * para evitar distorção de object-fit: cover dentro do html2canvas.
 */
export async function cropSquarePhotoDataUrl(file, size = 440) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
  }

  const rawDataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem selecionada.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Erro ao carregar a imagem.'));
    image.src = rawDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const minSide = Math.min(img.width, img.height);
  const sx = (img.width - minSide) / 2;
  const sy = (img.height - minSide) / 2;

  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.92);
}

const CARD_THEMES = {
  noite: {
    canvasBg: 'linear-gradient(170deg, #07060d 0%, #110726 52%, #07060d 100%)',
    textMain: '#ffffff',
    textMuted: 'rgba(255,255,255,0.72)',
    badgeBg: '#ff2e93',
    badgeText: '#ffffff',
    heroNumberColor: '#bef264',
    dominanceBg: '#ff2e93',
    dominanceText: '#ffffff',
    frameBorder: '#ff2e93',
    frameBg: '#160d30',
    emojiCardBg: 'linear-gradient(135deg, #bef264 0%, #34d399 100%)',
    emojiCardText: '#07051c',
    emojiRibbonBg: '#07051c',
    emojiRibbonText: '#bef264',
    emojiChipBg: '#07051c',
    emojiChipText: '#ffffff',
    wordsCardBg: 'linear-gradient(145deg, #270e59 0%, #12072b 100%)',
    wordsCardBorder: 'rgba(255,255,255,0.22)',
    wordsRibbonBg: '#ff6b2b',
    wordsRibbonText: '#ffffff',
    wordsTitleColor: '#fda4af',
    pill1Bg: '#bef264',
    pill1Text: '#07051c',
    pill2Bg: '#ff2e93',
    pill2Text: '#ffffff',
    pill3Bg: '#22d3ee',
    pill3Text: '#07051c',
    pillRestBg: 'rgba(255,255,255,0.14)',
    pillRestText: '#ffffff',
    statBg: 'rgba(255,255,255,0.08)',
    statBorder: 'rgba(255,255,255,0.16)',
    statLabel1: '#ff7eb6',
    statLabel2: '#67e8f9',
    footerBg: '#05040a',
    footerBorder: 'rgba(190, 242, 100, 0.45)',
    footerSub: 'rgba(255,255,255,0.68)',
    footerBrand: '#ffffff',
    waBg: '#bef264',
    waIcon: '#07051c',
    decorSvg: `
      <svg width="342" height="608" viewBox="0 0 342 608" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;pointer-events:none;z-index:0;">
        <defs>
          <linearGradient id="stepPink" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ff2e93"/>
            <stop offset="100%" stop-color="#ff6b2b"/>
          </linearGradient>
          <linearGradient id="stepBlue" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#7c3aed"/>
            <stop offset="100%" stop-color="#22d3ee"/>
          </linearGradient>
        </defs>
        <!-- Blocos escalonados estilo Spotify Wrapped -->
        <polygon points="215,-8 350,-8 350,118 310,118 310,92 276,92 276,66 244,66 244,36 215,36" fill="url(#stepPink)" opacity="0.92"/>
        <polygon points="-10,490 95,490 95,522 132,522 132,554 170,554 170,616 -10,616" fill="url(#stepBlue)" opacity="0.45"/>
        <!-- Rabiscos neon ao redor da moldura central -->
        <path d="M12 160 C4 128, 34 108, 46 128 C58 148, 22 172, 42 192" stroke="#22d3ee" stroke-width="5" stroke-linecap="round" fill="none" opacity="0.85"/>
        <path d="M292 150 C310 132, 330 140, 324 162" stroke="#bef264" stroke-width="4.5" stroke-linecap="round" fill="none" opacity="0.85"/>
        <circle cx="308" cy="196" r="9" stroke="#bef264" stroke-width="3.5" fill="none" opacity="0.9"/>
      </svg>
    `,
  },

  menta: {
    canvasBg: 'linear-gradient(165deg, #25e898 0%, #14c97d 55%, #0ea5e9 100%)',
    textMain: '#07080d',
    textMuted: 'rgba(7,8,13,0.75)',
    badgeBg: '#07080d',
    badgeText: '#25e898',
    heroNumberColor: '#07080d',
    dominanceBg: '#07080d',
    dominanceText: '#bef264',
    frameBorder: '#07080d',
    frameBg: '#0f172a',
    emojiCardBg: 'linear-gradient(135deg, #0b0b12 0%, #1e1b4b 100%)',
    emojiCardText: '#ffffff',
    emojiRibbonBg: '#facc15',
    emojiRibbonText: '#07080d',
    emojiChipBg: 'rgba(255,255,255,0.14)',
    emojiChipText: '#ffffff',
    wordsCardBg: 'linear-gradient(145deg, #ffffff 0%, #ecfdf5 100%)',
    wordsCardBorder: '#07080d',
    wordsRibbonBg: '#ff2e93',
    wordsRibbonText: '#ffffff',
    wordsTitleColor: '#be185d',
    pill1Bg: '#07080d',
    pill1Text: '#bef264',
    pill2Bg: '#ff2e93',
    pill2Text: '#ffffff',
    pill3Bg: '#6366f1',
    pill3Text: '#ffffff',
    pillRestBg: '#e2e8f0',
    pillRestText: '#0f172a',
    statBg: 'rgba(7,8,13,0.9)',
    statBorder: 'rgba(7,8,13,0.95)',
    statLabel1: '#f472b6',
    statLabel2: '#67e8f9',
    footerBg: '#07080d',
    footerBorder: '#07080d',
    footerSub: 'rgba(255,255,255,0.72)',
    footerBrand: '#ffffff',
    waBg: '#25e898',
    waIcon: '#07080d',
    decorSvg: `
      <svg width="342" height="608" viewBox="0 0 342 608" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;pointer-events:none;z-index:0;">
        <!-- Rabiscos orgânicos estilo imagem 3 -->
        <path d="M-8 92 C28 60, 56 112, 22 142 C-12 172, 48 194, 62 152" stroke="#facc15" stroke-width="8" stroke-linecap="round" fill="none"/>
        <path d="M274 44 C310 68, 286 122, 344 106" stroke="#ff2e93" stroke-width="8" stroke-linecap="round" fill="none"/>
        <path d="M-12 522 C44 486, 86 558, 134 522" stroke="#3b82f6" stroke-width="9" stroke-linecap="round" fill="none"/>
        <circle cx="302" cy="492" r="22" fill="#facc15" opacity="0.88"/>
      </svg>
    `,
  },

  coral: {
    canvasBg: 'linear-gradient(160deg, #ff4b2b 0%, #ff2e63 60%, #7c3aed 100%)',
    textMain: '#ffffff',
    textMuted: 'rgba(255,255,255,0.84)',
    badgeBg: '#07051c',
    badgeText: '#bef264',
    heroNumberColor: '#fef08a',
    dominanceBg: '#07051c',
    dominanceText: '#ffffff',
    frameBorder: '#fef08a',
    frameBg: '#1f0b2e',
    emojiCardBg: 'linear-gradient(135deg, #fef08a 0%, #bef264 100%)',
    emojiCardText: '#07051c',
    emojiRibbonBg: '#07051c',
    emojiRibbonText: '#fef08a',
    emojiChipBg: '#07051c',
    emojiChipText: '#ffffff',
    wordsCardBg: 'linear-gradient(145deg, #09061a 0%, #1e0a3c 100%)',
    wordsCardBorder: 'rgba(255,255,255,0.28)',
    wordsRibbonBg: '#22d3ee',
    wordsRibbonText: '#07051c',
    wordsTitleColor: '#fef08a',
    pill1Bg: '#fef08a',
    pill1Text: '#07051c',
    pill2Bg: '#ff4b2b',
    pill2Text: '#ffffff',
    pill3Bg: '#22d3ee',
    pill3Text: '#07051c',
    pillRestBg: 'rgba(255,255,255,0.16)',
    pillRestText: '#ffffff',
    statBg: 'rgba(7,5,28,0.68)',
    statBorder: 'rgba(255,255,255,0.22)',
    statLabel1: '#bef264',
    statLabel2: '#67e8f9',
    footerBg: '#07051c',
    footerBorder: 'rgba(254, 240, 138, 0.45)',
    footerSub: 'rgba(255,255,255,0.72)',
    footerBrand: '#ffffff',
    waBg: '#fef08a',
    waIcon: '#07051c',
    decorSvg: `
      <svg width="342" height="608" viewBox="0 0 342 608" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;pointer-events:none;z-index:0;">
        <path d="M242 18 C275 52, 326 24, 346 66" stroke="#bef264" stroke-width="8" stroke-linecap="round" fill="none"/>
        <path d="M-8 148 C34 114, 18 192, 54 176" stroke="#22d3ee" stroke-width="7" stroke-linecap="round" fill="none"/>
        <polygon points="278,510 346,458 346,565" fill="#07051c" opacity="0.32"/>
      </svg>
    `,
  },

  roxo: {
    canvasBg: 'linear-gradient(155deg, #4c1d95 0%, #2e1065 48%, #09051f 100%)',
    textMain: '#ffffff',
    textMuted: 'rgba(255,255,255,0.78)',
    badgeBg: '#bef264',
    badgeText: '#07051c',
    heroNumberColor: '#bef264',
    dominanceBg: '#ec4899',
    dominanceText: '#ffffff',
    frameBorder: '#bef264',
    frameBg: '#12072e',
    emojiCardBg: 'linear-gradient(135deg, #bef264 0%, #22d3ee 100%)',
    emojiCardText: '#07051c',
    emojiRibbonBg: '#07051c',
    emojiRibbonText: '#bef264',
    emojiChipBg: '#07051c',
    emojiChipText: '#ffffff',
    wordsCardBg: 'linear-gradient(145deg, #270e59 0%, #140836 100%)',
    wordsCardBorder: 'rgba(190,242,100,0.35)',
    wordsRibbonBg: '#ec4899',
    wordsRibbonText: '#ffffff',
    wordsTitleColor: '#f9a8d4',
    pill1Bg: '#bef264',
    pill1Text: '#07051c',
    pill2Bg: '#f472b6',
    pill2Text: '#07051c',
    pill3Bg: '#22d3ee',
    pill3Text: '#07051c',
    pillRestBg: 'rgba(255,255,255,0.16)',
    pillRestText: '#ffffff',
    statBg: 'rgba(9,5,31,0.58)',
    statBorder: 'rgba(255,255,255,0.2)',
    statLabel1: '#f9a8d4',
    statLabel2: '#67e8f9',
    footerBg: 'rgba(7, 5, 28, 0.85)',
    footerBorder: 'rgba(190, 242, 100, 0.4)',
    footerSub: 'rgba(255,255,255,0.7)',
    footerBrand: '#ffffff',
    waBg: '#bef264',
    waIcon: '#07051c',
    decorSvg: `
      <svg width="342" height="608" viewBox="0 0 342 608" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;pointer-events:none;z-index:0;">
        <!-- Corações e rabiscos estilo imagem 4 -->
        <path d="M26 78 C18 64, 4 68, 8 82 C12 96, 30 106, 32 106 C32 106, 48 92, 46 78 C44 66, 30 64, 26 78 Z" stroke="#bef264" stroke-width="3.5" fill="none"/>
        <path d="M294 128 C288 116, 276 120, 280 132 C284 144, 298 152, 300 152 C300 152, 314 140, 312 128 C310 118, 298 116, 294 128 Z" stroke="#f472b6" stroke-width="3.5" fill="none"/>
        <path d="M-8 486 C48 456, 78 524, 128 492" stroke="#22d3ee" stroke-width="6" stroke-linecap="round" fill="none"/>
        <path d="M250 38 C286 24, 302 68, 344 52" stroke="#ec4899" stroke-width="6" stroke-linecap="round" fill="none"/>
      </svg>
    `,
  },
};

function truncateLabel(value, maxChars = 16) {
  const str = String(value || '').trim();
  if (str.length <= maxChars) return str;
  return `${str.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

function getShortFirstName(value, maxChars = 12) {
  const str = String(value || '').trim();
  if (!str) return 'Pessoa';
  const first = str.split(/\s+/)[0];
  return truncateLabel(first, maxChars);
}

function getInitials(value) {
  const cleaned = String(value || '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function buildVerticalRibbonSvg(text, bgColor, textColor, height = 84, side = 'left') {
  const radius = 16;
  const path =
    side === 'left'
      ? `M ${radius},0 H 24 V ${height} H ${radius} A ${radius},${radius} 0 0 1 0,${height - radius} V ${radius} A ${radius},${radius} 0 0 1 ${radius},0 Z`
      : `M 0,0 H ${24 - radius} A ${radius},${radius} 0 0 1 24,${radius} V ${height - radius} A ${radius},${radius} 0 0 1 ${24 - radius},${height} H 0 Z`;
  const angle = side === 'left' ? -90 : 90;
  const midY = height / 2;

  return `
    <div style="position:absolute;${side}:0;top:0;bottom:0;width:24px;background:${bgColor};border-radius:${side === 'left' ? '16px 0 0 16px' : '0 16px 16px 0'};pointer-events:none;z-index:2;">
      <svg width="24" height="${height}" viewBox="0 0 24 ${height}" xmlns="http://www.w3.org/2000/svg" style="width:24px;height:${height}px;display:block;position:absolute;top:50%;left:0;margin-top:-${midY}px;">
        <path d="${path}" fill="${bgColor}" />
        <text
          x="12"
          y="${midY}"
          fill="${textColor}"
          font-family="Outfit, sans-serif"
          font-size="7"
          font-weight="900"
          letter-spacing="1.05"
          text-anchor="middle"
          dominant-baseline="central"
          transform="rotate(${angle} 12 ${midY})"
        >${escapeHtml(text)}</text>
      </svg>
    </div>
  `;
}

function buildAvatarCircleHtml({ photoUrl, name, size, bgGradient, borderColor, textColor, zIndex = 1, marginLeft = 0 }) {
  const baseStyle = `
    width: ${size}px;
    height: ${size}px;
    border-radius: 50%;
    border: 3px solid ${borderColor};
    box-sizing: border-box;
    box-shadow: 0 8px 20px rgba(0,0,0,0.42);
    position: relative;
    z-index: ${zIndex};
    flex-shrink: 0;
    ${marginLeft ? `margin-left: ${marginLeft}px;` : ''}
  `;

  if (photoUrl) {
    return `<img src="${photoUrl}" alt="${escapeHtml(name)}" style="${baseStyle} object-fit: cover; display: block;" />`;
  }

  const initials = escapeHtml(getInitials(name));
  const fontSize = Math.round(size * 0.34);
  return `
    <div style="${baseStyle} background: ${bgGradient}; display: flex; align-items: center; justify-content: center; text-align: center;">
      <span class="h2c-shift-avatar" style="font-family: 'Outfit', sans-serif; font-size: ${fontSize}px; font-weight: 900; color: ${textColor}; letter-spacing: 0.02em; line-height: 1; display: block;">
        ${initials}
      </span>
    </div>
  `;
}

/**
 * Gera os cards editoriais da tela web + o Card 9:16 oficial com Twemoji e avatares/fotos opcionais.
 */
export function renderUnlockedWrapped(
  stats,
  {
    webContainer = null,
    storyCardContainer,
    theme = 'coral',
    photoDataUrl = null,
    photo1DataUrl = null,
    photo2DataUrl = null,
    showWatermark = false,
    dedication = '',
  }
) {
  const palette = CARD_THEMES[theme] || CARD_THEMES.coral;
  const topSender = stats.topSender;
  const secondSender = stats.participants[1] || null;
  const domain = getDisplayDomain();

  const shortTopName = getShortFirstName(topSender.name, 12);
  const shortSecondName = secondSender ? truncateLabel(secondSender.name, 14) : '';
  const extraCount = stats.participantsCount > 2 ? ` +${stats.participantsCount - 2}` : '';
  const headerNamesText = secondSender
    ? `${topSender.name} & ${secondSender.name}${extraCount}`
    : topSender.name;
  const subtitleNames = secondSender
    ? `${renderTwemojiHtml(truncateLabel(topSender.name, 18))} &amp; ${renderTwemojiHtml(shortSecondName)}${escapeHtml(extraCount)}`
    : renderTwemojiHtml(truncateLabel(topSender.name, 26));
  const headerFontSize = headerNamesText.length > 26 ? 13 : headerNamesText.length > 20 ? 14 : 15.5;

  // --- PAINEL WEB COMPLETO ---
  const participantsWebHtml = stats.participants
    .slice(0, 5)
    .map((p, idx) => {
      const barBg =
        idx === 0
          ? 'from-lime-300 via-emerald-400 to-cyan-300'
          : idx === 1
          ? 'from-fuchsia-400 via-pink-500 to-rose-400'
          : 'from-cyan-400 to-indigo-400';

      return `
        <div class="space-y-1.5">
          <div class="flex items-baseline justify-between gap-2">
            <span class="font-display font-extrabold text-white text-sm truncate">${renderTwemojiHtml(p.name)}</span>
            <span class="font-display font-black text-xs text-lime-300 shrink-0">${p.percentage}% • ${formatNumber(p.count)}</span>
          </div>
          <div class="w-full h-3 rounded-full bg-black/40 overflow-hidden p-0.5 border border-white/10">
            <div class="h-full rounded-full bg-gradient-to-r ${barBg}" style="width: ${Math.max(6, p.percentage)}%"></div>
          </div>
          <div class="flex items-center justify-between text-[11px] text-white/60">
            <span>Puxou assunto ${formatNumber(p.starterCount)}x</span>
            <span>Responde em ~${formatReplyTime(p.avgReplyMinutes)}</span>
          </div>
        </div>
      `;
    })
    .join('');

  const webEmojisHtml =
    stats.topEmojis.length > 0
      ? stats.topEmojis
          .map((item, idx) => {
            const scaleCls = idx === 0 ? 'text-3xl' : idx === 1 ? 'text-2xl' : 'text-xl';
            const rotCls =
              idx === 0
                ? '-rotate-2 bg-lime-300 text-zinc-950'
                : idx === 1
                ? 'rotate-2 bg-fuchsia-400 text-zinc-950'
                : '-rotate-1 bg-cyan-300 text-zinc-950';
            return `
              <div class="rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 shadow-lg ${rotCls}">
                <span class="${scaleCls} leading-none inline-flex items-center">${renderTwemojiHtml(item.emoji)}</span>
                <div class="text-left">
                  <div class="font-display text-[10px] font-black uppercase opacity-75">#${idx + 1}</div>
                  <div class="font-display text-sm font-black leading-none">${formatNumber(item.count)}x</div>
                </div>
              </div>
            `;
          })
          .join('')
      : '<p class="text-xs text-white/60">Nenhum emoji encontrado.</p>';

  const webWordsHtml =
    stats.topWords.length > 0
      ? stats.topWords
          .map((item, idx) => {
            const badgeStyle =
              idx === 0
                ? 'bg-lime-300 text-zinc-950 text-base px-4 py-2 -rotate-1'
                : idx === 1
                ? 'bg-fuchsia-500 text-white text-sm px-3.5 py-1.5 rotate-1'
                : idx === 2
                ? 'bg-cyan-300 text-zinc-950 text-sm px-3.5 py-1.5 -rotate-1'
                : 'bg-white/15 text-white text-xs px-3 py-1.5';
            return `
              <span class="inline-flex items-center gap-1.5 rounded-full font-display font-black shadow-md ${badgeStyle}">
                <span>#${idx + 1} ${escapeHtml(item.word)}</span>
                <span class="opacity-75 font-bold text-[11px]">${formatNumber(item.count)}</span>
              </span>
            `;
          })
          .join('')
      : '<p class="text-xs text-white/60">Poucas palavras recorrentes.</p>';

  const mediaStats = stats.mediaStats || {
    totalStickers: 0,
    totalAudios: 0,
    totalMedia: stats.ignoredMediaCount || 0,
    stickerChampion: null,
    audioChampion: null,
    mediaChampion: null,
  };

  let mediaWebSectionHtml = '';
  if (mediaStats.stickerChampion || mediaStats.audioChampion) {
    mediaWebSectionHtml = `
      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-[26px] p-4 bg-gradient-to-br from-amber-400/25 to-orange-600/25 border border-white/20">
          <span class="text-[10px] font-bold uppercase tracking-widest text-amber-200 flex items-center gap-1">${renderTwemojiHtml('🎨')} Figurinhas</span>
          <div class="font-display text-lg font-black text-white mt-1 truncate">
            ${mediaStats.stickerChampion ? renderTwemojiHtml(mediaStats.stickerChampion.name) : '—'}
          </div>
          <p class="text-xs text-white/75 mt-0.5">
            ${
              mediaStats.stickerChampion
                ? `Rei/Rainha (${formatNumber(mediaStats.stickerChampion.count)} de ${formatNumber(mediaStats.totalStickers)})`
                : 'Nenhuma registrada'
            }
          </p>
        </div>

        <div class="rounded-[26px] p-4 bg-gradient-to-br from-emerald-400/25 to-teal-700/25 border border-white/20">
          <span class="text-[10px] font-bold uppercase tracking-widest text-emerald-200 flex items-center gap-1">${renderTwemojiHtml('🎙️')} Podcaster</span>
          <div class="font-display text-lg font-black text-white mt-1 truncate">
            ${mediaStats.audioChampion ? renderTwemojiHtml(mediaStats.audioChampion.name) : '—'}
          </div>
          <p class="text-xs text-white/75 mt-0.5">
            ${
              mediaStats.audioChampion
                ? `Mandou ${formatNumber(mediaStats.audioChampion.count)} áudios`
                : 'Nenhum registrado'
            }
          </p>
        </div>
      </div>
    `;
  } else if (mediaStats.mediaChampion) {
    mediaWebSectionHtml = `
      <div class="rounded-[26px] p-4 bg-gradient-to-br from-amber-400/20 to-rose-600/20 border border-white/20">
        <span class="text-[10px] font-bold uppercase tracking-widest text-amber-200 flex items-center gap-1">${renderTwemojiHtml('📸')} Rei/Rainha das Mídias</span>
        <div class="font-display text-lg font-black text-white mt-1 truncate">${renderTwemojiHtml(mediaStats.mediaChampion.name)}</div>
        <p class="text-xs text-white/75 mt-0.5">
          Mandou ${formatNumber(mediaStats.mediaChampion.count)} mídias de ${formatNumber(mediaStats.totalMedia)} (figurinhas, áudios e fotos).
        </p>
      </div>
    `;
  }

  const vacuoStats = stats.vacuoStats || {
    totalVacuums6h: 0,
    biggestVacuum: null,
    ghostChampion: null,
    fastestReplier: null,
  };
  const flagsStats = stats.flagsStats || {
    nightPercentage: 0,
    redFlags: [],
    greenFlags: [],
  };
  const coupleStats = stats.coupleStats || {
    firstMessageDate: stats.dateRange?.start || '—',
    daysSinceStart: stats.dateRange?.activeDays || 1,
    affectionCounts: { euTeAmo: 0, saudade: 0, bomDia: 0, boaNoite: 0, heartEmojis: 0 },
    affectionTotal: 0,
  };

  const vacuoWebHtml = `
    <div class="rounded-[28px] p-5 bg-gradient-to-br from-rose-600/25 via-purple-800/25 to-slate-900/40 border border-rose-300/25 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-bold uppercase tracking-[0.18em] text-rose-300 flex items-center gap-1.5">
          ${renderTwemojiHtml('🕳️')} Detector de Vácuo
        </span>
        <span class="text-[10px] font-bold text-white/60">${formatNumber(vacuoStats.totalVacuums6h)} vácuos +6h</span>
      </div>
      ${
        vacuoStats.biggestVacuum
          ? `
            <div class="rounded-2xl bg-black/30 border border-white/10 p-3.5">
              <div class="text-[10px] font-bold uppercase tracking-wider text-rose-200">Maior vácuo registrado</div>
              <div class="font-display text-2xl font-black text-white mt-0.5">${escapeHtml(vacuoStats.biggestVacuum.formatted)}</div>
              <p class="text-[11px] text-white/70 mt-0.5">
                Em ${escapeHtml(vacuoStats.biggestVacuum.dateLabel)} • ${renderTwemojiHtml(vacuoStats.biggestVacuum.fromSender)} esperou ${renderTwemojiHtml(vacuoStats.biggestVacuum.ignoredBy)}.
              </p>
            </div>
          `
          : `<p class="text-xs text-white/75">Nenhum vácuo maior que 1 hora encontrado nessa conversa!</p>`
      }
      <div class="grid grid-cols-2 gap-2.5">
        <div class="rounded-2xl bg-white/5 border border-white/10 p-3">
          <div class="text-[9.5px] font-bold uppercase tracking-wider text-amber-200">Quem mais dá vácuo</div>
          <div class="font-display text-sm font-black text-white mt-1 truncate">
            ${vacuoStats.ghostChampion ? renderTwemojiHtml(vacuoStats.ghostChampion.name) : 'Ninguém'}
          </div>
          <div class="text-[10.5px] text-white/65 mt-0.5">
            ${vacuoStats.ghostChampion ? `${vacuoStats.ghostChampion.count}x (+6h)` : 'Zero +6h'}
          </div>
        </div>
        <div class="rounded-2xl bg-white/5 border border-white/10 p-3">
          <div class="text-[9.5px] font-bold uppercase tracking-wider text-lime-200">Resposta relâmpago</div>
          <div class="font-display text-sm font-black text-white mt-1 truncate">
            ${vacuoStats.fastestReplier ? renderTwemojiHtml(vacuoStats.fastestReplier.name) : '—'}
          </div>
          <div class="text-[10.5px] text-white/65 mt-0.5">
            ${
              vacuoStats.fastestReplier
                ? `${vacuoStats.fastestReplier.countUnder1Min}x em ≤1 min`
                : '—'
            }
          </div>
        </div>
      </div>
    </div>
  `;

  const redFlagsWebHtml = flagsStats.redFlags
    .map(
      (f) => `
        <div class="rounded-2xl bg-rose-500/15 border border-rose-400/25 px-3.5 py-2.5">
          <div class="font-display text-xs font-black text-rose-200 flex items-center gap-1.5">
            <span>${renderTwemojiHtml(f.icon)}</span>
            <span>${escapeHtml(f.title)}</span>
          </div>
          <p class="text-[11px] text-white/75 mt-0.5">${renderTwemojiHtml(f.detail)}</p>
        </div>
      `
    )
    .join('');

  const greenFlagsWebHtml = flagsStats.greenFlags
    .map(
      (f) => `
        <div class="rounded-2xl bg-emerald-500/15 border border-emerald-400/25 px-3.5 py-2.5">
          <div class="font-display text-xs font-black text-emerald-200 flex items-center gap-1.5">
            <span>${renderTwemojiHtml(f.icon)}</span>
            <span>${escapeHtml(f.title)}</span>
          </div>
          <p class="text-[11px] text-white/75 mt-0.5">${renderTwemojiHtml(f.detail)}</p>
        </div>
      `
    )
    .join('');

  const flagsWebHtml = `
    <div class="rounded-[28px] p-5 bg-white/5 border border-white/15 space-y-3">
      <span class="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200 block">
        ${renderTwemojiHtml('🚩')} Red Flags &amp; ${renderTwemojiHtml('🟢')} Green Flags
      </span>
      <div class="space-y-2">${redFlagsWebHtml}</div>
      <div class="space-y-2 pt-1">${greenFlagsWebHtml}</div>
    </div>
  `;

  const coupleWebHtml = `
    <div class="rounded-[28px] p-5 bg-gradient-to-br from-rose-950/80 via-[#2a1220] to-amber-950/50 border border-amber-300/30 space-y-3">
      <div class="flex items-center justify-between gap-2">
        <span class="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-200 flex items-center gap-1.5">
          ${renderTwemojiHtml('💌')} Modo Presente de Casal
        </span>
        <span class="text-[10px] font-bold text-amber-100/70">Desde ${escapeHtml(coupleStats.firstMessageDate)}</span>
      </div>
      <div class="grid grid-cols-3 gap-2 text-center">
        <div class="rounded-2xl bg-black/30 border border-amber-200/15 p-2.5">
          <div class="font-display text-lg font-black text-amber-200">${formatNumber(coupleStats.affectionCounts.euTeAmo)}</div>
          <div class="text-[9.5px] text-white/70">"Te amo"</div>
        </div>
        <div class="rounded-2xl bg-black/30 border border-amber-200/15 p-2.5">
          <div class="font-display text-lg font-black text-rose-200">${formatNumber(coupleStats.affectionCounts.saudade)}</div>
          <div class="text-[9.5px] text-white/70">"Saudade"</div>
        </div>
        <div class="rounded-2xl bg-black/30 border border-amber-200/15 p-2.5">
          <div class="font-display text-lg font-black text-amber-100">${formatNumber(coupleStats.affectionCounts.heartEmojis)}</div>
          <div class="text-[9.5px] text-white/70">Corações</div>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2 text-center">
        <div class="rounded-xl bg-white/5 border border-white/10 py-2 px-3 text-[11px] text-white/80">
          ☀️ <strong>${formatNumber(coupleStats.affectionCounts.bomDia)}</strong> "bom dia"
        </div>
        <div class="rounded-xl bg-white/5 border border-white/10 py-2 px-3 text-[11px] text-white/80">
          🌙 <strong>${formatNumber(coupleStats.affectionCounts.boaNoite)}</strong> "boa noite"
        </div>
      </div>
      <button id="open-presente-btn" type="button" class="w-full rounded-full bg-amber-200 hover:bg-amber-100 text-[#2a1220] font-display font-black text-xs py-2.5 cursor-pointer transition">
        Abrir pôster Presente de Casal ↑
      </button>
    </div>
  `;

  if (webContainer) {
    webContainer.innerHTML = `
    <div class="space-y-4">
      <div class="rounded-[28px] p-5 bg-gradient-to-br from-indigo-600/45 via-purple-700/35 to-fuchsia-600/25 border border-white/20">
        <span class="text-[10px] font-bold uppercase tracking-[0.18em] text-lime-300">Quem domina o papo</span>
        <div class="font-display text-2xl font-black text-white mt-0.5 truncate">${renderTwemojiHtml(topSender.name)}</div>
        <p class="text-xs text-white/75 mt-0.5 mb-4">
          Mandou <strong class="text-lime-300">${topSender.percentage}%</strong> de tudo (${formatNumber(topSender.count)} mensagens).
        </p>
        <div class="space-y-3.5">${participantsWebHtml}</div>
      </div>

      ${vacuoWebHtml}

      ${flagsWebHtml}

      ${coupleWebHtml}

      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-[26px] p-4 bg-gradient-to-br from-pink-500/35 to-rose-700/30 border border-white/20">
          <span class="text-[10px] font-bold uppercase tracking-widest text-pink-200">Mês mais intenso</span>
          <div class="font-display text-xl font-black text-white mt-1 leading-tight">${escapeHtml(stats.mostActiveMonth.label)}</div>
          <p class="text-xs text-white/75 mt-1">${formatNumber(stats.mostActiveMonth.count)} msgs</p>
        </div>

        <div class="rounded-[26px] p-4 bg-gradient-to-br from-cyan-500/35 to-indigo-700/30 border border-white/20">
          <span class="text-[10px] font-bold uppercase tracking-widest text-cyan-200">Horário de pico</span>
          <div class="font-display text-xl font-black text-white mt-1 leading-tight">${escapeHtml(stats.peakDayAndHour.combo.dayShortLabel)} às ${escapeHtml(stats.peakDayAndHour.combo.hourLabel)}</div>
          <p class="text-xs text-white/75 mt-1">Streak: ${stats.dateRange.longestStreakDays} ${stats.dateRange.longestStreakDays === 1 ? 'dia' : 'dias'} ${renderTwemojiHtml('🔥')}</p>
        </div>
      </div>

      ${mediaWebSectionHtml}

      <div class="rounded-[28px] p-5 bg-white/5 border border-white/15">
        <span class="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-300 block mb-3">Emojis que não saem do teclado</span>
        <div class="flex flex-wrap items-center gap-2.5">${webEmojisHtml}</div>
      </div>

      <div class="rounded-[28px] p-5 bg-white/5 border border-white/15">
        <span class="text-[10px] font-bold uppercase tracking-[0.18em] text-lime-300 block mb-3">Top 5 Palavras viciadas</span>
        <div class="flex flex-wrap items-center gap-2">${webWordsHtml}</div>
      </div>
    </div>
  `;
  }

  // --- PÓDIO TOP 3 EMOJIS COM TWEMOJI (CARD 9:16) ---
  const [e1, e2, e3] = stats.topEmojis;

  const storyEmojisBlock =
    stats.topEmojis.length > 0
      ? `
        <div style="margin-top: 7px; font-size: 0; line-height: 1;">
          ${
            e1
              ? `<span style="display: inline-block; vertical-align: bottom; background: ${palette.emojiChipBg}; color: ${palette.emojiChipText}; border-radius: 12px; padding: 5px 9px 5px 9px; margin-right: 6px; box-shadow: 0 6px 14px rgba(0,0,0,0.28); line-height: 1;">
                  <span style="display: inline-block; vertical-align: middle; font-size: 18px; line-height: 1;">${renderTwemojiHtml(e1.emoji)}</span>
                  <span class="h2c-shift-sm" style="display: inline-block; vertical-align: middle; font-family: 'Outfit', sans-serif; font-size: 12px; font-weight: 900; color: #bef264; margin-left: 5px; line-height: 1;">${formatNumber(e1.count)}x</span>
                </span>`
              : ''
          }
          ${
            e2
              ? `<span style="display: inline-block; vertical-align: bottom; background: ${palette.emojiChipBg}; color: ${palette.emojiChipText}; opacity: 0.94; border-radius: 11px; padding: 5px 8px 5px 8px; margin-right: 6px; line-height: 1;">
                  <span style="display: inline-block; vertical-align: middle; font-size: 15px; line-height: 1;">${renderTwemojiHtml(e2.emoji)}</span>
                  <span class="h2c-shift-sm" style="display: inline-block; vertical-align: middle; font-family: 'Outfit', sans-serif; font-size: 11px; font-weight: 800; margin-left: 4px; line-height: 1;">${formatNumber(e2.count)}</span>
                </span>`
              : ''
          }
          ${
            e3
              ? `<span style="display: inline-block; vertical-align: bottom; background: ${palette.emojiChipBg}; color: ${palette.emojiChipText}; opacity: 0.88; border-radius: 11px; padding: 5px 8px 5px 8px; line-height: 1;">
                  <span style="display: inline-block; vertical-align: middle; font-size: 14px; line-height: 1;">${renderTwemojiHtml(e3.emoji)}</span>
                  <span class="h2c-shift-sm" style="display: inline-block; vertical-align: middle; font-family: 'Outfit', sans-serif; font-size: 10.5px; font-weight: 800; margin-left: 4px; line-height: 1;">${formatNumber(e3.count)}</span>
                </span>`
              : ''
          }
        </div>
      `
      : `<div style="font-size: 11px; font-weight: 700; color: ${palette.emojiCardText}; margin-top: 6px;">Sem emojis nesta conversa</div>`;

  // --- TOP 5 PALAVRAS EM PÍLULAS SEGURAS PARA HTML2CANVAS (inline-block + line-height folgado) ---
  const storyWordsPills =
    stats.topWords.length > 0
      ? stats.topWords
          .map((w, idx) => {
            const safeWord = escapeHtml(truncateLabel(w.word, 14));
            if (idx === 0) {
              return `<span style="display: inline-block; vertical-align: middle; background: ${palette.pill1Bg}; color: ${palette.pill1Text}; border-radius: 999px; padding: 5px 10px 6px 10px; margin: 0 5px 5px 0; font-family: 'Outfit', sans-serif; font-size: 11.5px; font-weight: 900; text-transform: uppercase; line-height: 1.15;"><span class="h2c-shift-pill" style="display:inline-block;">1. ${safeWord} <span style="font-size: 9.5px; opacity: 0.8;">${formatNumber(w.count)}</span></span></span>`;
            }
            if (idx === 1) {
              return `<span style="display: inline-block; vertical-align: middle; background: ${palette.pill2Bg}; color: ${palette.pill2Text}; border-radius: 999px; padding: 5px 9px 6px 9px; margin: 0 5px 5px 0; font-family: 'Outfit', sans-serif; font-size: 11px; font-weight: 900; text-transform: uppercase; line-height: 1.15;"><span class="h2c-shift-pill" style="display:inline-block;">2. ${safeWord}</span></span>`;
            }
            if (idx === 2) {
              return `<span style="display: inline-block; vertical-align: middle; background: ${palette.pill3Bg}; color: ${palette.pill3Text}; border-radius: 999px; padding: 5px 9px 6px 9px; margin: 0 5px 5px 0; font-family: 'Outfit', sans-serif; font-size: 11px; font-weight: 900; text-transform: uppercase; line-height: 1.15;"><span class="h2c-shift-pill" style="display:inline-block;">3. ${safeWord}</span></span>`;
            }
            return `<span style="display: inline-block; vertical-align: middle; background: ${palette.pillRestBg}; color: ${palette.pillRestText}; border-radius: 999px; padding: 5px 9px 6px 9px; margin: 0 5px 5px 0; font-family: 'Outfit', sans-serif; font-size: 10px; font-weight: 800; line-height: 1.15;"><span class="h2c-shift-pill" style="display:inline-block;">${idx + 1}. ${safeWord}</span></span>`;
          })
          .join('')
      : `<span style="font-size: 11px; color: ${palette.pillRestText};">Poucas palavras recorrentes</span>`;

  // --- BLOCO DE AVATARES (DUAS FOTOS / INICIAIS AUTOMÁTICAS ESTILO SPOTIFY BLEND) ---
  let centerpieceHtml = '';
  if (photoDataUrl && !photo1DataUrl && !photo2DataUrl) {
    centerpieceHtml = `<img src="${photoDataUrl}" alt="Foto da conversa" style="width: 86px; height: 86px; border-radius: 18px; border: 2.5px solid ${palette.frameBorder}; display: block; box-shadow: 0 12px 26px rgba(0,0,0,0.4);" />`;
  } else if (secondSender) {
    const av1 = buildAvatarCircleHtml({
      photoUrl: photo1DataUrl,
      name: topSender.name,
      size: 56,
      bgGradient: 'linear-gradient(135deg, #bef264 0%, #10b981 100%)',
      borderColor: palette.frameBorder,
      textColor: '#07051c',
      zIndex: 2,
    });
    const av2 = buildAvatarCircleHtml({
      photoUrl: photo2DataUrl,
      name: secondSender.name,
      size: 56,
      bgGradient: 'linear-gradient(135deg, #f472b6 0%, #7c3aed 100%)',
      borderColor: '#ffffff',
      textColor: '#ffffff',
      zIndex: 1,
      marginLeft: -12,
    });
    centerpieceHtml = `
      <div style="display: flex; align-items: center; padding: 2px 0;">
        ${av1}
        ${av2}
      </div>
    `;
  } else {
    centerpieceHtml = buildAvatarCircleHtml({
      photoUrl: photo1DataUrl,
      name: topSender.name,
      size: 74,
      bgGradient: 'linear-gradient(135deg, #bef264 0%, #22d3ee 100%)',
      borderColor: palette.frameBorder,
      textColor: '#07051c',
      zIndex: 2,
    });
  }

  // --- FAIXA COMPACTA DE FIGURINHAS & PODCASTER NO CARD 9:16 (ZERO overflow:hidden!) ---
  const stickerNameText = mediaStats.stickerChampion
    ? `${renderTwemojiHtml(getShortFirstName(mediaStats.stickerChampion.name, 11))} (${formatNumber(mediaStats.stickerChampion.count)})`
    : '0 enviadas';
  const audioNameText = mediaStats.audioChampion
    ? `${renderTwemojiHtml(getShortFirstName(mediaStats.audioChampion.name, 11))} (${formatNumber(mediaStats.audioChampion.count)})`
    : '0 áudios';

  let storyMediaStripHtml = '';
  if (mediaStats.stickerChampion || mediaStats.audioChampion) {
    storyMediaStripHtml = `
      <div style="position: relative; z-index: 2; display: flex; gap: 8px;">
        <div style="flex: 1; min-width: 0; background: ${palette.statBg}; border: 1px solid ${palette.statBorder}; border-radius: 14px; padding: 8px 10px 9px 10px;">
          <div style="font-size: 7.5px; text-transform: uppercase; letter-spacing: 0.1em; color: #fde047; font-weight: 800; line-height: 1.3;">
            <span style="display: inline-block; vertical-align: middle; margin-right: 3px;">${renderTwemojiHtml('🎨')}</span>
            <span style="display: inline-block; vertical-align: middle;">FIGURINHAS</span>
          </div>
          <div style="font-family: 'Outfit', sans-serif; font-size: 12px; font-weight: 900; color: #ffffff; margin-top: 2px; line-height: 1.28;">
            ${stickerNameText}
          </div>
        </div>
        <div style="flex: 1; min-width: 0; background: ${palette.statBg}; border: 1px solid ${palette.statBorder}; border-radius: 14px; padding: 8px 10px 9px 10px;">
          <div style="font-size: 7.5px; text-transform: uppercase; letter-spacing: 0.1em; color: #86efac; font-weight: 800; line-height: 1.3;">
            <span style="display: inline-block; vertical-align: middle; margin-right: 3px;">${renderTwemojiHtml('🎙️')}</span>
            <span style="display: inline-block; vertical-align: middle;">PODCASTER</span>
          </div>
          <div style="font-family: 'Outfit', sans-serif; font-size: 12px; font-weight: 900; color: #ffffff; margin-top: 2px; line-height: 1.28;">
            ${audioNameText}
          </div>
        </div>
      </div>
    `;
  } else if (mediaStats.mediaChampion) {
    storyMediaStripHtml = `
      <div style="position: relative; z-index: 2; background: ${palette.statBg}; border: 1px solid ${palette.statBorder}; border-radius: 14px; padding: 8px 12px 9px 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px;">
        <span style="font-size: 8px; text-transform: uppercase; letter-spacing: 0.1em; color: #fde047; font-weight: 800; line-height: 1.3;">
          <span style="display: inline-block; vertical-align: middle; margin-right: 3px;">${renderTwemojiHtml('📸')}</span>
          <span style="display: inline-block; vertical-align: middle;">REI DAS MÍDIAS</span>
        </span>
        <span style="font-family: 'Outfit', sans-serif; font-size: 12px; font-weight: 900; color: #ffffff; line-height: 1.28;">
          ${renderTwemojiHtml(getShortFirstName(mediaStats.mediaChampion.name, 14))} (${formatNumber(mediaStats.mediaChampion.count)})
        </span>
      </div>
    `;
  }

  const cardFooterHtml = showWatermark
    ? `
      <!-- Marca do grátis: incentiva compartilhamento orgânico -->
      <div style="
        position: relative;
        z-index: 5;
        background: ${palette.footerBg};
        border: 1.5px solid ${palette.footerBorder};
        border-radius: 999px;
        padding: 9px 14px 10px 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
      ">
        ${getWhatsappIconSvg(24, palette.waBg, palette.waIcon)}
        <div style="display: block; line-height: 1.2;">
          <div style="font-size: 7.2px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: ${palette.footerSub}; line-height: 1.2;">
            FAÇA O SEU AGORA
          </div>
          <div style="font-family: 'Outfit', sans-serif; font-size: 13px; font-weight: 900; letter-spacing: 0.05em; color: ${palette.footerBrand}; line-height: 1.2;">
            ${escapeHtml(domain)}
          </div>
        </div>
      </div>
    `
    : `
      <!-- Versão paga: sem marca d'água / sem URL -->
      <div style="position: relative; z-index: 5; text-align: center; padding: 2px 0 1px 0;">
        <span style="display: inline-block; font-size: 8.5px; font-weight: 800; letter-spacing: 0.22em; text-transform: uppercase; color: ${palette.textMuted}; opacity: 0.72;">
          EDIÇÃO ESPECIAL 2026
        </span>
      </div>
    `;

  const cardPadding = showWatermark ? '16px 16px 14px 16px' : '22px 16px 20px 16px';

  // --- MODO PRESENTE DE CASAL (Pôster 9:16 romântico vinho + creme + dourado) ---
  if (theme === 'presente') {
    const cleanDedication = String(dedication || '').trim() || 'Obrigado por cada conversa, risada e cuidado desse ano.';
    const giftAv1 = buildAvatarCircleHtml({
      photoUrl: photo1DataUrl || (photoDataUrl && !photo2DataUrl ? photoDataUrl : null),
      name: topSender.name,
      size: 68,
      bgGradient: 'linear-gradient(135deg, #f3d5a5 0%, #c89b5b 100%)',
      borderColor: '#f3d5a5',
      textColor: '#2a0f18',
      zIndex: 2,
    });
    const giftAv2 = secondSender
      ? buildAvatarCircleHtml({
          photoUrl: photo2DataUrl,
          name: secondSender.name,
          size: 68,
          bgGradient: 'linear-gradient(135deg, #f4b6c2 0%, #9d4560 100%)',
          borderColor: '#fff5eb',
          textColor: '#ffffff',
          zIndex: 1,
          marginLeft: -16,
        })
      : '';
    const giftNames = secondSender
      ? `${renderTwemojiHtml(getShortFirstName(topSender.name, 14))} &amp; ${renderTwemojiHtml(getShortFirstName(secondSender.name, 14))}`
      : renderTwemojiHtml(truncateLabel(topSender.name, 22));

    const giftFooterHtml = showWatermark
      ? `<div style="position:relative;z-index:5;text-align:center;font-family:'Outfit',sans-serif;font-size:10px;font-weight:900;letter-spacing:0.12em;color:#f3d5a5;">${escapeHtml(domain)}</div>`
      : `<div style="position:relative;z-index:5;text-align:center;font-size:8px;font-weight:700;letter-spacing:0.22em;text-transform:uppercase;color:rgba(243,213,165,0.72);">NOSSA RETROSPECTIVA • 2026</div>`;

    storyCardContainer.innerHTML = `
      <div id="story-export-card" style="
        width: 342px;
        height: 608px;
        background: linear-gradient(168deg, #1b0a12 0%, #3a1120 48%, #1c0b13 100%);
        color: #fff6ec;
        padding: 22px 20px 20px 20px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        border-radius: 26px;
        border: 1.5px solid rgba(243,213,165,0.35);
        font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
        box-sizing: border-box;
        position: relative;
        overflow: hidden;
        text-align: center;
        box-shadow: 0 24px 60px -12px rgba(0, 0, 0, 0.85);
      ">
        <svg width="342" height="608" viewBox="0 0 342 608" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;pointer-events:none;z-index:0;">
          <rect x="10" y="10" width="322" height="588" rx="20" stroke="#f3d5a5" stroke-opacity="0.28" stroke-width="1"/>
          <circle cx="30" cy="40" r="95" fill="#9d4560" opacity="0.22"/>
          <circle cx="315" cy="540" r="110" fill="#c89b5b" opacity="0.16"/>
        </svg>

        <div style="position:relative;z-index:5;">
          <div style="font-size: 7.5px; font-weight: 800; letter-spacing: 0.24em; text-transform: uppercase; color: #f3d5a5; line-height: 1.3;">
            NOSSA HISTÓRIA EM NÚMEROS
          </div>
          <div style="font-family: 'Instrument Serif', Georgia, serif; font-style: italic; font-size: 32px; line-height: 1.1; color: #fff6ec; margin-top: 6px;">
            ${giftNames}
          </div>
        </div>

        <div style="position:relative;z-index:5;display:flex;justify-content:center;align-items:center;">
          ${giftAv1}${giftAv2}
        </div>

        <div style="position:relative;z-index:5;background:rgba(255,246,236,0.06);border:1px solid rgba(243,213,165,0.28);border-radius:16px;padding:11px 14px 12px 14px;">
          <div style="font-size:7.5px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#f3d5a5;line-height:1.3;">
            TUDO COMEÇOU EM
          </div>
          <div style="font-family:'Outfit',sans-serif;font-size:21px;font-weight:900;color:#fff6ec;margin-top:2px;line-height:1.2;">
            ${escapeHtml(coupleStats.firstMessageDate)}
          </div>
          <div style="font-size:10px;color:rgba(255,246,236,0.78);margin-top:3px;line-height:1.3;">
            ${formatNumber(coupleStats.daysSinceStart)} dias • ${formatNumber(stats.totalMessages)} mensagens • ${stats.dateRange.longestStreakDays}d seguidos
          </div>
        </div>

        <div style="position:relative;z-index:5;">
          <div style="display:flex;gap:8px;margin-bottom:8px;">
            <div style="flex:1;background:rgba(255,246,236,0.07);border:1px solid rgba(243,213,165,0.22);border-radius:14px;padding:9px 8px 11px 8px;">
              <div style="font-family:'Outfit',sans-serif;font-size:22px;font-weight:900;color:#f3d5a5;line-height:1.15;">${formatNumber(coupleStats.affectionCounts.euTeAmo)}</div>
              <div style="font-size:8.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:rgba(255,246,236,0.78);margin-top:2px;line-height:1.25;">"EU TE AMO"</div>
            </div>
            <div style="flex:1;background:rgba(255,246,236,0.07);border:1px solid rgba(243,213,165,0.22);border-radius:14px;padding:9px 8px 11px 8px;">
              <div style="font-family:'Outfit',sans-serif;font-size:22px;font-weight:900;color:#f7b2c4;line-height:1.15;">${formatNumber(coupleStats.affectionCounts.saudade)}</div>
              <div style="font-size:8.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:rgba(255,246,236,0.78);margin-top:2px;line-height:1.25;">"SAUDADE"</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;">
            <div style="flex:1;background:rgba(255,246,236,0.07);border:1px solid rgba(243,213,165,0.22);border-radius:14px;padding:8px 6px 10px 6px;">
              <div style="font-family:'Outfit',sans-serif;font-size:16px;font-weight:900;color:#fff6ec;line-height:1.15;">${formatNumber(coupleStats.affectionCounts.bomDia)}</div>
              <div style="font-size:7.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:rgba(255,246,236,0.72);margin-top:2px;line-height:1.25;">BOM DIA</div>
            </div>
            <div style="flex:1;background:rgba(255,246,236,0.07);border:1px solid rgba(243,213,165,0.22);border-radius:14px;padding:8px 6px 10px 6px;">
              <div style="font-family:'Outfit',sans-serif;font-size:16px;font-weight:900;color:#fff6ec;line-height:1.15;">${formatNumber(coupleStats.affectionCounts.boaNoite)}</div>
              <div style="font-size:7.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:rgba(255,246,236,0.72);margin-top:2px;line-height:1.25;">BOA NOITE</div>
            </div>
            <div style="flex:1;background:rgba(255,246,236,0.07);border:1px solid rgba(243,213,165,0.22);border-radius:14px;padding:8px 6px 10px 6px;">
              <div style="font-family:'Outfit',sans-serif;font-size:16px;font-weight:900;color:#f7b2c4;line-height:1.15;">${formatNumber(coupleStats.affectionCounts.heartEmojis)}</div>
              <div style="font-size:7.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:rgba(255,246,236,0.72);margin-top:2px;line-height:1.25;">CORAÇÕES</div>
            </div>
          </div>
        </div>

        <div style="position:relative;z-index:5;border-top:1px solid rgba(243,213,165,0.25);border-bottom:1px solid rgba(243,213,165,0.25);padding:12px 10px 13px 10px;">
          <div style="font-family:'Instrument Serif',Georgia,serif;font-style:italic;font-size:17px;line-height:1.32;color:#fff6ec;">
            “${renderTwemojiHtml(truncateLabel(cleanDedication, 110))}”
          </div>
        </div>

        ${giftFooterHtml}
      </div>
    `;
    return;
  }

  // --- CARD FINAL 9:16 (342x608px) ---
  storyCardContainer.innerHTML = `
    <div id="story-export-card" style="
      width: 342px;
      height: 608px;
      background: ${palette.canvasBg};
      color: ${palette.textMain};
      padding: ${cardPadding};
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border-radius: 26px;
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      box-sizing: border-box;
      position: relative;
      overflow: hidden;
      text-align: left;
      box-shadow: 0 24px 60px -12px rgba(0, 0, 0, 0.8);
    ">
      ${palette.decorSvg}

      <!-- Cabeçalho Editorial -->
      <div style="position: relative; z-index: 2;">
        <div style="display: flex; justify-content: space-between; align-items: center;">
          <span style="display: inline-block; font-family: 'Outfit', sans-serif; font-size: 9px; font-weight: 900; letter-spacing: 0.14em; text-transform: uppercase; color: ${palette.badgeText}; background: ${palette.badgeBg}; padding: 5px 11px 6px 11px; border-radius: 999px; line-height: 1.15;">
            <span class="h2c-shift-pill" style="display:inline-block;">WRAPPED 2026</span>
          </span>
          <span style="font-size: 9.5px; font-weight: 700; color: ${palette.textMuted}; line-height: 1.2;">
            ${escapeHtml(stats.dateRange.start)} – ${escapeHtml(stats.dateRange.end)}
          </span>
        </div>

        <div style="font-family: 'Outfit', sans-serif; font-size: ${headerFontSize}px; font-weight: 900; color: ${palette.textMain}; margin-top: 9px; line-height: 1.28; padding-bottom: 1px;">
          ${subtitleNames}
        </div>
      </div>

      <!-- Hero Centerpiece (Avatares Duplos / Foto + Número Gigante) -->
      <div style="position: relative; z-index: 2; display: flex; align-items: center; gap: 11px;">
        <div style="flex-shrink: 0;">
          ${centerpieceHtml}
        </div>
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.14em; color: ${palette.textMuted}; font-weight: 800; line-height: 1.25;">
            TOTAL DE MENSAGENS
          </div>
          <div style="font-family: 'Outfit', sans-serif; font-size: 34px; line-height: 1.08; font-weight: 900; color: ${palette.heroNumberColor}; margin: 2px 0 6px 0; letter-spacing: -0.025em;">
            ${formatNumber(stats.totalMessages)}
          </div>
          <div style="display: inline-block; background: ${palette.dominanceBg}; color: ${palette.dominanceText}; border-radius: 999px; padding: 5px 11px 6px 11px; font-family: 'Outfit', sans-serif; font-size: 10.5px; font-weight: 900; line-height: 1.15;">
            <span style="display: inline-block; vertical-align: middle; margin-right: 4px; line-height: 1;">${renderTwemojiHtml('🏆')}</span><span class="h2c-shift-pill" style="display: inline-block; vertical-align: middle;">${renderTwemojiHtml(shortTopName)} (${topSender.percentage}%)</span>
          </div>
        </div>
      </div>

      <!-- Cards Flutuantes Assimétricos com Fita Lateral SVG (nunca corta no html2canvas!) -->
      <div style="position: relative; z-index: 2;">

        <!-- Card Flutuante 1: Pódio Top 3 Emojis (Twemoji) -->
        <div style="
          position: relative;
          background: ${palette.emojiCardBg};
          color: ${palette.emojiCardText};
          border-radius: 16px;
          padding: 10px 12px 12px 32px;
          width: 95%;
          transform: rotate(-1.5deg);
          box-shadow: 0 10px 22px rgba(0,0,0,0.3);
          z-index: 3;
          min-height: 74px;
          box-sizing: border-box;
        ">
          ${buildVerticalRibbonSvg('RETRO 2026', palette.emojiRibbonBg, palette.emojiRibbonText, 76, 'left')}

          <div style="font-size: 8px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.84; line-height: 1.25;">
            TOP 3 EMOJIS VICIADOS
          </div>
          ${storyEmojisBlock}
        </div>

        <!-- Card Flutuante 2: Top 5 Palavras (com folga real sem cobrir o card acima) -->
        <div style="
          position: relative;
          background: ${palette.wordsCardBg};
          border: 1.5px solid ${palette.wordsCardBorder};
          border-radius: 16px;
          padding: 10px 32px 8px 13px;
          width: 96%;
          margin-left: auto;
          margin-top: 8px;
          transform: rotate(1.1deg);
          box-shadow: 0 12px 24px rgba(0,0,0,0.38);
          z-index: 4;
          min-height: 86px;
          box-sizing: border-box;
        ">
          ${buildVerticalRibbonSvg('TOP PALAVRAS', palette.wordsRibbonBg, palette.wordsRibbonText, 92, 'right')}

          <div style="font-size: 8px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.13em; color: ${palette.wordsTitleColor}; margin-bottom: 6px; line-height: 1.25;">
            ASSUNTOS QUE BOMBARAM
          </div>
          <div style="font-size: 0; line-height: 1;">
            ${storyWordsPills}
          </div>
        </div>
      </div>

      <!-- Métricas de Mês + Pico -->
      <div style="position: relative; z-index: 2; display: flex; gap: 8px;">
        <div style="flex: 1; background: ${palette.statBg}; border: 1px solid ${palette.statBorder}; border-radius: 14px; padding: 8px 10px 9px 10px;">
          <div style="font-size: 7.5px; text-transform: uppercase; letter-spacing: 0.12em; color: ${palette.statLabel1}; font-weight: 800; line-height: 1.25;">MÊS NO AUGE</div>
          <div style="font-family: 'Outfit', sans-serif; font-size: 12.5px; font-weight: 900; color: #ffffff; margin-top: 2px; line-height: 1.25;">${escapeHtml(stats.mostActiveMonth.label)}</div>
          <div style="font-size: 9px; color: rgba(255,255,255,0.78); margin-top: 1px; line-height: 1.25;">${formatNumber(stats.mostActiveMonth.count)} msgs</div>
        </div>
        <div style="flex: 1; background: ${palette.statBg}; border: 1px solid ${palette.statBorder}; border-radius: 14px; padding: 8px 10px 9px 10px;">
          <div style="font-size: 7.5px; text-transform: uppercase; letter-spacing: 0.12em; color: ${palette.statLabel2}; font-weight: 800; line-height: 1.25;">HORA DO PICO</div>
          <div style="font-family: 'Outfit', sans-serif; font-size: 12.5px; font-weight: 900; color: #ffffff; margin-top: 2px; line-height: 1.25;">${escapeHtml(stats.peakDayAndHour.combo.dayShortLabel)} às ${escapeHtml(stats.peakDayAndHour.combo.hourLabel)}</div>
          <div style="font-size: 9px; color: rgba(255,255,255,0.78); margin-top: 2px; line-height: 1.3;">
            <span style="display: inline-block; vertical-align: middle;">Streak ${stats.dateRange.longestStreakDays} ${stats.dateRange.longestStreakDays === 1 ? 'dia' : 'dias'}</span>
            <span style="display: inline-block; vertical-align: -1px; margin-left: 2px;">${renderTwemojiHtml('🔥')}</span>
          </div>
        </div>
      </div>

      ${storyMediaStripHtml}

      ${cardFooterHtml}

    </div>
  `;
}

/**
 * Garante que todas as imagens (Twemoji PNG + foto local) estejam carregadas antes do html2canvas.
 */
async function waitForCardImages(cardElement) {
  const images = Array.from(cardElement.querySelectorAll('img'));
  await Promise.all(
    images.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise((resolve) => {
        const timer = setTimeout(resolve, 4500);
        img.addEventListener(
          'load',
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
        img.addEventListener(
          'error',
          () => {
            clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
      });
    })
  );
}

/**
 * Gera e baixa a imagem PNG 9:16 do card dos Stories via html2canvas (com useCORS e allowTaint).
 */
export async function exportStoryCardAsPng(cardElement) {
  if (!cardElement) {
    throw new Error('Card dos Stories ainda não foi gerado.');
  }
  if (typeof window === 'undefined' || typeof window.html2canvas !== 'function') {
    throw new Error('Biblioteca html2canvas não carregada.');
  }

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  await waitForCardImages(cardElement);

  const canvas = await window.html2canvas(cardElement, {
    scale: 3, // 342x608 -> 1026x1824px (9:16 HD)
    useCORS: true,
    allowTaint: true,
    backgroundColor: null,
    logging: false,
    onclone(clonedDoc) {
      // Corrige preflight do Tailwind e compensa o deslocamento vertical de baseline do html2canvas na fonte Outfit
      const styleFix = clonedDoc.createElement('style');
      styleFix.textContent = `
        #story-export-card img.emoji {
          display: inline-block !important;
          vertical-align: -0.14em !important;
        }
        #story-export-card * {
          box-sizing: border-box !important;
        }
        #story-export-card > svg {
          z-index: 0 !important;
        }
        #story-export-card > div {
          position: relative !important;
          z-index: 5 !important;
        }
        #story-export-card .h2c-shift-avatar {
          position: relative !important;
          top: -6px !important;
        }
        #story-export-card .h2c-shift-pill {
          position: relative !important;
          top: -3px !important;
        }
        #story-export-card .h2c-shift-pill img.emoji {
          vertical-align: -0.05em !important;
        }
        #story-export-card .h2c-shift-sm {
          position: relative !important;
          top: -2px !important;
        }
      `;
      clonedDoc.head.appendChild(styleFix);
    },
  });

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = 'meuzapwrapped-2026-stories.png';
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  return dataUrl;
}
