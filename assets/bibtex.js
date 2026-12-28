// Real-time client-side BibTeX parser for CIRCLE Group (publications.bib)
// Preserves raw BibTeX for citation copying while decoding TeX accents for display & search.

const COMBINING = {
  "'": '\u0301',
  '"': '\u0308',
  '`': '\u0300',
  '^': '\u0302',
  '~': '\u0303',
  '=': '\u0304',
  '.': '\u0307',
  'u': '\u0306',
  'v': '\u030c',
  'H': '\u030b',
  'c': '\u0327'
};

export function decodeTeX(input = '') {
  return String(input)
    .replace(/\{\\i\}|\\i\b/g, 'ı')
    .replace(/\\([cuvH'".^~`=])\s*\{([a-zA-Zı])\}/g, (_, acc, ch) => (ch === 'ı' ? 'i' : ch) + COMBINING[acc])
    .replace(/\\(['".^~`=])\s*([a-zA-Zı])/g, (_, acc, ch) => (ch === 'ı' ? 'i' : ch) + COMBINING[acc])
    .replace(/---/g, '—')
    .replace(/--/g, '–')
    .replace(/\\([&%$_#])/g, '$1')
    .replace(/[{}]/g, '')
    .replace(/~/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC');
}

export function normalizeSearch(value = '') {
  return String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
    .replace(/đ/g, 'd')
    .replace(/ß/g, 'ss')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function parseAuthorList(rawAuthor = '') {
  if (!rawAuthor) return [];
  return rawAuthor
    .split(/\s+and\s+/i)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((name) => {
      if (name.toLowerCase() === 'others') return 'et al.';
      if (name.startsWith('{{') && name.endsWith('}}')) return decodeTeX(name);
      const decoded = decodeTeX(name);
      const pieces = decoded.split(/,\s*/);
      if (pieces.length === 1) return pieces[0];
      const last = pieces.shift();
      return [...pieces, last].join(' ').replace(/\s+/g, ' ').trim();
    });
}

export function parseBibTeX(source = '') {
  const entries = [];
  const errors = [];
  const strings = new Map();
  const headings = [...source.matchAll(/^[\t ]*@([A-Za-z]+)\s*([({])/gm)];

  for (let idx = 0; idx < headings.length; idx++) {
    const heading = headings[idx];
    const type = heading[1].toLowerCase();
    if (type === 'comment' || type === 'preamble') continue;
    const closeChar = heading[2] === '(' ? ')' : '}';
    const nextStart = headings[idx + 1]?.index ?? source.length;
    const block = source.slice(heading.index, nextStart);
    let i = heading[0].length;

    const skipWS = () => {
      while (i < block.length) {
        if (/\s/.test(block[i])) {
          i++;
        } else if (block[i] === '%') {
          const nl = block.indexOf('\n', i);
          i = nl < 0 ? block.length : nl + 1;
        } else {
          break;
        }
      }
    };

    const readToken = () => {
      skipWS();
      const start = i;
      while (i < block.length && !/[\s=,{}()#]/.test(block[i])) i++;
      if (start === i) throw new Error('Expected identifier or value');
      return block.slice(start, i);
    };

    const expectChar = (ch) => {
      skipWS();
      if (block[i++] !== ch) throw new Error(`Expected "${ch}"`);
    };

    const readValue = () => {
      skipWS();
      if (block[i] !== '{' && block[i] !== '"') {
        const word = readToken();
        return strings.get(word.toLowerCase()) ?? word;
      }
      const isQuote = block[i++] === '"';
      let depth = 0;
      const start = i;
      while (i < block.length) {
        const ch = block[i++];
        if (ch === '\\') {
          i++;
          continue;
        }
        if (depth === 0 && ch === (isQuote ? '"' : '}')) {
          return block.slice(start, i - 1);
        }
        if (ch === '{') depth++;
        else if (ch === '}' && depth > 0) depth--;
      }
      throw new Error('Unclosed BibTeX field value');
    };

    let key = '';
    try {
      if (type !== 'string') {
        key = readToken();
        expectChar(',');
      }
      const fields = Object.create(null);
      skipWS();
      while (i < block.length && block[i] !== closeChar) {
        if (block[i] === ',') {
          i++;
          skipWS();
          continue;
        }
        const fieldName = readToken().toLowerCase();
        expectChar('=');
        let val = readValue();
        skipWS();
        while (block[i] === '#') {
          i++;
          val += readValue();
          skipWS();
        }
        fields[fieldName] = val.trim();
        skipWS();
        if (block[i] === ',') {
          i++;
          skipWS();
        }
      }
      if (block[i] === closeChar) i++;

      if (type === 'string') {
        for (const [k, v] of Object.entries(fields)) strings.set(k, v);
        continue;
      }
      if (!fields.title) continue;

      const authorList = parseAuthorList(fields.author);
      const rawBib = block.slice(0, i).trim();
      const yearMatch = (fields.year || '').match(/\d{4}/);
      const year = yearMatch ? yearMatch[0] : 'Undated';
      const venue = decodeTeX(
        fields.booktitle || fields.journal || fields.conference || fields.school || fields.publisher || ''
      );

      entries.push({
        ...fields,
        type,
        key,
        raw: rawBib,
        title: decodeTeX(fields.title),
        authorList,
        authors: authorList.join(', '),
        venue,
        year,
        yearNum: Number(year) || 0,
        monthNum: Number(fields.month) || 0,
        award: decodeTeX(fields.award || '')
      });
    } catch (err) {
      errors.push(`${key || `Entry ${idx + 1}`}: ${err.message}`);
    }
  }

  return { entries, errors };
}

export function extractResources(entry) {
  const links = [];
  const seen = new Set();

  const add = (label, rawUrl, isPrimary = false) => {
    if (!rawUrl || !String(rawUrl).trim()) return;
    try {
      const cleaned = String(rawUrl).trim().replace(/\\([&_#%])/g, '$1').replace('/bas/', '/abs/');
      const url = new URL(cleaned, 'https://circle-group.github.io');
      if (!['http:', 'https:'].includes(url.protocol)) return;
      const isLocalProject =
        url.hostname === 'circle-group.github.io' && url.pathname.startsWith('/research/');
      let href = isLocalProject ? url.pathname + url.search + url.hash : url.href;
      if (isLocalProject && !href.endsWith('/') && !/\.[a-z0-9]+$/i.test(url.pathname)) {
        href = url.pathname + '/' + url.search + url.hash;
      }
      if (seen.has(href)) return;
      seen.add(href);
      links.push({ label, href, external: !isLocalProject, primary: isPrimary });
    } catch {
      // Ignore malformed URLs cleanly
    }
  };

  add('Project', entry.website || entry.project, true);

  const arxiv = entry.arxiv || (entry.archiveprefix?.toLowerCase() === 'arxiv' ? entry.eprint : '');
  if (arxiv && String(arxiv).trim()) {
    const id = String(arxiv).trim().replace(/^arxiv:/i, '');
    add('arXiv', /^https?:/i.test(id) ? id : `https://arxiv.org/abs/${id}`);
  }

  add('PDF', entry.pdf);
  add('Paper', entry.paper || entry.html);
  if (entry.url) {
    const label = entry.url.includes('openreview.net')
      ? 'OpenReview'
      : (entry.paper || entry.html ? 'Proceedings' : 'Paper');
    add(label, entry.url);
  }
  if (entry.doi && String(entry.doi).trim()) {
    const d = String(entry.doi).trim();
    add('DOI', /^https?:/i.test(d) ? d : `https://doi.org/${d}`);
  }
  add('Code', entry.code);
  add('Dataset', entry.dataset);
  add('Video', entry.video);

  return links;
}
