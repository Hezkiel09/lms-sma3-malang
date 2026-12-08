const ALLOWED_TAGS = new Set([
  'B',
  'STRONG',
  'I',
  'EM',
  'U',
  'UL',
  'OL',
  'LI',
  'P',
  'BR',
  'DIV',
]);

const DROP_COMPLETELY = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'NOSCRIPT',
]);

const cleanNode = (node, doc) => {
  if (node.nodeType === Node.TEXT_NODE) {
    return doc.createTextNode(node.textContent || '');
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const tag = node.tagName.toUpperCase();
  if (DROP_COMPLETELY.has(tag)) {
    return null;
  }

  const fragmentOrEl = ALLOWED_TAGS.has(tag)
    ? doc.createElement(tag.toLowerCase())
    : doc.createDocumentFragment();

  for (const child of Array.from(node.childNodes)) {
    const cleanedChild = cleanNode(child, doc);
    if (cleanedChild) {
      fragmentOrEl.appendChild(cleanedChild);
    }
  }

  return fragmentOrEl;
};

/**
 * Sanitasi HTML instruksi tugas: hanya izinkan tag format dasar tanpa atribut.
 * Jika input berupa plain text tanpa tag HTML, pertahankan newline sebagai <br />.
 */
export const sanitizeRichHtml = (raw = '') => {
  const input = String(raw || '');
  if (!input.trim()) return '';

  if (!/<[a-z][\s\S]*>/i.test(input)) {
    return input
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\r?\n/g, '<br />');
  }

  try {
    const parser = new DOMParser();
    const parsed = parser.parseFromString(input, 'text/html');
    const outDoc = document.implementation.createHTMLDocument('');
    const container = outDoc.createElement('div');

    for (const child of Array.from(parsed.body.childNodes)) {
      const cleaned = cleanNode(child, outDoc);
      if (cleaned) container.appendChild(cleaned);
    }

    return container.innerHTML;
  } catch {
    return input.replace(/<[^>]+>/g, '');
  }
};

/**
 * Handler onPaste untuk contentEditable agar atribut sampah (data-*, style, class) terhapus.
 */
export const handleCleanRichPaste = (e, editorEl, onUpdateHtml) => {
  e.preventDefault();
  const html = e.clipboardData?.getData('text/html');
  const plain = e.clipboardData?.getData('text/plain') || '';
  const cleanHtml = html ? sanitizeRichHtml(html) : sanitizeRichHtml(plain);

  if (document.queryCommandSupported?.('insertHTML')) {
    document.execCommand('insertHTML', false, cleanHtml);
  } else if (editorEl) {
    editorEl.innerHTML += cleanHtml;
  }

  if (editorEl && typeof onUpdateHtml === 'function') {
    onUpdateHtml(editorEl.innerHTML);
  }
};
