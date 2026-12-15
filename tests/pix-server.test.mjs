import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';

import { createPixService } from '../src/pixService.mjs';
import { createApp } from '../src/app.mjs';

function startTestServer(pixService) {
  const app = createApp(pixService);
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
      });
    });
  });
}

test('returns 503 MERCADOPAGO_NOT_CONFIGURED when access token is missing', async () => {
  const pixService = createPixService({ accessToken: '' });
  const { server, baseUrl } = await startTestServer(pixService);

  try {
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const healthData = await healthRes.json();
    assert.equal(healthData.mpConfigured, false);

    const pixRes = await fetch(`${baseUrl}/gerar-pix`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ totalMessages: 120 }),
    });
    assert.equal(pixRes.status, 503);
    const pixData = await pixRes.json();
    assert.equal(pixData.error, 'MERCADOPAGO_NOT_CONFIGURED');
  } finally {
    server.close();
  }
});

test('POST /gerar-pix creates R$ 4.90 Pix, webhook approves with valid HMAC, and polling detects approved', async () => {
  const webhookSecret = 'super-secret-mp-key';
  let currentRemoteStatus = 'pending';
  let capturedCreatePayload = null;

  const mockPaymentClient = {
    async create(payload) {
      capturedCreatePayload = payload;
      return {
        id: 987654321,
        status: 'pending',
        point_of_interaction: {
          transaction_data: {
            qr_code: '00020126580014BR.GOV.BCB.PIX0136fake-pix-key',
            qr_code_base64: 'ZmFrZS1xcg==',
            ticket_url: 'https://www.mercadopago.com.br/payments/987654321/ticket',
          },
        },
      };
    },
    async get({ id }) {
      assert.equal(String(id), '987654321');
      return {
        id: 987654321,
        status: currentRemoteStatus,
        transaction_amount: 4.90,
        external_reference: capturedCreatePayload?.body?.external_reference,
      };
    },
  };

  const pixService = createPixService({
    webhookSecret,
    pixAmount: 4.90,
    publicBaseUrl: 'https://meuzapwrapped.com',
    paymentClient: mockPaymentClient,
  });
  const { server, baseUrl } = await startTestServer(pixService);

  try {
    // 1. Cria cobrança Pix
    const createRes = await fetch(`${baseUrl}/gerar-pix`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ totalMessages: 500 }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();

    assert.equal(created.id, '987654321');
    assert.equal(created.amount, 4.90);
    assert.equal(created.qr_code_base64, 'ZmFrZS1xcg==');
    assert.ok(created.qr_code.includes('BR.GOV.BCB.PIX'));
    assert.equal(capturedCreatePayload.body.transaction_amount, 4.90);
    assert.equal(capturedCreatePayload.body.payment_method_id, 'pix');
    assert.equal(capturedCreatePayload.body.notification_url, 'https://meuzapwrapped.com/webhook-mp');
    assert.ok(capturedCreatePayload.requestOptions.idempotencyKey);

    // 2. Polling antes do pagamento deve retornar pending
    const pendingRes = await fetch(`${baseUrl}/status-pagamento/987654321`);
    assert.equal(pendingRes.status, 200);
    const pendingData = await pendingRes.json();
    assert.equal(pendingData.status, 'pending');
    assert.equal(pendingData.paid, false);

    // 3. Webhook com assinatura inválida deve ser barrado (401)
    const badWebhookRes = await fetch(`${baseUrl}/webhook-mp?data.id=987654321`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-signature': 'ts=1700000000,v1=deadbeef',
        'x-request-id': 'req-123',
      },
      body: JSON.stringify({ type: 'payment', data: { id: '987654321' } }),
    });
    assert.equal(badWebhookRes.status, 401);

    // 4. Webhook assinado corretamente aprova e atualiza o status
    currentRemoteStatus = 'approved';
    const ts = String(Math.floor(Date.now() / 1000));
    const requestId = 'req-valid-999';
    const manifest = `id:987654321;request-id:${requestId};ts:${ts};`;
    const v1 = crypto.createHmac('sha256', webhookSecret).update(manifest).digest('hex');

    const okWebhookRes = await fetch(`${baseUrl}/webhook-mp?data.id=987654321`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-signature': `ts=${ts},v1=${v1}`,
        'x-request-id': requestId,
      },
      body: JSON.stringify({ type: 'payment', data: { id: '987654321' } }),
    });
    assert.equal(okWebhookRes.status, 200);
    const webhookJson = await okWebhookRes.json();
    assert.equal(webhookJson.status, 'approved');

    // 5. Polling agora retorna approved + paid: true
    const approvedRes = await fetch(`${baseUrl}/status-pagamento/987654321`);
    assert.equal(approvedRes.status, 200);
    const approvedData = await approvedRes.json();
    assert.equal(approvedData.status, 'approved');
    assert.equal(approvedData.paid, true);
  } finally {
    server.close();
  }
});

test('POST /validar-cupom accepts configured FREE_COUPON_CODES case-insensitively and rejects invalid codes', async () => {
  const pixService = createPixService({ accessToken: '' });
  const app = createApp(pixService, { freeCoupons: 'TESTEVIP2026, AMIGOZAP' });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const okRes = await fetch(`${baseUrl}/validar-cupom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: '  testevip2026 ' }),
    });
    assert.equal(okRes.status, 200);
    const okJson = await okRes.json();
    assert.equal(okJson.valid, true);
    assert.equal(okJson.free, true);
    assert.equal(okJson.discount, 100);

    const badRes = await fetch(`${baseUrl}/validar-cupom`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'ERRADO123' }),
    });
    assert.equal(badRes.status, 400);
    const badJson = await badRes.json();
    assert.equal(badJson.valid, false);
  } finally {
    server.close();
  }
});
