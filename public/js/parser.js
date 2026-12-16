/**
 * Motor de extração 100% Client-Side para conversas exportadas do WhatsApp (.txt).
 * Compatível com exports do iOS e Android (PT-BR e EN), sem dependências externas.
 */

const INVISIBLE_CHARS_RE = /[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const NBSP_RE = /[\u00A0\u202F]/g;

// Formato iOS: [DD/MM/AAAA, HH:MM:SS] Nome: Mensagem (ou sem segundos / com AM-PM)
const IOS_LINE_RE =
  /^\[(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AaPp]\.?[Mm]\.?)?)\]\s+(.+)$/;

// Formato Android: DD/MM/AAAA HH:MM - Nome: Mensagem (ou com vírgula / segundos / AM-PM)
const ANDROID_LINE_RE =
  /^(\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AaPp]\.?[Mm]\.?)?)\s*[-–]\s*(.+)$/;

const AUTHOR_MESSAGE_RE = /^(.+?):\s([\s\S]*)$/;
const AUTHOR_EMPTY_RE = /^(.+?):$/;

const SYSTEM_EXACT_OR_PREFIX_PATTERNS = [
  /^as mensagens e (?:as )?(?:ligações|chamadas) são protegidas/i,
  /^messages and calls are end-to-end encrypted/i,
  /^seu código de segurança com /i,
  /^your security code with /i,
  /^o código de segurança com /i,
  /^você criou (?:o|este) grupo/i,
  /^you created group/i,
  /^você (?:bloqueou|desbloqueou) este contato/i,
  /^you (?:blocked|unblocked) this contact/i,
  /^(?:ligação|chamada) de (?:voz|vídeo) (?:perdida|não atendida)/i,
  /^missed (?:voice|video) call/i,
  /^mensagem apagada$/i,
  /^você apagou esta mensagem$/i,
  /^apagou esta mensagem$/i,
  /^this message was deleted$/i,
  /^you deleted this message$/i,
  /^aguardando esta mensagem/i,
  /^waiting for this message/i,
  /^(?:você )?ativou as mensagens temporárias/i,
  /^(?:você )?desativou as mensagens temporárias/i,
  /^as mensagens temporárias estão/i,
  /^fixou uma mensagem$/i,
  /^pinned a message$/i,
];

const SYSTEM_GROUP_CONTAINS_PATTERNS = [
  /\bentrou usando (?:o|um) link\b/i,
  /\bjoined using this group's invite link\b/i,
  /\bmudou (?:a imagem|o ícone|o nome|a descrição|as configurações) d[oe] grupo\b/i,
  /\balterou (?:o assunto|a imagem|o nome|a descrição) d[oe] grupo\b/i,
  /\bchanged the (?:subject|group description|group icon)\b/i,
  /\badicionou\b/i,
  /\bremoveu\b/i,
  /\bsaiu$/i,
  /\bleft$/i,
];

const STICKER_MEDIA_PATTERNS = [
  /^figurinha omitida$/i,
  /^figurinha ocultada$/i,
  /^sticker omitted$/i,
  /^.*?(?:stk[-_][^\s]+|\.webp)\s*\((?:arquivo anexado|file attached)\)$/i,
];

const AUDIO_MEDIA_PATTERNS = [
  /^[áa]udio ocultado$/i,
  /^[áa]udio omitido$/i,
  /^audio omitted$/i,
  /^.*?(?:ptt[-_][^\s]+|aud[-_][^\s]+|\.(?:opus|ogg|m4a|mp3|aac|wav))\s*\((?:arquivo anexado|file attached)\)$/i,
];

const MEDIA_EXACT_PATTERNS = [
  /^<m[ií]dia oculta>$/i,
  /^<m[ií]dia omitida>$/i,
  /^<arquivo de m[ií]dia oculto>$/i,
  /^<media omitted>$/i,
  /^imagem ocultada$/i,
  /^imagem omitida$/i,
  /^image omitted$/i,
  /^v[ií]deo ocultado$/i,
  /^v[ií]deo omitido$/i,
  /^video omitted$/i,
  /^[áa]udio ocultado$/i,
  /^[áa]udio omitido$/i,
  /^audio omitted$/i,
  /^figurinha omitida$/i,
  /^figurinha ocultada$/i,
  /^sticker omitted$/i,
  /^gif omitido$/i,
  /^gif ocultado$/i,
  /^gif omitted$/i,
  /^documento omitido$/i,
  /^documento ocultado$/i,
  /^document omitted$/i,
  /^cart[ãa]o de contato omitido$/i,
  /^contact card omitted$/i,
  /^localiza[çc][ãa]o omitida$/i,
  /^location omitted$/i,
  /^enquete omitida$/i,
  /^poll omitted$/i,
  /^.*?\(arquivo anexado\)$/i,
  /^.*?\(file attached\)$/i,
];

const INLINE_ATTACHMENT_SUFFIX_RE = /\s*[^\s]+\s*\((?:arquivo anexado|file attached)\)\s*$/i;
const URL_RE = /https?:\/\/\S+|www\.\S+/gi;
const WORD_RE = /[\p{L}]+(?:[-'][\p{L}]+)*/gu;
const LAUGH_RE = /^(?:k{2,}|h(?:a|e|i|o)+h(?:a|e|i|o)*|rs(?:rs)+|a+h+a+)$/i;

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const WEEKDAY_NAMES_PT = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

const WEEKDAY_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

// Lista calibrada de stopwords PT-BR + conectivos de chat (preserva palavras afetivas/curiosas)
const STOPWORDS = new Set([
  'que', 'para', 'pra', 'pro', 'pros', 'pras', 'com', 'sem', 'por', 'uma', 'uns', 'umas',
  'dos', 'das', 'nos', 'nas', 'num', 'numa', 'pelos', 'pelas', 'pelo', 'pela', 'entre',
  'sobre', 'após', 'apos', 'até', 'ate', 'desde', 'contra', 'como', 'quando', 'onde',
  'quem', 'qual', 'quais', 'quanto', 'quanta', 'quantos', 'quantas', 'porque', 'porquê',
  'então', 'entao', 'pois', 'mas', 'porém', 'porem', 'contudo', 'todavia', 'ainda',
  'também', 'tambem', 'tbm', 'muito', 'muita', 'muitos', 'muitas', 'pouco', 'pouca',
  'mais', 'menos', 'nem', 'não', 'nao', 'sim', 'isso', 'isto', 'aquilo', 'esse', 'essa',
  'esses', 'essas', 'este', 'esta', 'estes', 'estas', 'aquele', 'aquela', 'aqueles',
  'aquelas', 'aqui', 'ali', 'lá', 'aí', 'meu', 'minha', 'meus', 'minhas', 'teu', 'tua',
  'teus', 'tuas', 'seu', 'sua', 'seus', 'suas', 'nosso', 'nossa', 'nossos', 'nossas',
  'dele', 'dela', 'deles', 'delas', 'ele', 'ela', 'eles', 'elas', 'você', 'voce', 'vocês', 'voces',
  'vcs', 'nós', 'mim', 'comigo', 'contigo', 'ser', 'estar', 'ter', 'haver', 'fazer',
  'bom', 'boa', 'bons', 'boas', 'mto', 'mt', 'tb', 'pq', 'oq', 'tô', 'tá', 'né', 'uhum', 'okay',
  'era', 'foi', 'for', 'são', 'sao', 'seja', 'sejam', 'será', 'sera', 'seria',
  'estou', 'está', 'esta', 'estão', 'estao', 'estava', 'estavam', 'tava', 'tavam',
  'estamos', 'estive', 'tenho', 'tem', 'têm', 'tinha', 'tinham', 'teve', 'tive',
  'vou', 'vai', 'vão', 'vao', 'vamos', 'fui', 'indo', 'ia', 'iam', 'pode', 'posso',
  'podem', 'podia', 'quer', 'quero', 'querem', 'queria', 'sabe', 'sei', 'sabia',
  'acho', 'acha', 'acham', 'achava', 'disse', 'fala', 'falei', 'falou', 'faz',
  'fez', 'fiz', 'fizeram', 'fica', 'ficou', 'fiquei', 'fica', 'dar', 'deu', 'dei',
  'ver', 'viu', 'vi', 'vem', 'veio', 'vim', 'todo', 'toda', 'todos', 'todas',
  'tudo', 'nada', 'algo', 'alguém', 'alguem', 'ninguém', 'ninguem', 'cada',
  'outro', 'outra', 'outros', 'outras', 'mesmo', 'mesma', 'mesmos', 'mesmas',
  'próprio', 'proprio', 'tal', 'tais', 'tão', 'tao', 'bem', 'mal', 'só', 'já',
  'agora', 'depois', 'antes', 'sempre', 'nunca', 'jamais', 'talvez', 'quase',
  'tipo', 'assim', 'coisa', 'coisas', 'jeito', 'lado', 'vez', 'vezes', 'cara',
  'mano', 'gente', 'olá', 'ola', 'oii', 'oiii', 'oie', 'blz', 'beleza', 'tabom',
  'tudo', 'nada', 'the', 'and', 'you', 'for', 'that', 'this', 'with', 'are',
  'was', 'not', 'have', 'from', 'but', 'what', 'just', 'like', 'can', 'will',
  'omitida', 'ocultada', 'omitido', 'ocultado', 'mídia', 'midia', 'imagem', 'áudio', 'audio',
]);

const graphemeSegmenter =
  typeof Intl !== 'undefined' && Intl.Segmenter
    ? new Intl.Segmenter('pt-BR', { granularity: 'grapheme' })
    : null;

const EMOJI_PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;
const ASCII_KEYCAP_EXCLUDE_RE = /^[0-9#*]+$/;

/**
 * Remove caracteres invisíveis do WhatsApp (LRM, RLM, BOM) e normaliza espaços especiais.
 * @param {string} str
 * @returns {string}
 */
export function cleanInvisibleChars(str) {
  return str.replace(INVISIBLE_CHARS_RE, '').replace(NBSP_RE, ' ');
}

/**
 * Detecta se um arquivo é majoritariamente DD/MM ou MM/DD.
 * Padrão brasileiro: 'DMY'.
 * @param {string[]} rawDates
 * @returns {'DMY' | 'MDY'}
 */
function detectDateOrder(rawDates) {
  let dmyEvidence = 0;
  let mdyEvidence = 0;

  for (const raw of rawDates) {
    const parts = raw.split(/[\/.\-]/);
    if (parts.length < 3) continue;
    const p1 = Number(parts[0]);
    const p2 = Number(parts[1]);
    if (p1 > 12 && p2 <= 12) dmyEvidence++;
    else if (p2 > 12 && p1 <= 12) mdyEvidence++;
  }

  return mdyEvidence > dmyEvidence ? 'MDY' : 'DMY';
}

/**
 * Converte data e hora em objeto Date local.
 * @param {string} dateStr
 * @param {string} timeStr
 * @param {'DMY' | 'MDY'} order
 * @returns {Date | null}
 */
function parseDateTime(dateStr, timeStr, order) {
  const dateParts = dateStr.split(/[\/.\-]/).map((n) => Number(n));
  if (dateParts.length !== 3 || dateParts.some(Number.isNaN)) return null;

  let day = order === 'MDY' ? dateParts[1] : dateParts[0];
  let month = order === 'MDY' ? dateParts[0] : dateParts[1];
  let year = dateParts[2];

  if (year < 100) {
    year += year <= 60 ? 2000 : 1900;
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const amPmMatch = timeStr.match(/\s*([AaPp])\.?[Mm]\.?$/);
  const cleanTime = timeStr.replace(/\s*[AaPp]\.?[Mm]\.?$/, '').trim();
  const timeParts = cleanTime.split(':').map((n) => Number(n));
  if (timeParts.length < 2 || timeParts.some(Number.isNaN)) return null;

  let hours = timeParts[0];
  const minutes = timeParts[1];
  const seconds = timeParts[2] || 0;

  if (amPmMatch) {
    const meridian = amPmMatch[1].toUpperCase();
    if (meridian === 'P' && hours < 12) hours += 12;
    if (meridian === 'A' && hours === 12) hours = 0;
  }

  const dt = new Date(year, month - 1, day, hours, minutes, seconds, 0);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

const SYSTEM_ANDROID_EVENT_NO_AUTHOR_RE =
  /^(?:[^:\n]+?\s+(?:adicionou|removeu|criou (?:o|este) grupo|entrou usando|saiu$|mudou (?:o nome|a imagem|o ícone|a descrição|as configurações)|alterou (?:o assunto|a imagem|o nome|a descrição)|added|removed|created group|joined using|left$|changed (?:the subject|this group's icon|the group description)))(?:\s|$|:)/i;

/**
 * Verifica se o texto limpo representa uma mensagem de sistema do WhatsApp.
 * @param {string} cleanPayload
 * @param {string} text
 * @param {boolean} hasAuthor
 * @param {boolean} hadLeadingInvisible
 * @param {'ios' | 'android' | null} format
 * @returns {boolean}
 */
function isSystemMessage(cleanPayload, text, hasAuthor, hadLeadingInvisible, format) {
  if (!hasAuthor) return true;

  if (
    format === 'android' &&
    (SYSTEM_EXACT_OR_PREFIX_PATTERNS.some((re) => re.test(cleanPayload.trim())) ||
      SYSTEM_ANDROID_EVENT_NO_AUTHOR_RE.test(cleanPayload.trim()))
  ) {
    return true;
  }

  const trimmed = text.trim();
  if (!trimmed) return false;

  if (SYSTEM_EXACT_OR_PREFIX_PATTERNS.some((re) => re.test(trimmed))) {
    return true;
  }

  if (hadLeadingInvisible && SYSTEM_GROUP_CONTAINS_PATTERNS.some((re) => re.test(trimmed))) {
    return true;
  }

  return false;
}

/**
 * Verifica se o conteúdo é apenas mídia omitida/oculta ou arquivo anexado e classifica figurinha/áudio.
 * @param {string} text
 * @returns {{ isMediaOnly: boolean, mediaType: 'sticker' | 'audio' | 'other' | null, cleanedText: string }}
 */
function checkMediaMessage(text) {
  const trimmed = text.trim();
  if (!trimmed) return { isMediaOnly: false, mediaType: null, cleanedText: '' };

  if (STICKER_MEDIA_PATTERNS.some((re) => re.test(trimmed))) {
    return { isMediaOnly: true, mediaType: 'sticker', cleanedText: '' };
  }

  if (AUDIO_MEDIA_PATTERNS.some((re) => re.test(trimmed))) {
    return { isMediaOnly: true, mediaType: 'audio', cleanedText: '' };
  }

  if (MEDIA_EXACT_PATTERNS.some((re) => re.test(trimmed))) {
    return { isMediaOnly: true, mediaType: 'other', cleanedText: '' };
  }

  const withoutInlineAttachment = trimmed.replace(INLINE_ATTACHMENT_SUFFIX_RE, '').trim();
  if (!withoutInlineAttachment) {
    return { isMediaOnly: true, mediaType: 'other', cleanedText: '' };
  }

  return { isMediaOnly: false, mediaType: null, cleanedText: withoutInlineAttachment };
}

/**
 * Extrai emojis completos (respeitando ZWJ e modificadores) de um texto.
 * @param {string} text
 * @returns {string[]}
 */
export function extractEmojis(text) {
  const result = [];
  const segments = graphemeSegmenter
    ? Array.from(graphemeSegmenter.segment(text), (s) => s.segment)
    : Array.from(text);

  for (const seg of segments) {
    if (ASCII_KEYCAP_EXCLUDE_RE.test(seg)) continue;
    if (EMOJI_PICTOGRAPHIC_RE.test(seg) || /\u20E3/.test(seg)) {
      result.push(seg);
    }
  }
  return result;
}

/**
 * Extrai palavras normalizadas relevantes (ignorando stopwords, URLs e risadas puras).
 * @param {string} text
 * @returns {string[]}
 */
export function extractRelevantWords(text) {
  const noUrls = text.replace(URL_RE, ' ');
  const matches = noUrls.toLocaleLowerCase('pt-BR').match(WORD_RE);
  if (!matches) return [];

  const words = [];
  for (const word of matches) {
    if (word.length < 3) continue;
    if (STOPWORDS.has(word)) continue;
    if (LAUGH_RE.test(word)) continue;
    words.push(word);
  }
  return words;
}

/**
 * Faz o parse bruto das linhas do .txt em entradas estruturadas (suporta multilinha).
 * @param {string} rawText
 */
function parseRawEntries(rawText) {
  const lines = rawText.split(/\r\n|\n|\r/);
  const entries = [];
  const rawDates = [];
  let iosHits = 0;
  let androidHits = 0;

  for (const rawLine of lines) {
    const cleanLine = cleanInvisibleChars(rawLine).trimEnd();
    if (!cleanLine.trim() && entries.length === 0) continue;

    // Remove marcadores invisíveis apenas no começo para bater a regex de cabeçalho
    const lineForHeader = rawLine
      .replace(/^[\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]+/, '')
      .replace(NBSP_RE, ' ');

    let match = lineForHeader.match(IOS_LINE_RE);
    let format = null;

    if (match) {
      format = 'ios';
      iosHits++;
    } else {
      match = lineForHeader.match(ANDROID_LINE_RE);
      if (match) {
        format = 'android';
        androidHits++;
      }
    }

    if (match) {
      const [, dateStr, timeStr, rawPayload] = match;
      const hadLeadingInvisible = /^[\u200E\u200F]/.test(rawPayload);
      const cleanPayload = cleanInvisibleChars(rawPayload);

      let author = null;
      let text = cleanPayload;
      let hasAuthor = false;

      const bodyMatch = cleanPayload.match(AUTHOR_MESSAGE_RE) || cleanPayload.match(AUTHOR_EMPTY_RE);
      if (bodyMatch) {
        author = bodyMatch[1].trim();
        text = bodyMatch[2] ?? '';
        hasAuthor = true;
      }

      rawDates.push(dateStr);
      entries.push({
        format,
        dateStr,
        timeStr,
        cleanPayload,
        author,
        text,
        hasAuthor,
        hadLeadingInvisible,
      });
    } else if (entries.length > 0) {
      // Continuação multilinha da mensagem anterior
      const last = entries[entries.length - 1];
      last.text += '\n' + cleanInvisibleChars(rawLine);
    }
  }

  let detectedFormat = 'unknown';
  if (iosHits > 0 && androidHits > 0) detectedFormat = 'mixed';
  else if (iosHits > 0) detectedFormat = 'ios';
  else if (androidHits > 0) detectedFormat = 'android';

  return { entries, rawDates, detectedFormat };
}

function formatDateBR(date) {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function formatHourRange(hour) {
  const next = (hour + 1) % 24;
  return `${String(hour).padStart(2, '0')}h às ${String(next).padStart(2, '0')}h`;
}

/**
 * Calcula a maior sequência de dias consecutivos com conversa.
 * @param {Set<string>} dayKeys Set de chaves 'YYYY-MM-DD'
 * @returns {number}
 */
function calculateLongestStreak(dayKeys) {
  if (dayKeys.size === 0) return 0;
  const timestamps = Array.from(dayKeys)
    .map((key) => {
      const [y, m, d] = key.split('-').map(Number);
      return Date.UTC(y, m - 1, d);
    })
    .sort((a, b) => a - b);

  const ONE_DAY_MS = 24 * 60 * 60 * 1000;
  let longest = 1;
  let current = 1;

  for (let i = 1; i < timestamps.length; i++) {
    if (timestamps[i] - timestamps[i - 1] === ONE_DAY_MS) {
      current++;
      if (current > longest) longest = current;
    } else if (timestamps[i] !== timestamps[i - 1]) {
      current = 1;
    }
  }
  return longest;
}

/**
 * Analisa o conteúdo completo de um arquivo .txt exportado do WhatsApp e retorna todas as métricas.
 * @param {string} rawText
 */
export function parseWhatsAppChat(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('O arquivo está vazio ou não pôde ser lido.');
  }

  const { entries, rawDates, detectedFormat } = parseRawEntries(rawText);
  if (entries.length === 0) {
    throw new Error(
      'Nenhuma mensagem do WhatsApp foi reconhecida. Verifique se enviou a conversa exportada original (.txt ou .zip).'
    );
  }

  const dateOrder = detectDateOrder(rawDates);
  const validMessages = [];
  const participantMediaMap = new Map();
  let ignoredSystemCount = 0;
  let ignoredMediaCount = 0;
  let totalStickers = 0;
  let totalAudios = 0;

  for (const entry of entries) {
    if (
      isSystemMessage(
        entry.cleanPayload,
        entry.text,
        entry.hasAuthor,
        entry.hadLeadingInvisible,
        entry.format
      )
    ) {
      ignoredSystemCount++;
      continue;
    }

    const { isMediaOnly, mediaType, cleanedText } = checkMediaMessage(entry.text);
    if (isMediaOnly) {
      ignoredMediaCount++;
      if (entry.author) {
        if (!participantMediaMap.has(entry.author)) {
          participantMediaMap.set(entry.author, { stickersCount: 0, audiosCount: 0, mediaCount: 0 });
        }
        const mStats = participantMediaMap.get(entry.author);
        mStats.mediaCount++;
        if (mediaType === 'sticker') {
          mStats.stickersCount++;
          totalStickers++;
        } else if (mediaType === 'audio') {
          mStats.audiosCount++;
          totalAudios++;
        }
      }
      continue;
    }

    const timestamp = parseDateTime(entry.dateStr, entry.timeStr, dateOrder);
    if (!timestamp) continue;

    validMessages.push({
      author: entry.author,
      text: cleanedText,
      timestamp,
    });
  }

  if (validMessages.length === 0) {
    throw new Error(
      'Encontramos apenas avisos de sistema ou mídias omitidas. Tente exportar uma conversa com mensagens de texto.'
    );
  }

  validMessages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

  const participantMap = new Map();
  const monthCounts = new Map();
  const emojiCounts = new Map();
  const wordCounts = new Map();
  const weekdayCounts = new Array(7).fill(0);
  const hourCounts = new Array(24).fill(0);
  const dayHourMatrix = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const activeDayKeys = new Set();

  let totalWords = 0;
  let prevMsg = null;
  const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
  const MAX_REPLY_WINDOW_MS = 12 * 60 * 60 * 1000;

  for (const msg of validMessages) {
    const dt = msg.timestamp;

    if (!participantMap.has(msg.author)) {
      participantMap.set(msg.author, {
        name: msg.author,
        count: 0,
        wordsCount: 0,
        starterCount: 0,
        replyTimeSumMs: 0,
        replySamples: 0,
      });
    }
    const pStats = participantMap.get(msg.author);
    pStats.count++;

    if (!prevMsg || dt.getTime() - prevMsg.timestamp.getTime() >= FOUR_HOURS_MS) {
      pStats.starterCount++;
    }

    if (prevMsg && prevMsg.author !== msg.author) {
      const diffMs = dt.getTime() - prevMsg.timestamp.getTime();
      if (diffMs >= 0 && diffMs <= MAX_REPLY_WINDOW_MS) {
        pStats.replyTimeSumMs += diffMs;
        pStats.replySamples++;
      }
    }

    const y = dt.getFullYear();
    const m = dt.getMonth();
    const d = dt.getDate();
    const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
    monthCounts.set(monthKey, (monthCounts.get(monthKey) || 0) + 1);
    activeDayKeys.add(`${monthKey}-${String(d).padStart(2, '0')}`);

    const wd = dt.getDay();
    const hr = dt.getHours();
    weekdayCounts[wd]++;
    hourCounts[hr]++;
    dayHourMatrix[wd][hr]++;

    for (const emoji of extractEmojis(msg.text)) {
      emojiCounts.set(emoji, (emojiCounts.get(emoji) || 0) + 1);
    }

    const words = extractRelevantWords(msg.text);
    for (const word of words) {
      wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
    }

    const rawWordTokens = msg.text.trim().split(/\s+/).filter(Boolean).length;
    pStats.wordsCount += rawWordTokens;
    totalWords += rawWordTokens;

    prevMsg = msg;
  }

  const totalMessages = validMessages.length;

  const participants = Array.from(participantMap.values())
    .map((p) => {
      const mStats = participantMediaMap.get(p.name) || {
        stickersCount: 0,
        audiosCount: 0,
        mediaCount: 0,
      };
      return {
        name: p.name,
        count: p.count,
        percentage: Number(((p.count / totalMessages) * 100).toFixed(1)),
        wordsCount: p.wordsCount,
        starterCount: p.starterCount,
        stickersCount: mStats.stickersCount,
        audiosCount: mStats.audiosCount,
        mediaCount: mStats.mediaCount,
        avgReplyMinutes:
          p.replySamples > 0 ? Math.max(1, Math.round(p.replyTimeSumMs / p.replySamples / 60000)) : null,
      };
    })
    .sort((a, b) => b.count - a.count);

  const pickMediaChampion = (field, total) => {
    if (total <= 0) return null;
    let best = null;
    for (const [name, counts] of participantMediaMap.entries()) {
      const value = counts[field] || 0;
      if (value > 0 && (!best || value > best.count)) {
        best = {
          name,
          count: value,
          percentage: Number(((value / total) * 100).toFixed(1)),
        };
      }
    }
    return best;
  };

  const mediaStats = {
    totalStickers,
    totalAudios,
    totalMedia: ignoredMediaCount,
    stickerChampion: pickMediaChampion('stickersCount', totalStickers),
    audioChampion: pickMediaChampion('audiosCount', totalAudios),
    mediaChampion: pickMediaChampion('mediaCount', ignoredMediaCount),
  };

  let mostActiveMonth = null;
  for (const [key, count] of monthCounts.entries()) {
    if (!mostActiveMonth || count > mostActiveMonth.count) {
      const [yearStr, monthStr] = key.split('-');
      const monthName = MONTH_NAMES_PT[Number(monthStr) - 1];
      mostActiveMonth = {
        key,
        monthName,
        year: Number(yearStr),
        label: `${monthName}/${yearStr}`,
        count,
      };
    }
  }

  const topEmojis = Array.from(emojiCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([emoji, count]) => ({ emoji, count }));

  const topWords = Array.from(wordCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word, count]) => ({ word, count }));

  let bestWeekdayIdx = 0;
  for (let i = 1; i < 7; i++) {
    if (weekdayCounts[i] > weekdayCounts[bestWeekdayIdx]) bestWeekdayIdx = i;
  }

  let bestHourIdx = 0;
  for (let h = 1; h < 24; h++) {
    if (hourCounts[h] > hourCounts[bestHourIdx]) bestHourIdx = h;
  }

  let bestComboDay = 0;
  let bestComboHour = 0;
  let bestComboCount = -1;
  for (let wd = 0; wd < 7; wd++) {
    for (let hr = 0; hr < 24; hr++) {
      if (dayHourMatrix[wd][hr] > bestComboCount) {
        bestComboCount = dayHourMatrix[wd][hr];
        bestComboDay = wd;
        bestComboHour = hr;
      }
    }
  }

  const firstDate = validMessages[0].timestamp;
  const lastDate = validMessages[validMessages.length - 1].timestamp;

  return {
    totalMessages,
    totalWords,
    detectedFormat,
    dateOrder,
    isGroup: participants.length > 2,
    participantsCount: participants.length,
    participants,
    topSender: participants[0],
    mostActiveMonth,
    topEmojis,
    topWords,
    peakDayAndHour: {
      dayOfWeek: {
        index: bestWeekdayIdx,
        label: WEEKDAY_NAMES_PT[bestWeekdayIdx],
        shortLabel: WEEKDAY_SHORT_PT[bestWeekdayIdx],
        count: weekdayCounts[bestWeekdayIdx],
      },
      hour: {
        hour: bestHourIdx,
        label: formatHourRange(bestHourIdx),
        shortLabel: `${String(bestHourIdx).padStart(2, '0')}h`,
        count: hourCounts[bestHourIdx],
      },
      combo: {
        dayLabel: WEEKDAY_NAMES_PT[bestComboDay],
        dayShortLabel: WEEKDAY_SHORT_PT[bestComboDay],
        hourLabel: `${String(bestComboHour).padStart(2, '0')}h`,
        count: bestComboCount,
      },
      hourCounts,
      weekdayCounts,
    },
    dateRange: {
      start: formatDateBR(firstDate),
      end: formatDateBR(lastDate),
      activeDays: activeDayKeys.size,
      longestStreakDays: calculateLongestStreak(activeDayKeys),
    },
    ignoredSystemCount,
    ignoredMediaCount,
    mediaStats,
  };
}
