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
      <svg width="342" height="608" viewBox="0 0 342 608" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;pointer-events:none;z-index:1;">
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
        <path d="M12 160 C4 128, 34 108, 46 128 C58 148, 22 172, 42 192" stroke="#22d3ee" stroke-width="5" stroke-linecap="round" fill="none"/>
        <path d="M124 72 C142 54, 168 62, 164 84" stroke="#bef264" stroke-width="5" stroke-linecap="round" fill="none"/>
        <circle cx="308" cy="186" r="10" stroke="#bef264" stroke-width="4" fill="none"/>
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
      <svg width="342" height="608" viewBox="0 0 342 608" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;pointer-events:none;z-index:1;">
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
      <svg width="342" height="608" viewBox="0 0 342 608" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;pointer-events:none;z-index:1;">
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
      <svg width="342" height="608" viewBox="0 0 342 608" fill="none" xmlns="http://www.w3.org/2000/svg" style="position:absolute;inset:0;pointer-events:none;z-index:1;">
        <!-- Corações e rabiscos estilo imagem 4 -->
        <path d="M26 78 C18 64, 4 68, 8 82 C12 96, 30 106, 32 106 C32 106, 48 92, 46 78 C44 66, 30 64, 26 78 Z" stroke="#bef264" stroke-width="3.5" fill="none"/>
        <path d="M294 128 C288 116, 276 120, 280 132 C284 144, 298 152, 300 152 C300 152, 314 140, 312 128 C310 118, 298 116, 294 128 Z" stroke="#f472b6" stroke-width="3.5" fill="none"/>
        <path d="M-8 486 C48 456, 78 524, 128 492" stroke="#22d3ee" stroke-width="6" stroke-linecap="round" fill="none"/>
        <path d="M250 38 C286 24, 302 68, 344 52" stroke="#ec4899" stroke-width="6" stroke-linecap="round" fill="none"/>
      </svg>
    `,
  },
};

/**
 * Gera os cards editoriais da tela web + o Card 9:16 oficial com Twemoji e foto opcional.
 */
export function renderUnlockedWrapped(
  stats,
  { webContainer, storyCardContainer, theme = 'noite', photoDataUrl = null }
) {
  const palette = CARD_THEMES[theme] || CARD_THEMES.noite;
  const topSender = stats.topSender;
  const secondSender = stats.participants[1] || null;
  const domain = getDisplayDomain();

  const subtitleNames = secondSender
    ? `${renderTwemojiHtml(topSender.name)} & ${renderTwemojiHtml(secondSender.name)}`
    : renderTwemojiHtml(topSender.name);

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

      <div class="grid grid-cols-2 gap-3">
        <div class="rounded-[26px] p-4 bg-gradient-to-br from-pink-500/35 to-rose-700/30 border border-white/20">
          <span class="text-[10px] font-bold uppercase tracking-widest text-pink-200">Mês mais intenso</span>
          <div class="font-display text-xl font-black text-white mt-1 leading-tight">${escapeHtml(stats.mostActiveMonth.label)}</div>
          <p class="text-xs text-white/75 mt-1">${formatNumber(stats.mostActiveMonth.count)} msgs</p>
        </div>

        <div class="rounded-[26px] p-4 bg-gradient-to-br from-cyan-500/35 to-indigo-700/30 border border-white/20">
          <span class="text-[10px] font-bold uppercase tracking-widest text-cyan-200">Horário de pico</span>
          <div class="font-display text-xl font-black text-white mt-1 leading-tight">${escapeHtml(stats.peakDayAndHour.combo.dayShortLabel)} às ${escapeHtml(stats.peakDayAndHour.combo.hourLabel)}</div>
          <p class="text-xs text-white/75 mt-1">Streak: ${stats.dateRange.longestStreakDays} dias ${renderTwemojiHtml('🔥')}</p>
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

  // --- PÓDIO TOP 3 EMOJIS COM TWEMOJI (CARD 9:16) ---
  const [e1, e2, e3] = stats.topEmojis;

  const storyEmojisBlock =
    stats.topEmojis.length > 0
      ? `
        <div style="display: flex; align-items: flex-end; gap: 6px; margin-top: 6px;">
          ${
            e1
              ? `<div style="background: ${palette.emojiChipBg}; color: ${palette.emojiChipText}; border-radius: 14px; padding: 6px 10px; display: flex; align-items: center; gap: 6px; box-shadow: 0 6px 14px rgba(0,0,0,0.28);">
                  <span style="font-size: 26px; line-height: 1; display: inline-flex; align-items: center;">${renderTwemojiHtml(e1.emoji)}</span>
                  <span style="font-family: 'Outfit', sans-serif; font-size: 13px; font-weight: 900; color: #bef264;">${formatNumber(e1.count)}x</span>
                </div>`
              : ''
          }
          ${
            e2
              ? `<div style="background: ${palette.emojiChipBg}; color: ${palette.emojiChipText}; opacity: 0.92; border-radius: 12px; padding: 5px 8px; display: flex; align-items: center; gap: 4px;">
                  <span style="font-size: 19px; line-height: 1; display: inline-flex; align-items: center;">${renderTwemojiHtml(e2.emoji)}</span>
                  <span style="font-family: 'Outfit', sans-serif; font-size: 11px; font-weight: 800;">${formatNumber(e2.count)}</span>
                </div>`
              : ''
          }
          ${
            e3
              ? `<div style="background: ${palette.emojiChipBg}; color: ${palette.emojiChipText}; opacity: 0.85; border-radius: 12px; padding: 5px 8px; display: flex; align-items: center; gap: 4px;">
                  <span style="font-size: 17px; line-height: 1; display: inline-flex; align-items: center;">${renderTwemojiHtml(e3.emoji)}</span>
                  <span style="font-family: 'Outfit', sans-serif; font-size: 11px; font-weight: 800;">${formatNumber(e3.count)}</span>
                </div>`
              : ''
          }
        </div>
      `
      : `<div style="font-size: 11px; font-weight: 700; color: ${palette.emojiCardText}; margin-top: 4px;">Sem emojis nesta conversa</div>`;

  // --- TOP 5 PALAVRAS EM PÍLULAS ASSIMÉTRICAS ---
  const storyWordsPills =
    stats.topWords.length > 0
      ? stats.topWords
          .map((w, idx) => {
            if (idx === 0) {
              return `<span style="display: inline-flex; align-items: center; gap: 5px; background: ${palette.pill1Bg}; color: ${palette.pill1Text}; border-radius: 999px; padding: 4px 10px; font-family: 'Outfit', sans-serif; font-size: 12.5px; font-weight: 900; text-transform: uppercase;">1. ${escapeHtml(w.word)} <span style="font-size: 10px; opacity: 0.78;">${formatNumber(w.count)}</span></span>`;
            }
            if (idx === 1) {
              return `<span style="display: inline-flex; align-items: center; gap: 4px; background: ${palette.pill2Bg}; color: ${palette.pill2Text}; border-radius: 999px; padding: 4px 9px; font-family: 'Outfit', sans-serif; font-size: 11.5px; font-weight: 900; text-transform: uppercase;">2. ${escapeHtml(w.word)}</span>`;
            }
            if (idx === 2) {
              return `<span style="display: inline-flex; align-items: center; gap: 4px; background: ${palette.pill3Bg}; color: ${palette.pill3Text}; border-radius: 999px; padding: 4px 9px; font-family: 'Outfit', sans-serif; font-size: 11.5px; font-weight: 900; text-transform: uppercase;">3. ${escapeHtml(w.word)}</span>`;
            }
            return `<span style="display: inline-flex; align-items: center; background: ${palette.pillRestBg}; color: ${palette.pillRestText}; border-radius: 999px; padding: 3px 8px; font-family: 'Outfit', sans-serif; font-size: 10.5px; font-weight: 800;">${idx + 1}. ${escapeHtml(w.word)}</span>`;
          })
          .join('')
      : `<span style="font-size: 11px; color: ${palette.pillRestText};">Poucas palavras recorrentes</span>`;

  // --- QUADRADO CENTRAL (FOTO DO USUÁRIO OU ARTE EDITORIAL ESTILO SPOTIFY) ---
  const centerpieceSquareHtml = photoDataUrl
    ? `<img src="${photoDataUrl}" alt="Foto da conversa" style="width: 90px; height: 90px; border-radius: 18px; border: 2.5px solid ${palette.frameBorder}; display: block; box-shadow: 0 12px 26px rgba(0,0,0,0.4);" />`
    : `<div style="
        width: 90px;
        height: 90px;
        border-radius: 18px;
        background: ${palette.frameBg};
        border: 2.5px solid ${palette.frameBorder};
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        position: relative;
        overflow: hidden;
        box-shadow: 0 12px 26px rgba(0,0,0,0.4);
      ">
        <div style="font-size: 35px; line-height: 1; display: inline-flex; align-items: center; justify-content: center;">
          ${e1 ? renderTwemojiHtml(e1.emoji) : renderTwemojiHtml('💬')}
        </div>
        <div style="font-family: 'Outfit', sans-serif; font-size: 9.5px; font-weight: 900; letter-spacing: 0.12em; color: #bef264; margin-top: 5px;">
          ZAP 2026
        </div>
      </div>`;

  // --- FAIXA COMPACTA DE FIGURINHAS & PODCASTER NO CARD 9:16 ---
  let storyMediaStripHtml = '';
  if (mediaStats.stickerChampion || mediaStats.audioChampion) {
    storyMediaStripHtml = `
      <div style="position: relative; z-index: 2; display: flex; gap: 8px;">
        <div style="flex: 1; min-width: 0; background: ${palette.statBg}; border: 1px solid ${palette.statBorder}; border-radius: 14px; padding: 6px 10px;">
          <div style="font-size: 7.5px; text-transform: uppercase; letter-spacing: 0.1em; color: #fde047; font-weight: 800; display: flex; align-items: center; gap: 3px;">
            <span style="display:inline-flex; align-items:center;">${renderTwemojiHtml('🎨')}</span>
            <span>FIGURINHAS</span>
          </div>
          <div style="font-family: 'Outfit', sans-serif; font-size: 11.5px; font-weight: 900; color: #ffffff; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${
              mediaStats.stickerChampion
                ? `${renderTwemojiHtml(mediaStats.stickerChampion.name)} (${formatNumber(mediaStats.stickerChampion.count)})`
                : '0 enviadas'
            }
          </div>
        </div>
        <div style="flex: 1; min-width: 0; background: ${palette.statBg}; border: 1px solid ${palette.statBorder}; border-radius: 14px; padding: 6px 10px;">
          <div style="font-size: 7.5px; text-transform: uppercase; letter-spacing: 0.1em; color: #86efac; font-weight: 800; display: flex; align-items: center; gap: 3px;">
            <span style="display:inline-flex; align-items:center;">${renderTwemojiHtml('🎙️')}</span>
            <span>PODCASTER</span>
          </div>
          <div style="font-family: 'Outfit', sans-serif; font-size: 11.5px; font-weight: 900; color: #ffffff; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
            ${
              mediaStats.audioChampion
                ? `${renderTwemojiHtml(mediaStats.audioChampion.name)} (${formatNumber(mediaStats.audioChampion.count)})`
                : '0 áudios'
            }
          </div>
        </div>
      </div>
    `;
  } else if (mediaStats.mediaChampion) {
    storyMediaStripHtml = `
      <div style="position: relative; z-index: 2; background: ${palette.statBg}; border: 1px solid ${palette.statBorder}; border-radius: 14px; padding: 6px 11px; display: flex; align-items: center; justify-content: space-between; gap: 8px;">
        <span style="font-size: 8px; text-transform: uppercase; letter-spacing: 0.1em; color: #fde047; font-weight: 800; display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0;">
          <span style="display:inline-flex; align-items:center;">${renderTwemojiHtml('📸')}</span>
          <span>REI DAS MÍDIAS</span>
        </span>
        <span style="font-family: 'Outfit', sans-serif; font-size: 11.5px; font-weight: 900; color: #ffffff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
          ${renderTwemojiHtml(mediaStats.mediaChampion.name)} (${formatNumber(mediaStats.mediaChampion.count)})
        </span>
      </div>
    `;
  }

  // --- CARD FINAL 9:16 (342x608px) ---
  storyCardContainer.innerHTML = `
    <div id="story-export-card" style="
      width: 342px;
      height: 608px;
      background: ${palette.canvasBg};
      color: ${palette.textMain};
      padding: 14px 16px 13px 16px;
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
          <span style="font-family: 'Outfit', sans-serif; font-size: 9.5px; font-weight: 900; letter-spacing: 0.14em; text-transform: uppercase; color: ${palette.badgeText}; background: ${palette.badgeBg}; padding: 4px 10px; border-radius: 999px;">
            WRAPPED 2026
          </span>
          <span style="font-size: 9.5px; font-weight: 700; color: ${palette.textMuted};">
            ${escapeHtml(stats.dateRange.start)} – ${escapeHtml(stats.dateRange.end)}
          </span>
        </div>

        <div style="font-family: 'Outfit', sans-serif; font-size: 16px; font-weight: 900; color: ${palette.textMain}; margin-top: 7px; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
          ${subtitleNames}${stats.participantsCount > 2 ? ` +${stats.participantsCount - 2}` : ''}
        </div>
      </div>

      <!-- Hero Centerpiece (Foto/Arte Quadrada + Número Gigante) -->
      <div style="position: relative; z-index: 2; display: flex; align-items: center; gap: 12px; margin: 2px 0;">
        <div style="flex-shrink: 0;">
          ${centerpieceSquareHtml}
        </div>
        <div style="flex: 1; min-width: 0;">
          <div style="font-size: 9px; text-transform: uppercase; letter-spacing: 0.15em; color: ${palette.textMuted}; font-weight: 800;">
            TOTAL DE MENSAGENS
          </div>
          <div style="font-family: 'Outfit', sans-serif; font-size: 37px; line-height: 0.94; font-weight: 900; color: ${palette.heroNumberColor}; margin: 3px 0 6px 0; letter-spacing: -0.025em;">
            ${formatNumber(stats.totalMessages)}
          </div>
          <div style="display: inline-flex; align-items: center; gap: 4px; background: ${palette.dominanceBg}; color: ${palette.dominanceText}; border-radius: 999px; padding: 4px 9px; font-family: 'Outfit', sans-serif; font-size: 10.5px; font-weight: 900; max-width: 100%; overflow: hidden; white-space: nowrap;">
            <span style="display:inline-flex; align-items:center;">${renderTwemojiHtml('🏆')}</span>
            <span style="overflow:hidden; text-overflow:ellipsis;">${renderTwemojiHtml(topSender.name)} (${topSender.percentage}%)</span>
          </div>
        </div>
      </div>

      <!-- Cards Flutuantes Assimétricos com Fita Lateral 90° -->
      <div style="position: relative; z-index: 2; padding-top: 2px;">

        <!-- Card Flutuante 1: Pódio Top 3 Emojis (Twemoji) -->
        <div style="
          position: relative;
          background: ${palette.emojiCardBg};
          color: ${palette.emojiCardText};
          border-radius: 20px;
          padding: 10px 12px 11px 31px;
          width: 93%;
          transform: rotate(-2deg);
          box-shadow: 0 12px 26px rgba(0,0,0,0.34);
          z-index: 3;
        ">
          <div style="
            position: absolute;
            left: 0;
            top: 0;
            bottom: 0;
            width: 24px;
            background: ${palette.emojiRibbonBg};
            border-radius: 20px 0 0 20px;
            overflow: hidden;
          ">
            <span style="
              position: absolute;
              left: 50%;
              top: 50%;
              font-family: 'Outfit', sans-serif;
              font-size: 7.5px;
              font-weight: 900;
              letter-spacing: 0.14em;
              color: ${palette.emojiRibbonText};
              white-space: nowrap;
              transform: translate(-50%, -50%) rotate(-90deg);
            ">RETROSPECTIVA 2026</span>
          </div>

          <div style="font-size: 8.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.12em; opacity: 0.8;">
            TOP 3 EMOJIS VICIADOS
          </div>
          ${storyEmojisBlock}
        </div>

        <!-- Card Flutuante 2: Top 5 Palavras Sobreposto -->
        <div style="
          position: relative;
          background: ${palette.wordsCardBg};
          border: 1.5px solid ${palette.wordsCardBorder};
          border-radius: 20px;
          padding: 11px 31px 11px 13px;
          width: 95%;
          margin-left: auto;
          margin-top: -7px;
          transform: rotate(1.5deg);
          box-shadow: 0 14px 28px rgba(0,0,0,0.42);
          z-index: 4;
        ">
          <div style="
            position: absolute;
            right: 0;
            top: 0;
            bottom: 0;
            width: 24px;
            background: ${palette.wordsRibbonBg};
            border-radius: 0 20px 20px 0;
            overflow: hidden;
          ">
            <span style="
              position: absolute;
              left: 50%;
              top: 50%;
              font-family: 'Outfit', sans-serif;
              font-size: 7.5px;
              font-weight: 900;
              letter-spacing: 0.14em;
              color: ${palette.wordsRibbonText};
              white-space: nowrap;
              transform: translate(-50%, -50%) rotate(90deg);
            ">TOP PALAVRAS</span>
          </div>

          <div style="font-size: 8.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.13em; color: ${palette.wordsTitleColor}; margin-bottom: 6px;">
            ASSUNTOS QUE BOMBARAM
          </div>
          <div style="display: flex; flex-wrap: wrap; gap: 4.5px; align-items: center;">
            ${storyWordsPills}
          </div>
        </div>
      </div>

      <!-- Métricas de Mês + Pico -->
      <div style="position: relative; z-index: 2; display: flex; gap: 8px;">
        <div style="flex: 1; background: ${palette.statBg}; border: 1px solid ${palette.statBorder}; border-radius: 14px; padding: 7px 10px;">
          <div style="font-size: 7.5px; text-transform: uppercase; letter-spacing: 0.12em; color: ${palette.statLabel1}; font-weight: 800;">MÊS NO AUGE</div>
          <div style="font-family: 'Outfit', sans-serif; font-size: 13px; font-weight: 900; color: #ffffff; margin-top: 2px;">${escapeHtml(stats.mostActiveMonth.label)}</div>
          <div style="font-size: 9px; color: rgba(255,255,255,0.75);">${formatNumber(stats.mostActiveMonth.count)} msgs</div>
        </div>
        <div style="flex: 1; background: ${palette.statBg}; border: 1px solid ${palette.statBorder}; border-radius: 14px; padding: 7px 10px;">
          <div style="font-size: 7.5px; text-transform: uppercase; letter-spacing: 0.12em; color: ${palette.statLabel2}; font-weight: 800;">HORA DO PICO</div>
          <div style="font-family: 'Outfit', sans-serif; font-size: 13px; font-weight: 900; color: #ffffff; margin-top: 2px;">${escapeHtml(stats.peakDayAndHour.combo.dayShortLabel)} às ${escapeHtml(stats.peakDayAndHour.combo.hourLabel)}</div>
          <div style="font-size: 9px; color: rgba(255,255,255,0.75); display: flex; align-items: center; gap: 3px;">
            <span>Streak ${stats.dateRange.longestStreakDays} dias</span>
            <span style="display:inline-flex; align-items:center;">${renderTwemojiHtml('🔥')}</span>
          </div>
        </div>
      </div>

      ${storyMediaStripHtml}

      <!-- Rodapé estilo Logo Oficial Spotify Wrapped -->
      <div style="
        position: relative;
        z-index: 2;
        background: ${palette.footerBg};
        border: 1.5px solid ${palette.footerBorder};
        border-radius: 999px;
        padding: 8px 14px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
      ">
        ${getWhatsappIconSvg(23, palette.waBg, palette.waIcon)}
        <div style="display: flex; flex-direction: column; line-height: 1;">
          <span style="font-size: 7.5px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: ${palette.footerSub}; margin-bottom: 2px;">
            FAÇA O SEU AGORA
          </span>
          <span style="font-family: 'Outfit', sans-serif; font-size: 13.5px; font-weight: 900; letter-spacing: 0.06em; color: ${palette.footerBrand};">
            ${escapeHtml(domain)}
          </span>
        </div>
      </div>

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
