import 'dotenv/config';
import { createPixService } from './src/pixService.mjs';
import { createApp } from './src/app.mjs';

const PORT = Number(process.env.PORT || 3000);

const pixService = createPixService({
  accessToken: process.env.MP_ACCESS_TOKEN,
  webhookSecret: process.env.MP_WEBHOOK_SECRET,
  pixAmount: process.env.PIX_AMOUNT || 4.90,
  publicBaseUrl: process.env.PUBLIC_BASE_URL,
  defaultPayerEmail: process.env.MP_DEFAULT_PAYER_EMAIL || 'pagador@meuzapwrapped.com',
});

const app = createApp(pixService);

app.listen(PORT, () => {
  console.log(`WhatsApp Wrapped rodando em http://localhost:${PORT}`);
  if (pixService.isConfigured()) {
    console.log(`Mercado Pago Pix ATIVO (valor: R$ ${pixService.amount.toFixed(2)})`);
  } else {
    console.log('Mercado Pago aguarda MP_ACCESS_TOKEN no arquivo .env.');
  }
});
