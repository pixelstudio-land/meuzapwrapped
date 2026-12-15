/**
 * Lê arquivos .txt ou .zip exportados pelo WhatsApp 100% no navegador.
 * Quando receber .zip, usa JSZip para localizar e extrair o .txt silenciosamente.
 */
export async function extractChatTextFromFile(file) {
  if (!file) {
    throw new Error('Nenhum arquivo selecionado.');
  }

  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.txt')) {
    const text = await file.text();
    return {
      text,
      sourceFileName: file.name,
      wasZipped: false,
    };
  }

  if (lowerName.endsWith('.zip')) {
    if (typeof window === 'undefined' || !window.JSZip) {
      throw new Error('Biblioteca JSZip não carregada. Recarregue a página e tente novamente.');
    }

    const buffer = await file.arrayBuffer();
    const zip = await window.JSZip.loadAsync(buffer);

    const candidateEntries = Object.values(zip.files).filter((entry) => {
      if (entry.dir) return false;
      const name = entry.name;
      if (name.startsWith('__MACOSX/') || name.includes('/._')) return false;
      return name.toLowerCase().endsWith('.txt');
    });

    if (candidateEntries.length === 0) {
      throw new Error(
        'Não encontramos nenhum arquivo .txt dentro deste .zip. Exporte a conversa novamente escolhendo "Sem mídia".'
      );
    }

    // Prioriza _chat.txt (padrão iOS) ou Conversa do WhatsApp*.txt (padrão Android)
    candidateEntries.sort((a, b) => {
      const aName = a.name.toLowerCase();
      const bName = b.name.toLowerCase();
      const aPriority = aName.endsWith('_chat.txt') || aName.includes('whatsapp') ? 1 : 0;
      const bPriority = bName.endsWith('_chat.txt') || bName.includes('whatsapp') ? 1 : 0;
      if (aPriority !== bPriority) return bPriority - aPriority;
      return a.name.length - b.name.length;
    });

    const chosenEntry = candidateEntries[0];
    const text = await chosenEntry.async('string');

    return {
      text,
      sourceFileName: chosenEntry.name,
      wasZipped: true,
    };
  }

  throw new Error('Formato inválido. Envie o arquivo .zip ou .txt exportado pelo WhatsApp.');
}
