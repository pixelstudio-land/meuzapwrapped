import test from 'node:test';
import assert from 'node:assert/strict';

import {
  parseWhatsAppChat,
  extractEmojis,
  extractRelevantWords,
  cleanInvisibleChars,
} from '../public/js/parser.js';
import { SAMPLE_CHAT_TEXT } from '../public/js/sample-chat.js';
import { detectDeviceEnvironment } from '../public/js/device.js';

test('parses iOS export with LRM chars, system messages, media omitted, and multiline messages', () => {
  const iosChat = [
    '\u200E[02/12/2026, 09:00:01] Ana ❤️: \u200EAs mensagens e chamadas são protegidas com a criptografia de ponta a ponta.',
    '\u200E[02/12/2026, 09:05:10] Ana ❤️: Bom dia amor! ❤️',
    'Dormiu bem? https://exemplo.com/cafe',
    '\u200E[02/12/2026, 09:07:22] Bruno: \u200Eimagem ocultada',
    '\u200E[02/12/2026, 09:08:00] Bruno: \u200Eáudio ocultado',
    '\u200E[02/12/2026, 09:09:40] Bruno: Bom dia minha vida ❤️🔥',
    '\u200E[02/12/2026, 09:10:05] Ana ❤️: Saudade café ❤️',
    '\u200E[15/11/2026, 20:15:00] Ana ❤️: Lembra do café da viagem? 😍',
    '\u200E[02/12/2026, 09:11:00] Bruno: \u200Efigurinha omitida',
  ].join('\n');

  const result = parseWhatsAppChat(iosChat);

  assert.equal(result.detectedFormat, 'ios');
  assert.equal(result.totalMessages, 4);
  assert.equal(result.ignoredSystemCount, 1);
  assert.equal(result.ignoredMediaCount, 3);
  assert.equal(result.mediaStats.totalStickers, 1);
  assert.equal(result.mediaStats.totalAudios, 1);
  assert.equal(result.mediaStats.stickerChampion.name, 'Bruno');
  assert.equal(result.mediaStats.stickerChampion.count, 1);
  assert.equal(result.mediaStats.audioChampion.name, 'Bruno');
  assert.equal(result.mediaStats.audioChampion.count, 1);

  assert.equal(result.topSender.name, 'Ana ❤️');
  assert.equal(result.topSender.count, 3);
  assert.equal(result.topSender.percentage, 75);

  assert.equal(result.mostActiveMonth.key, '2026-12');
  assert.equal(result.mostActiveMonth.label, 'Dezembro/2026');
  assert.equal(result.mostActiveMonth.count, 3);

  assert.equal(result.topEmojis[0].emoji, '❤️');
  assert.equal(result.topEmojis[0].count, 3);

  const words = result.topWords.map((w) => w.word);
  assert.ok(!words.includes('https'));
  assert.ok(!words.includes('exemplo'));
  assert.ok(!words.includes('ocultada'));
  assert.ok(words.includes('café'));
});

test('parses Android export with media, colon in group subject, and 12h AM/PM format', () => {
  const androidChat = [
    '14/05/2026 21:00 - As mensagens e as ligações são protegidas com a criptografia de ponta a ponta.',
    '14/05/2026 21:01 - João alterou o assunto de "Viagem" para "Viagem: Praia 2026"',
    '14/05/2026 21:02 - João: Partiu praia amanhã? 😂😂',
    '14/05/2026 21:03 - Carla: <Mídia omitida>',
    '14/05/2026 21:04 - Carla: IMG-20260514-WA001.jpg (arquivo anexado)',
    '14/05/2026, 9:05\u202FPM - Carla: Boraaa praia kkkkk 😂',
    '14/05/26, 21:10 - João: Leva protetor e café 👍🏽',
  ].join('\n');

  const result = parseWhatsAppChat(androidChat);

  assert.equal(result.detectedFormat, 'android');
  assert.equal(result.totalMessages, 3);
  assert.equal(result.ignoredSystemCount, 2);
  assert.equal(result.ignoredMediaCount, 2);

  assert.equal(result.topSender.name, 'João');
  assert.equal(result.topSender.count, 2);

  assert.equal(result.mostActiveMonth.label, 'Maio/2026');
  assert.equal(result.peakDayAndHour.hour.hour, 21);
  assert.equal(result.peakDayAndHour.dayOfWeek.label, 'Quinta-feira');
  assert.equal(result.topEmojis[0].emoji, '😂');
  assert.equal(result.topEmojis[0].count, 3);
  assert.ok(result.topEmojis.some((e) => e.emoji === '👍🏽'));
});

test('extractEmojis preserves ZWJ and skin-tone modifiers without splitting', () => {
  const emojis = extractEmojis('Oi ❤️ 👍🏽 👩‍❤️‍👨 123 # *');
  assert.deepEqual(emojis, ['❤️', '👍🏽', '👩‍❤️‍👨']);
});

test('extractRelevantWords filters Portuguese stopwords and laughs while keeping accents', () => {
  const words = extractRelevantWords('Ele e ela falaram bom dia e boa noite, amor, você não vai acreditar kkkkk! Café e saudade.');
  assert.deepEqual(words, ['falaram', 'dia', 'noite', 'amor', 'acreditar', 'café', 'saudade']);
});

test('cleanInvisibleChars strips LRM, BOM and normalizes NBSP', () => {
  const cleaned = cleanInvisibleChars('\uFEFF\u200EOi\u00A0mundo\u202F!');
  assert.equal(cleaned, 'Oi mundo !');
});

test('parses built-in SAMPLE_CHAT_TEXT cleanly', () => {
  const result = parseWhatsAppChat(SAMPLE_CHAT_TEXT);
  assert.ok(result.totalMessages > 20);
  assert.equal(result.participantsCount, 2);
  assert.equal(result.mostActiveMonth.label, 'Outubro/2026');
  assert.equal(result.topEmojis.length, 3);
  assert.equal(result.topWords.length, 5);
  assert.equal(result.mediaStats.stickerChampion.name, 'Mari');
  assert.equal(result.mediaStats.stickerChampion.count, 4);
  assert.equal(result.mediaStats.audioChampion.name, 'Lucas');
  assert.equal(result.mediaStats.audioChampion.count, 4);
});

test('throws helpful Portuguese error on invalid or empty input', () => {
  assert.throws(() => parseWhatsAppChat(''), /vazio/i);
  assert.throws(() => parseWhatsAppChat('texto aleatorio qualquer'), /Nenhuma mensagem/i);
});

test('detectDeviceEnvironment identifies iOS, Android, and Instagram/TikTok WebViews', () => {
  const igIos = detectDeviceEnvironment(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22A3354 Instagram 350.0.0'
  );
  assert.equal(igIos.isIOS, true);
  assert.equal(igIos.isInAppWebView, true);
  assert.equal(igIos.preferredBrowser, 'Safari');

  const tiktokAndroid = detectDeviceEnvironment(
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 BytedanceWebview/d8a21c6'
  );
  assert.equal(tiktokAndroid.isAndroid, true);
  assert.equal(tiktokAndroid.isInAppWebView, true);
  assert.equal(tiktokAndroid.preferredBrowser, 'Chrome');

  const chromeAndroid = detectDeviceEnvironment(
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
  );
  assert.equal(chromeAndroid.isAndroid, true);
  assert.equal(chromeAndroid.isInAppWebView, false);
});

test('computes vacuoStats, flagsStats, and coupleStats accurately', () => {
  const sample = [
    '10/01/2026 08:00 - Bia: Bom dia amor, eu te amo ❤️',
    '10/01/2026 08:01 - Lucas: Bom dia! Saudade demais 💕',
    '10/01/2026 09:00 - Bia: Boa noite adiantado kkk',
    '12/01/2026 11:00 - Lucas: ok',
    '12/01/2026 11:01 - Bia: Que saudade de você!',
  ].join('\n');

  const result = parseWhatsAppChat(sample);
  assert.equal(result.coupleStats.firstMessageDate, '10/01/2026');
  assert.equal(result.coupleStats.daysSinceStart, 3);
  assert.equal(result.coupleStats.affectionCounts.euTeAmo, 1);
  assert.equal(result.coupleStats.affectionCounts.saudade, 2);
  assert.equal(result.coupleStats.affectionCounts.bomDia, 2);
  assert.equal(result.coupleStats.affectionCounts.boaNoite, 1);
  assert.equal(result.coupleStats.affectionCounts.heartEmojis, 2);
  assert.equal(result.vacuoStats.totalVacuums6h, 1);
  assert.equal(result.vacuoStats.ghostChampion.name, 'Lucas');
  assert.equal(result.vacuoStats.biggestVacuum.fromSender, 'Bia');
  assert.equal(result.vacuoStats.biggestVacuum.ignoredBy, 'Lucas');
  assert.ok(result.flagsStats.redFlags.length >= 1);
  assert.ok(result.flagsStats.greenFlags.length >= 1);
});
