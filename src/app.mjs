import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const COUPON_WINDOW_MS = 15 * 60 * 1000;
const COUPON_MAX_ATTEMPTS = 10;

function parseCouponHashes(rawCodes) {
  return String(rawCodes || '')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter((c) => c.length > 0)
    .map((c) => crypto.createHash('sha256').update(c).digest());
}

function matchesAnyCouponHash(candidate, validHashes) {
  if (!candidate || validHashes.length === 0) return false;
  const candidateHash = crypto.createHash('sha256').update(candidate).digest();
  let matched = false;
  for (const validHash of validHashes) {
    if (
      validHash.length === candidateHash.length &&
      crypto.timingSafeEqual(candidateHash, validHash)
    ) {
      matched = true;
    }
  }
  return matched;
}

/**
 * Cria e configura a instância Express com os endpoints do checkout Pix, cupom e arquivos estáticos.
 */
export function createApp(pixService, { freeCoupons = process.env.FREE_COUPON_CODES || '' } = {}) {
  const app = express();
  const validCouponHashes = parseCouponHashes(freeCoupons);
  const couponAttempts = new Map();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));
  app.use(express.static(PUBLIC_DIR));

  app.get('/health', (_req, res) => {
    res.json({
      ok: true,
      mpConfigured: pixService.isConfigured(),
      pixAmount: pixService.amount,
    });
  });

  // Endpoint opcional: valida cupom 100% no servidor (códigos ficam em FREE_COUPON_CODES)
  app.post('/validar-cupom', (req, res) => {
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local')
      .split(',')[0]
      .trim();
    const now = Date.now();
    const entry = couponAttempts.get(ip);

    if (entry && now - entry.windowStart < COUPON_WINDOW_MS) {
      if (entry.count >= COUPON_MAX_ATTEMPTS) {
        res.status(429).json({
          valid: false,
          message: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
        });
        return;
      }
      entry.count += 1;
    } else {
      couponAttempts.set(ip, { windowStart: now, count: 1 });
    }

    const code = String(req.body?.code || '').trim().toUpperCase();
    if (!code || code.length > 64) {
      res.status(400).json({
        valid: false,
        message: 'Digite um código de cupom válido.',
      });
      return;
    }

    if (matchesAnyCouponHash(code, validCouponHashes)) {
      res.json({
        valid: true,
        free: true,
        discount: 100,
        message: 'Cupom aplicado! Acesso liberado.',
      });
      return;
    }

    res.status(400).json({
      valid: false,
      message: 'Cupom inválido ou expirado.',
    });
  });

  // Endpoint 1: Gera o Pix no Mercado Pago e retorna QR Code + Copia e Cola
  app.post('/gerar-pix', async (req, res) => {
    if (!pixService.isConfigured()) {
      res.status(503).json({
        error: 'MERCADOPAGO_NOT_CONFIGURED',
        message: 'Configure MP_ACCESS_TOKEN no arquivo .env para gerar cobranças Pix reais.',
      });
      return;
    }

    try {
      const { totalMessages, payerEmail } = req.body || {};
      const pixData = await pixService.createPixPayment({ totalMessages, payerEmail });
      res.status(201).json(pixData);
    } catch (err) {
      console.error('[POST /gerar-pix] Erro ao criar Pix no Mercado Pago:', err?.message || err);
      res.status(502).json({
        error: 'MERCADOPAGO_CREATE_ERROR',
        message: 'Não foi possível gerar o Pix agora. Tente novamente em instantes.',
      });
    }
  });

  // Endpoint 2: Recebe notificações de pagamento do Mercado Pago
  app.post('/webhook-mp', async (req, res) => {
    try {
      const result = await pixService.handleWebhook({
        headers: req.headers,
        query: req.query,
        body: req.body,
      });
      res.status(200).json({ received: true, ...result });
    } catch (err) {
      if (err?.name === 'InvalidWebhookSignatureError') {
        console.warn('[POST /webhook-mp] Assinatura inválida rejeitada:', err.reason);
        res.status(401).json({ error: 'INVALID_WEBHOOK_SIGNATURE' });
        return;
      }
      console.error('[POST /webhook-mp] Erro ao processar webhook:', err?.message || err);
      res.status(500).json({ error: 'WEBHOOK_ERROR' });
    }
  });

  // Endpoint 3: Polling do frontend a cada 3 segundos
  app.get('/status-pagamento/:id', async (req, res) => {
    try {
      const statusResult = await pixService.getPaymentStatus(req.params.id);
      res.json(statusResult);
    } catch (err) {
      if (err?.code === 'INVALID_PAYMENT_ID') {
        res.status(400).json({ error: 'INVALID_PAYMENT_ID', message: err.message });
        return;
      }
      if (err?.code === 'PAYMENT_NOT_FOUND' || err?.status === 404) {
        res.status(404).json({ error: 'PAYMENT_NOT_FOUND', message: 'Pagamento não encontrado.' });
        return;
      }
      console.error('[GET /status-pagamento/:id] Erro:', err?.message || err);
      res.status(502).json({ error: 'STATUS_CHECK_ERROR' });
    }
  });

  return app;
}
