import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

/**
 * Cria e configura a instância Express com os endpoints do checkout Pix e arquivos estáticos.
 */
export function createApp(pixService) {
  const app = express();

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
