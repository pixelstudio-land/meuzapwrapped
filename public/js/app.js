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
  cardTheme: 'coral',
  cardPhoto1DataUrl: null,
  cardPhoto2DataUrl: null,
  dedication: '',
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
  teaserStoryPreviewWrapper: document.getElementById('teaser-story-preview-wrapper'),
  downloadFreeStoryBtn: document.getElementById('download-free-story-btn'),
  lockedUpgradeButtons: document.querySelectorAll('.locked-upgrade-btn'),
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
  couponToggleBtn: document.getElementById('coupon-toggle-btn'),
  couponForm: document.getElementById('coupon-form'),
  couponCodeInput: document.getElementById('coupon-code-input'),
  couponApplyBtn: document.getElementById('coupon-apply-btn'),
  couponFeedback: document.getElementById('coupon-feedback'),
  devUnlockBtn: document.getElementById('dev-unlock-btn'),

  unlockedSection: document.getElementById('unlocked-section'),
  unlockedMetricsGrid: document.getElementById('unlocked-metrics-grid'),
  storyPreviewWrapper: document.getElementById('story-preview-wrapper'),
  themeButtons: document.querySelectorAll('.theme-pill-btn'),
  cardPhotoInput1: document.getElementById('card-photo-input-1'),
  cardPhotoLabel1: document.getElementById('card-photo-label-1'),
  cardPhotoInput2: document.getElementById('card-photo-input-2'),
  cardPhotoLabel2: document.getElementById('card-photo-label-2'),
  removeCardPhotoBtn: document.getElementById('remove-card-photo-btn'),
  dedicationWrap: document.getElementById('dedication-wrap'),
  dedicationInput: document.getElementById('dedication-input'),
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

    // Modo grátis: gera card 9:16 com a marca zap.superweb.fun para compartilhamento viral
    if (els.storyPreviewWrapper) els.storyPreviewWrapper.innerHTML = '';
    if (els.teaserStoryPreviewWrapper) {
      renderUnlockedWrapped(parsedStats, {
        webContainer: null,
        storyCardContainer: els.teaserStoryPreviewWrapper,
        theme: 'coral',
        showWatermark: true,
      });
    }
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

function shortButtonName(name, fallback) {
  const clean = String(name || '').trim();
  if (!clean) return fallback;
  const first = clean.split(/\s+/)[0];
  return first.length > 10 ? `${first.slice(0, 9)}…` : first;
}

function updatePhotoButtonsUi() {
  const p1 = state.stats?.participants?.[0]?.name;
  const p2 = state.stats?.participants?.[1]?.name;
  if (els.cardPhotoLabel1) {
    const label1 = shortButtonName(p1, 'pessoa 1');
    els.cardPhotoLabel1.textContent = state.cardPhoto1DataUrl
      ? `Trocar foto (${label1})`
      : `Foto de ${label1}`;
  }
  const slot2Label = els.cardPhotoInput2?.closest('div')?.querySelector('label[for="card-photo-input-2"]');
  if (slot2Label) {
    slot2Label.classList.toggle('hidden', !p2);
  }
  if (els.cardPhotoLabel2 && p2) {
    const label2 = shortButtonName(p2, 'pessoa 2');
    els.cardPhotoLabel2.textContent = state.cardPhoto2DataUrl
      ? `Trocar foto (${label2})`
      : `Foto de ${label2}`;
  }
  if (els.removeCardPhotoBtn) {
    els.removeCardPhotoBtn.classList.toggle(
      'hidden',
      !state.cardPhoto1DataUrl && !state.cardPhoto2DataUrl
    );
  }
}

function renderCurrentWrapped() {
  if (!state.stats) return;
  updatePhotoButtonsUi();
  if (els.dedicationWrap) {
    els.dedicationWrap.classList.toggle('hidden', state.cardTheme !== 'presente');
  }
  if (els.teaserStoryPreviewWrapper) els.teaserStoryPreviewWrapper.innerHTML = '';
  renderUnlockedWrapped(state.stats, {
    webContainer: els.unlockedMetricsGrid,
    storyCardContainer: els.storyPreviewWrapper,
    theme: state.cardTheme,
    photo1DataUrl: state.cardPhoto1DataUrl,
    photo2DataUrl: state.cardPhoto2DataUrl,
    showWatermark: false,
    dedication: state.dedication,
  });

  const openPresenteBtn = document.getElementById('open-presente-btn');
  openPresenteBtn?.addEventListener('click', () => {
    state.cardTheme = 'presente';
    els.themeButtons.forEach((b) => {
      b.classList.toggle('theme-pill-active', b.dataset.cardTheme === 'presente');
    });
    renderCurrentWrapped();
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
  if (els.couponFeedback) {
    els.couponFeedback.classList.add('hidden');
    els.couponFeedback.textContent = '';
  }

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
  state.cardPhoto1DataUrl = null;
  state.cardPhoto2DataUrl = null;
  state.dedication = '';
  state.cardTheme = 'coral';
  els.fileInput.value = '';
  if (els.dedicationInput) els.dedicationInput.value = '';
  if (els.dedicationWrap) els.dedicationWrap.classList.add('hidden');
  els.themeButtons.forEach((b) => {
    b.classList.toggle('theme-pill-active', b.dataset.cardTheme === 'coral');
  });
  if (els.teaserStoryPreviewWrapper) els.teaserStoryPreviewWrapper.innerHTML = '';
  if (els.storyPreviewWrapper) els.storyPreviewWrapper.innerHTML = '';
  if (els.unlockedMetricsGrid) els.unlockedMetricsGrid.innerHTML = '';
  if (els.cardPhotoInput1) els.cardPhotoInput1.value = '';
  if (els.cardPhotoInput2) els.cardPhotoInput2.value = '';
  if (els.removeCardPhotoBtn) els.removeCardPhotoBtn.classList.add('hidden');
  if (els.couponCodeInput) els.couponCodeInput.value = '';
  if (els.couponForm) els.couponForm.classList.add('hidden');
  if (els.couponFeedback) {
    els.couponFeedback.classList.add('hidden');
    els.couponFeedback.textContent = '';
  }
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
  els.lockedUpgradeButtons.forEach((btn) => {
    btn.addEventListener('click', openPixCheckoutModal);
  });
  els.downloadFreeStoryBtn?.addEventListener('click', async () => {
    const cardEl = els.teaserStoryPreviewWrapper?.querySelector('#story-export-card');
    if (!cardEl) return;

    const originalText = els.downloadFreeStoryBtn.textContent;
    els.downloadFreeStoryBtn.disabled = true;
    els.downloadFreeStoryBtn.textContent = 'Gerando card grátis...';

    try {
      await exportStoryCardAsPng(cardEl);
      els.downloadFreeStoryBtn.textContent = 'Card salvo! Poste nos Stories ✨';
      setTimeout(() => {
        els.downloadFreeStoryBtn.textContent = originalText;
      }, 2400);
    } catch (err) {
      alert(err.message || 'Erro ao gerar imagem.');
      els.downloadFreeStoryBtn.textContent = originalText;
    } finally {
      els.downloadFreeStoryBtn.disabled = false;
    }
  });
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

  els.couponToggleBtn?.addEventListener('click', () => {
    const isHidden = els.couponForm?.classList.contains('hidden');
    els.couponForm?.classList.toggle('hidden', !isHidden);
    if (isHidden) els.couponCodeInput?.focus();
  });

  els.couponForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = String(els.couponCodeInput?.value || '').trim();
    if (!code) {
      if (els.couponFeedback) {
        els.couponFeedback.className = 'mt-2 text-[11px] font-semibold text-amber-300';
        els.couponFeedback.textContent = 'Digite o código do cupom.';
      }
      return;
    }

    if (els.couponApplyBtn) {
      els.couponApplyBtn.disabled = true;
      els.couponApplyBtn.textContent = '...';
    }

    try {
      const res = await fetch('/validar-cupom', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.valid && data.free) {
        if (els.couponFeedback) {
          els.couponFeedback.className = 'mt-2 text-[11px] font-semibold text-lime-300';
          els.couponFeedback.textContent = data.message || 'Cupom aplicado! Liberando...';
        }
        stopPolling();
        setTimeout(() => unlockFullWrapped(), 250);
        return;
      }

      if (els.couponFeedback) {
        els.couponFeedback.className = 'mt-2 text-[11px] font-semibold text-rose-300';
        els.couponFeedback.textContent = data.message || 'Cupom inválido ou expirado.';
      }
    } catch {
      if (els.couponFeedback) {
        els.couponFeedback.className = 'mt-2 text-[11px] font-semibold text-rose-300';
        els.couponFeedback.textContent = 'Erro de conexão ao validar cupom.';
      }
    } finally {
      if (els.couponApplyBtn) {
        els.couponApplyBtn.disabled = false;
        els.couponApplyBtn.textContent = 'Aplicar';
      }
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

  els.dedicationInput?.addEventListener('input', (e) => {
    state.dedication = e.target.value || '';
    if (state.cardTheme === 'presente') {
      renderCurrentWrapped();
    }
  });

  els.cardPhotoInput1?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.cardPhoto1DataUrl = await cropSquarePhotoDataUrl(file);
      renderCurrentWrapped();
    } catch (err) {
      alert(err.message || 'Erro ao processar foto.');
    }
  });

  els.cardPhotoInput2?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      state.cardPhoto2DataUrl = await cropSquarePhotoDataUrl(file);
      renderCurrentWrapped();
    } catch (err) {
      alert(err.message || 'Erro ao processar foto.');
    }
  });

  els.removeCardPhotoBtn?.addEventListener('click', () => {
    state.cardPhoto1DataUrl = null;
    state.cardPhoto2DataUrl = null;
    if (els.teaserStoryPreviewWrapper) els.teaserStoryPreviewWrapper.innerHTML = '';
  if (els.storyPreviewWrapper) els.storyPreviewWrapper.innerHTML = '';
  if (els.unlockedMetricsGrid) els.unlockedMetricsGrid.innerHTML = '';
  if (els.cardPhotoInput1) els.cardPhotoInput1.value = '';
    if (els.cardPhotoInput2) els.cardPhotoInput2.value = '';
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
