import { detectDeviceEnvironment } from './device.js';
import { extractChatTextFromFile } from './extractor.js';
import { parseWhatsAppChat } from './parser.js';
import { SAMPLE_CHAT_TEXT } from './sample-chat.js';
import {
  renderUnlockedWrapped,
  exportStoryCardAsPng,
  cropSquarePhotoDataUrl,
} from './story-card.js';

const POLL_INTERVAL_MS = 3000;

const state = {
  stats: null,
  paymentId: null,
  pollTimer: null,
  cardTheme: 'noite',
  cardPhotoDataUrl: null,
  isDevLocalhost:
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1',
};

const els = {
  webviewBanner: document.getElementById('webview-banner'),
  webviewBrowserName: document.getElementById('webview-browser-name'),
  copyLinkBtn: document.getElementById('copy-link-btn'),

  tabIos: document.getElementById('tab-ios'),
  tabAndroid: document.getElementById('tab-android'),
  tutorialIos: document.getElementById('tutorial-ios'),
  tutorialAndroid: document.getElementById('tutorial-android'),

  uploadSection: document.getElementById('upload-section'),
  dropZone: document.getElementById('drop-zone'),
  fileInput: document.getElementById('chat-file-input'),
  sampleBtn: document.getElementById('sample-chat-btn'),
  errorBox: document.getElementById('upload-error'),

  loadingSection: document.getElementById('loading-section'),
  loadingText: document.getElementById('loading-status-text'),

  teaserSection: document.getElementById('teaser-section'),
  teaserTotalMessages: document.getElementById('teaser-total-messages'),
  unlockCtaBtn: document.getElementById('unlock-cta-btn'),
  teaserResetBtn: document.getElementById('teaser-reset-btn'),

  pixModal: document.getElementById('pix-modal'),
  closePixModalBtn: document.getElementById('close-pix-modal'),
  pixLoadingState: document.getElementById('pix-loading-state'),
  pixReadyState: document.getElementById('pix-ready-state'),
  pixStatusBadge: document.getElementById('pix-status-badge'),
  pixCheckNowBtn: document.getElementById('pix-check-now-btn'),
  pixErrorState: document.getElementById('pix-error-state'),
  pixErrorTitle: document.getElementById('pix-error-title'),
  pixErrorMessage: document.getElementById('pix-error-message'),
  pixRetryBtn: document.getElementById('pix-retry-btn'),
  pixQrImg: document.getElementById('pix-qr-img'),
  pixCopyInput: document.getElementById('pix-copy-input'),
  pixCopyBtn: document.getElementById('pix-copy-btn'),
  devUnlockBtn: document.getElementById('dev-unlock-btn'),

  unlockedSection: document.getElementById('unlocked-section'),
  unlockedMetricsGrid: document.getElementById('unlocked-metrics-grid'),
  storyPreviewWrapper: document.getElementById('story-preview-wrapper'),
  themeButtons: document.querySelectorAll('.theme-pill-btn'),
  cardPhotoInput: document.getElementById('card-photo-input'),
  cardPhotoLabel: document.getElementById('card-photo-label'),
  removeCardPhotoBtn: document.getElementById('remove-card-photo-btn'),
  downloadStoryBtn: document.getElementById('download-story-btn'),
  unlockedResetBtn: document.getElementById('unlocked-reset-btn'),
};

function showError(message) {
  els.errorBox.textContent = message;
  els.errorBox.classList.remove('hidden');
}

function clearError() {
  els.errorBox.textContent = '';
  els.errorBox.classList.add('hidden');
}

function switchView(activeView) {
  els.uploadSection.classList.add('hidden');
  els.loadingSection.classList.add('hidden');
  els.teaserSection.classList.add('hidden');
  els.unlockedSection.classList.add('hidden');

  if (activeView === 'upload') els.uploadSection.classList.remove('hidden');
  if (activeView === 'loading') els.loadingSection.classList.remove('hidden');
  if (activeView === 'teaser') els.teaserSection.classList.remove('hidden');
  if (activeView === 'unlocked') els.unlockedSection.classList.remove('hidden');
}

function setTutorialOS(os) {
  const showIos = os === 'ios';

  els.tutorialIos.classList.toggle('hidden', !showIos);
  els.tutorialAndroid.classList.toggle('hidden', showIos);

  els.tabIos.className = showIos
    ? 'flex-1 py-1.5 px-2.5 rounded-full text-[11px] font-bold bg-lime-300 text-zinc-950 transition cursor-pointer'
    : 'flex-1 py-1.5 px-2.5 rounded-full text-[11px] font-semibold text-white/65 hover:text-white transition cursor-pointer';

  els.tabAndroid.className = !showIos
    ? 'flex-1 py-1.5 px-2.5 rounded-full text-[11px] font-bold bg-lime-300 text-zinc-950 transition cursor-pointer'
    : 'flex-1 py-1.5 px-2.5 rounded-full text-[11px] font-semibold text-white/65 hover:text-white transition cursor-pointer';
}

function initDeviceExperience() {
  const device = detectDeviceEnvironment();

  setTutorialOS(device.isIOS ? 'ios' : 'android');

  if (device.isInAppWebView) {
    els.webviewBrowserName.textContent = device.preferredBrowser;
    els.webviewBanner.classList.remove('hidden');
  }

  els.copyLinkBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      els.copyLinkBtn.textContent = 'Link copiado!';
      setTimeout(() => {
        els.copyLinkBtn.textContent = 'Copiar link';
      }, 2200);
    } catch {
      els.copyLinkBtn.textContent = 'Copie na barra acima';
    }
  });
}

async function runAnalysisAnimationAndTeaser(rawText) {
  clearError();
  switchView('loading');

  const steps = [
    'Lendo seu histórico 100% no aparelho...',
    'Descobrindo quem manda mais mensagens...',
    'Contando emojis e palavras secretas...',
    'Calculando horários de pico...',
  ];

  let stepIndex = 0;
  els.loadingText.textContent = steps[0];

  const interval = setInterval(() => {
    stepIndex = (stepIndex + 1) % steps.length;
    els.loadingText.textContent = steps[stepIndex];
  }, 550);

  try {
    // Dá um respiro visual para a animação e evita travar o frame inicial em arquivos grandes
    await new Promise((r) => setTimeout(r, 300));
    const parsedStats = parseWhatsAppChat(rawText);
    await new Promise((r) => setTimeout(r, 1500));

    clearInterval(interval);
    state.stats = parsedStats;

    // Teaser: exibe APENAS o total de mensagens trocadas (dados reais do resto não vão pro DOM ainda!)
    els.teaserTotalMessages.textContent = parsedStats.totalMessages.toLocaleString('pt-BR');
    switchView('teaser');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    clearInterval(interval);
    switchView('upload');
    showError(err.message || 'Não foi possível ler este arquivo.');
  }
}

async function handleSelectedFile(file) {
  if (!file) return;
  clearError();
  try {
    const { text } = await extractChatTextFromFile(file);
    await runAnalysisAnimationAndTeaser(text);
  } catch (err) {
    switchView('upload');
    showError(err.message || 'Erro ao abrir o arquivo selecionado.');
  }
}

function stopPolling() {
  if (state.pollTimer) {
    clearInterval(state.pollTimer);
    state.pollTimer = null;
  }
}

function closePixModal() {
  stopPolling();
  els.pixModal.classList.add('hidden');
}

function renderCurrentWrapped() {
  if (!state.stats) return;
  renderUnlockedWrapped(state.stats, {
    webContainer: els.unlockedMetricsGrid,
    storyCardContainer: els.storyPreviewWrapper,
    theme: state.cardTheme,
    photoDataUrl: state.cardPhotoDataUrl,
  });
}

function unlockFullWrapped() {
  closePixModal();
  if (!state.stats) return;

  renderCurrentWrapped();
  switchView('unlocked');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function checkPaymentStatusOnce(paymentId, isManual = false) {
  if (!paymentId) return;
  if (isManual && els.pixStatusBadge) {
    els.pixStatusBadge.textContent = 'Verificando pagamento no Mercado Pago...';
  }

  try {
    const res = await fetch(`/status-pagamento/${encodeURIComponent(paymentId)}`);
    if (!res.ok) return;
    const data = await res.json();

    if (data.status === 'approved' || data.paid) {
      unlockFullWrapped();
      return;
    }

    if (data.status === 'rejected' || data.status === 'cancelled') {
      stopPolling();
      els.pixReadyState.classList.add('hidden');
      els.pixErrorState.classList.remove('hidden');
      els.pixErrorTitle.textContent = 'Pagamento cancelado ou expirado';
      els.pixErrorMessage.textContent = 'Gere um novo QR Code Pix para desbloquear sua retrospectiva.';
      return;
    }

    if (isManual && els.pixStatusBadge) {
      els.pixStatusBadge.textContent = 'Ainda pendente. Assim que compensar, liberamos em segundos!';
    }
  } catch {
    if (isManual && els.pixStatusBadge) {
      els.pixStatusBadge.textContent = 'Falha momentânea ao consultar. Tentando novamente...';
    }
  }
}

function startPaymentPolling(paymentId) {
  stopPolling();
  state.pollTimer = setInterval(() => {
    checkPaymentStatusOnce(paymentId, false);
  }, POLL_INTERVAL_MS);
}

async function openPixCheckoutModal() {
  els.pixModal.classList.remove('hidden');
  els.pixLoadingState.classList.remove('hidden');
  els.pixReadyState.classList.add('hidden');
  els.pixErrorState.classList.add('hidden');
  els.devUnlockBtn.classList.add('hidden');

  try {
    const res = await fetch('/gerar-pix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        totalMessages: state.stats?.totalMessages || 0,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const err = new Error(data.message || `Status ${res.status}`);
      err.code = data.error || null;
      throw err;
    }

    state.paymentId = data.id;

    if (data.qr_code_base64) {
      els.pixQrImg.src = `data:image/png;base64,${data.qr_code_base64}`;
      els.pixQrImg.classList.remove('hidden');
    } else {
      els.pixQrImg.classList.add('hidden');
    }

    els.pixCopyInput.value = data.qr_code || '';
    if (els.pixStatusBadge) {
      els.pixStatusBadge.textContent = 'Aguardando pagamento... (verificando a cada 3s)';
    }

    els.pixLoadingState.classList.add('hidden');
    els.pixReadyState.classList.remove('hidden');

    startPaymentPolling(data.id);
  } catch (err) {
    els.pixLoadingState.classList.add('hidden');
    els.pixErrorState.classList.remove('hidden');

    if (err?.code === 'MERCADOPAGO_NOT_CONFIGURED') {
      els.pixErrorTitle.textContent = 'Falta configurar a chave do Mercado Pago';
      els.pixErrorMessage.textContent =
        'Adicione seu MP_ACCESS_TOKEN no arquivo .env e reinicie o servidor para gerar Pix reais.';
      if (state.isDevLocalhost) {
        els.devUnlockBtn.classList.remove('hidden');
      }
    } else {
      els.pixErrorTitle.textContent = 'Não foi possível gerar o Pix agora';
      els.pixErrorMessage.textContent = err?.message || 'Verifique sua conexão e tente novamente.';
    }
  }
}

function resetApp() {
  stopPolling();
  state.stats = null;
  state.paymentId = null;
  state.cardPhotoDataUrl = null;
  els.fileInput.value = '';
  if (els.cardPhotoInput) els.cardPhotoInput.value = '';
  if (els.cardPhotoLabel) els.cardPhotoLabel.textContent = 'Adicionar foto nossa no card';
  if (els.removeCardPhotoBtn) els.removeCardPhotoBtn.classList.add('hidden');
  clearError();
  switchView('upload');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function bindEvents() {
  els.tabIos.addEventListener('click', () => setTutorialOS('ios'));
  els.tabAndroid.addEventListener('click', () => setTutorialOS('android'));

  els.fileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleSelectedFile(file);
  });

  ['dragenter', 'dragover'].forEach((evtName) => {
    els.dropZone.addEventListener(evtName, (e) => {
      e.preventDefault();
      els.dropZone.classList.add('border-lime-400', 'bg-lime-400/10');
    });
  });

  ['dragleave', 'drop'].forEach((evtName) => {
    els.dropZone.addEventListener(evtName, (e) => {
      e.preventDefault();
      els.dropZone.classList.remove('border-lime-400', 'bg-lime-400/10');
    });
  });

  els.dropZone.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) handleSelectedFile(file);
  });

  els.sampleBtn.addEventListener('click', () => {
    runAnalysisAnimationAndTeaser(SAMPLE_CHAT_TEXT);
  });

  els.unlockCtaBtn.addEventListener('click', openPixCheckoutModal);
  els.closePixModalBtn.addEventListener('click', closePixModal);
  els.pixRetryBtn?.addEventListener('click', openPixCheckoutModal);
  els.pixCheckNowBtn?.addEventListener('click', () => {
    checkPaymentStatusOnce(state.paymentId, true);
  });
  els.teaserResetBtn.addEventListener('click', resetApp);
  els.unlockedResetBtn.addEventListener('click', resetApp);

  els.pixCopyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(els.pixCopyInput.value);
      els.pixCopyBtn.textContent = 'Código Pix copiado!';
      setTimeout(() => {
        els.pixCopyBtn.textContent = 'Copiar Pix Copia e Cola';
      }, 2200);
    } catch {
      els.pixCopyInput.select();
    }
  });

  els.devUnlockBtn.addEventListener('click', () => {
    if (state.isDevLocalhost) {
      unlockFullWrapped();
    }
  });

  els.themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const chosen = btn.dataset.cardTheme || 'noite';
      state.cardTheme = chosen;
      els.themeButtons.forEach((b) => {
        b.classList.toggle('theme-pill-active', b === btn);
      });
      renderCurrentWrapped();
    });
  });

  els.cardPhotoInput?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.cardPhotoDataUrl = await cropSquarePhotoDataUrl(file);
      els.cardPhotoLabel.textContent = 'Trocar foto do card';
      els.removeCardPhotoBtn.classList.remove('hidden');
      renderCurrentWrapped();
    } catch (err) {
      alert(err.message || 'Erro ao processar foto.');
    }
  });

  els.removeCardPhotoBtn?.addEventListener('click', () => {
    state.cardPhotoDataUrl = null;
    if (els.cardPhotoInput) els.cardPhotoInput.value = '';
    els.cardPhotoLabel.textContent = 'Adicionar foto nossa no card';
    els.removeCardPhotoBtn.classList.add('hidden');
    renderCurrentWrapped();
  });

  els.downloadStoryBtn.addEventListener('click', async () => {
    const cardEl = document.getElementById('story-export-card');
    if (!cardEl) return;

    const originalText = els.downloadStoryBtn.textContent;
    els.downloadStoryBtn.disabled = true;
    els.downloadStoryBtn.textContent = 'Gerando imagem HD...';

    try {
      await exportStoryCardAsPng(cardEl);
      els.downloadStoryBtn.textContent = 'Imagem salva!';
      setTimeout(() => {
        els.downloadStoryBtn.textContent = originalText;
      }, 2200);
    } catch (err) {
      alert(err.message || 'Erro ao gerar imagem.');
      els.downloadStoryBtn.textContent = originalText;
    } finally {
      els.downloadStoryBtn.disabled = false;
    }
  });
}

initDeviceExperience();
bindEvents();
