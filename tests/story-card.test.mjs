import test from 'node:test';
import assert from 'node:assert/strict';

import { parseWhatsAppChat } from '../public/js/parser.js';
import { SAMPLE_CHAT_TEXT } from '../public/js/sample-chat.js';
import { renderUnlockedWrapped, renderTwemojiHtml } from '../public/js/story-card.js';

test('renderTwemojiHtml converts emojis via twemoji with crossorigin anonymous when available', () => {
  const originalWindow = globalThis.window;
  globalThis.window = {
    twemoji: {
      parse(str, opts) {
        const attrs = opts.attributes();
        assert.equal(attrs.crossorigin, 'anonymous');
        return str.replace(
          '❤️',
          `<img class="${opts.className}" src="${opts.base}${opts.folder}/2764${opts.ext}" crossorigin="${attrs.crossorigin}">`
        );
      },
    },
  };

  try {
    const html = renderTwemojiHtml('❤️');
    assert.match(html, /class="emoji"/);
    assert.match(html, /crossorigin="anonymous"/);
    assert.match(html, /cdn\.jsdelivr\.net\/gh\/jdecked\/twemoji@15\.1\.0\/assets\/72x72\/2764\.png/);
  } finally {
    globalThis.window = originalWindow;
  }
});

test('renderUnlockedWrapped builds 9:16 card with themes, rotated ribbons, and MEUZAPWRAPPED.COM footer', () => {
  const stats = parseWhatsAppChat(SAMPLE_CHAT_TEXT);
  const webContainer = { innerHTML: '' };
  const storyCardContainer = { innerHTML: '' };

  for (const theme of ['noite', 'menta', 'coral', 'roxo']) {
    renderUnlockedWrapped(stats, {
      webContainer,
      storyCardContainer,
      theme,
      photoDataUrl: 'data:image/jpeg;base64,abc123',
      showWatermark: true,
    });

    assert.match(storyCardContainer.innerHTML, /id="story-export-card"/);
    assert.match(storyCardContainer.innerHTML, /RETRO 2026/);
    assert.match(storyCardContainer.innerHTML, /TOP PALAVRAS/);
    assert.match(storyCardContainer.innerHTML, /FIGURINHAS/);
    assert.match(storyCardContainer.innerHTML, /PODCASTER/);
    assert.match(storyCardContainer.innerHTML, /MEUZAPWRAPPED\.COM/);
    assert.match(storyCardContainer.innerHTML, /data:image\/jpeg;base64,abc123/);
  }

  // Versão paga: sem marca / sem domínio no card
  renderUnlockedWrapped(stats, {
    webContainer,
    storyCardContainer,
    theme: 'coral',
    showWatermark: false,
  });
  assert.doesNotMatch(storyCardContainer.innerHTML, /MEUZAPWRAPPED\.COM/);
  assert.match(storyCardContainer.innerHTML, /EDIÇÃO ESPECIAL 2026/);

  // Modo Presente de Casal com dedicatória e sem marca
  renderUnlockedWrapped(stats, {
    webContainer,
    storyCardContainer,
    theme: 'presente',
    showWatermark: false,
    dedication: 'Feliz 2026, meu amor!',
  });
  assert.match(storyCardContainer.innerHTML, /NOSSA HISTÓRIA EM NÚMEROS/);
  assert.match(storyCardContainer.innerHTML, /TUDO COMEÇOU EM/);
  assert.match(storyCardContainer.innerHTML, /Feliz 2026, meu amor!/);
  assert.doesNotMatch(storyCardContainer.innerHTML, /MEUZAPWRAPPED\.COM/);
  assert.match(webContainer.innerHTML, /Detector de Vácuo/);
  assert.match(webContainer.innerHTML, /Red Flags/);
  assert.match(webContainer.innerHTML, /Green Flags/);
  assert.match(webContainer.innerHTML, /Modo Presente de Casal/);

  // Avatares duplos com iniciais automáticas quando não há fotos enviadas
  renderUnlockedWrapped(stats, { webContainer, storyCardContainer, theme: 'coral' });
  assert.match(storyCardContainer.innerHTML, /<svg/);

  // Fallback Android (<Mídia omitida> sem diferenciação de figurinha/áudio)
  const androidOnlyStats = parseWhatsAppChat(
    [
      '14/05/2026 21:02 - João: Partiu praia? 😂',
      '14/05/2026 21:03 - Carla: <Mídia omitida>',
      '14/05/2026 21:04 - Carla: Boraaa!',
    ].join('\n')
  );
  renderUnlockedWrapped(androidOnlyStats, { webContainer, storyCardContainer, theme: 'noite' });
  assert.match(storyCardContainer.innerHTML, /REI DAS MÍDIAS/);
});
