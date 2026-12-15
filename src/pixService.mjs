import { MercadoPagoConfig, Payment, WebhookSignatureValidator } from 'mercadopago';
import { v4 as uuidv4 } from 'uuid';

const PAYMENT_TTL_MS = 3 * 60 * 60 * 1000; // 3 horas

function isHttpsPublicUrl(url) {
  if (!url || typeof url !== 'string') return false;
  return /^https:\/\/.+/i.test(url.trim());
}

/**
 * Serviço responsável por gerar cobranças Pix, validar Webhooks e consultar status no Mercado Pago.
 */
export function createPixService({
  accessToken = '',
  webhookSecret = '',
  pixAmount = 4.90,
  publicBaseUrl = '',
  defaultPayerEmail = 'pagador@meuzapwrapped.com',
  paymentClient = null,
} = {}) {
  const cleanToken = String(accessToken || '').trim();
  const cleanWebhookSecret = String(webhookSecret || '').trim();
  const parsedAmount = Number(pixAmount);
  const amount = Number.isFinite(parsedAmount) && parsedAmount > 0 ? Number(parsedAmount.toFixed(2)) : 4.90;

  const mpClient = paymentClient
    ? paymentClient
    : cleanToken
    ? new Payment(new MercadoPagoConfig({ accessToken: cleanToken, options: { timeout: 10000 } }))
    : null;

  // Armazenamento em memória dos pagamentos recentes (sessionId + status)
  const paymentsStore = new Map();

  function cleanupExpired() {
    const now = Date.now();
    for (const [id, entry] of paymentsStore.entries()) {
      if (now - entry.createdAt > PAYMENT_TTL_MS) {
        paymentsStore.delete(id);
      }
    }
  }

  function isConfigured() {
    return Boolean(mpClient);
  }

  async function createPixPayment({ totalMessages = 0, payerEmail } = {}) {
    if (!mpClient) {
      const err = new Error('Mercado Pago não configurado. Defina MP_ACCESS_TOKEN no arquivo .env.');
      err.code = 'MERCADOPAGO_NOT_CONFIGURED';
      throw err;
    }

    cleanupExpired();

    const sessionId = uuidv4();
    const safeEmail =
      typeof payerEmail === 'string' && payerEmail.includes('@')
        ? payerEmail.trim()
        : defaultPayerEmail;

    const cleanBaseUrl = String(publicBaseUrl || '').trim().replace(/\/+$/, '');

    const body = {
      transaction_amount: amount,
      description: 'Retrospectiva WhatsApp Wrapped 2026',
      payment_method_id: 'pix',
      external_reference: sessionId,
      payer: {
        email: safeEmail,
      },
      metadata: {
        session_id: sessionId,
        total_messages: Number(totalMessages) || 0,
      },
    };

    // Mercado Pago rejeita notification_url com localhost/http
    if (isHttpsPublicUrl(cleanBaseUrl)) {
      body.notification_url = `${cleanBaseUrl}/webhook-mp`;
    }

    const mpResponse = await mpClient.create({
      body,
      requestOptions: {
        idempotencyKey: uuidv4(),
      },
    });

    const paymentId = String(mpResponse.id);
    const txData = mpResponse.point_of_interaction?.transaction_data || {};
    const status = mpResponse.status || 'pending';

    paymentsStore.set(paymentId, {
      id: paymentId,
      sessionId,
      status,
      amount,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    return {
      id: paymentId,
      sessionId,
      status,
      amount,
      qr_code: txData.qr_code || '',
      qr_code_base64: txData.qr_code_base64 || '',
      ticket_url: txData.ticket_url || '',
    };
  }

  async function syncPaymentFromMercadoPago(paymentId) {
    if (!mpClient) return null;
    const idStr = String(paymentId);
    const mpPayment = await mpClient.get({ id: idStr });
    const status = mpPayment.status || 'pending';
    const existing = paymentsStore.get(idStr);

    paymentsStore.set(idStr, {
      id: idStr,
      sessionId: existing?.sessionId || mpPayment.external_reference || null,
      status,
      amount: mpPayment.transaction_amount ?? existing?.amount ?? amount,
      createdAt: existing?.createdAt || Date.now(),
      updatedAt: Date.now(),
    });

    return paymentsStore.get(idStr);
  }

  async function handleWebhook({ headers = {}, query = {}, body = {} } = {}) {
    const topic = body?.type || body?.topic || query?.type || query?.topic || '';
    const action = body?.action || '';
    const dataId = body?.data?.id || query?.['data.id'] || query?.id || null;

    if (cleanWebhookSecret && dataId) {
      WebhookSignatureValidator.validate({
        xSignature: headers['x-signature'],
        xRequestId: headers['x-request-id'],
        dataId: String(dataId),
        secret: cleanWebhookSecret,
      });
    }

    const isPaymentEvent =
      topic === 'payment' || (typeof action === 'string' && action.startsWith('payment.'));

    if (!isPaymentEvent || !dataId) {
      return { ignored: true };
    }

    if (!mpClient) {
      return { ignored: false, paymentId: String(dataId), status: 'unconfigured' };
    }

    const updated = await syncPaymentFromMercadoPago(String(dataId));
    return {
      ignored: false,
      paymentId: updated.id,
      status: updated.status,
    };
  }

  async function getPaymentStatus(paymentId) {
    const idStr = String(paymentId || '').trim();
    if (!idStr || !/^[a-zA-Z0-9_-]{1,64}$/.test(idStr)) {
      const err = new Error('ID de pagamento inválido.');
      err.code = 'INVALID_PAYMENT_ID';
      throw err;
    }

    const cached = paymentsStore.get(idStr);
    if (cached && cached.status === 'approved') {
      return {
        id: cached.id,
        status: 'approved',
        paid: true,
      };
    }

    if (!mpClient) {
      if (!cached) {
        const err = new Error('Pagamento não encontrado.');
        err.code = 'PAYMENT_NOT_FOUND';
        throw err;
      }
      return {
        id: cached.id,
        status: cached.status,
        paid: cached.status === 'approved',
      };
    }

    const synced = await syncPaymentFromMercadoPago(idStr);
    return {
      id: synced.id,
      status: synced.status,
      paid: synced.status === 'approved',
    };
  }

  return {
    amount,
    isConfigured,
    createPixPayment,
    handleWebhook,
    getPaymentStatus,
    _paymentsStore: paymentsStore,
  };
}
