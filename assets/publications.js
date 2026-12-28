// Real-time client-side BibTeX publications renderer (publications.bib)
// Modeled directly on the clean academic style of tolgabirdal.com/publications.

import { parseBibTeX, extractResources, normalizeSearch } from './bibtex.js';
import { TEAM, findMemberBySlug } from './data/team.js';

const container = document.getElementById('papers');
if (container) init();

function buildAuthorLookup() {
  const map = new Map();
  for (const member of TEAM) {
    for (const alias of member.aliases || [member.name]) {
      map.set(normalizeSearch(alias), member);
    }
  }
  return map;
}

const VENUE_SHORT = {
  'International Conference on Computer Vision': 'ICCV',
  'International Journal of Computer Vision': 'IJCV',
  'International Conference on Intelligent Robots and Systems': 'IROS',
  'IEEE Robotics and Automation Letters': 'RA-L',
  'Technische Universität München': 'PhD Thesis, TU Munich'
};

function classifyEntry(p) {
  if (/arxiv/i.test(p.venue)) return 'Preprint';
  return ({
    article: 'Journal',
    inproceedings: 'Conference',
    conference: 'Conference',
    phdthesis: 'Thesis',
    mastersthesis: 'Thesis',
    book: 'Book',
    incollection: 'Book chapter'
  })[p.type] || 'Other';
}

function enrichEntry(p) {
  p.category = classifyEntry(p);
  p.shortVenue = p.category === 'Preprint'
    ? 'arXiv'
    : (VENUE_SHORT[p.venue] || p.venue.match(/\(([^()]+)\)$/)?.[1] || p.venue || p.category);
  p.links = extractResources(p);
  p.searchBlob = normalizeSearch(
    [p.key, p.title, p.authors, p.year, p.venue, p.shortVenue, p.category, p.award, p.arxiv, p.doi].join(' ')
  );
  return p;
}

function createPubRow(entry, authorLookup) {
  const article = document.createElement('article');
  article.className = 'pub-row';
  article.id = entry.key;

  const thumb = document.createElement('div');
  thumb.className = 'pub-thumb';
  if (entry.preview && /^[^/\\]+\.(?:jpe?g|png|webp|gif|svg|avif)$/i.test(entry.preview)) {
    const img = document.createElement('img');
    img.loading = 'lazy';
    img.alt = '';
    img.width = 280;
    img.height = 175;
    img.src = `/images/publication_preview/${encodeURIComponent(entry.preview)}`;
    img.onerror = () => {
      img.remove();
      thumb.classList.add('missing');
    };
    thumb.append(img);
  } else {
    thumb.classList.add('missing');
  }

  const body = document.createElement('div');

  const h3 = document.createElement('h3');
  h3.className = 'pub-title';
  const primary = entry.links[0];
  if (primary) {
    const a = document.createElement('a');
    a.href = primary.href;
    if (primary.external) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    a.textContent = entry.title;
    h3.append(a);
  } else {
    h3.textContent = entry.title;
  }
  body.append(h3);

  const authorsP = document.createElement('p');
  authorsP.className = 'pub-authors';
  entry.authorList.forEach((authorName, idx) => {
    if (idx > 0) authorsP.append(', ');
    const matched = authorLookup.get(normalizeSearch(authorName));
    if (matched) {
      const a = document.createElement('a');
      a.className = 'member-link';
      a.href = `/members/${matched.slug}.html`;
      a.textContent = authorName;
      authorsP.append(a);
    } else {
      authorsP.append(authorName);
    }
  });
  body.append(authorsP);

  const venueP = document.createElement('p');
  venueP.className = 'pub-venue';
  const venueLabel = entry.venue ? `${entry.venue}, ${entry.year}` : String(entry.year);
  venueP.textContent = venueLabel;
  if (entry.award) {
    const aw = document.createElement('span');
    aw.className = 'pub-award';
    aw.textContent = ` — ${entry.award}`;
    venueP.append(aw);
  }
  body.append(venueP);

  const linksDiv = document.createElement('div');
  linksDiv.className = 'pub-links';
  for (const res of entry.links) {
    const a = document.createElement('a');
    a.href = res.href;
    if (res.external) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    a.textContent = res.label;
    linksDiv.append(a);
  }

  // Quiet inline expandable BibTeX block
  const bibBtn = document.createElement('button');
  bibBtn.type = 'button';
  bibBtn.setAttribute('aria-expanded', 'false');
  bibBtn.textContent = 'BibTeX';
  linksDiv.append(bibBtn);
  body.append(linksDiv);

  let drawer = null;
  bibBtn.addEventListener('click', () => {
    if (!drawer) {
      drawer = document.createElement('div');
      drawer.className = 'pub-bib-drawer';
      const pre = document.createElement('pre');
      pre.tabIndex = 0;
      pre.textContent = entry.raw;
      const actions = document.createElement('div');
      actions.className = 'pub-bib-actions';
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.textContent = 'Copy BibTeX';
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(entry.raw);
          copyBtn.textContent = 'Copied';
        } catch {
          window.getSelection().selectAllChildren(pre);
          copyBtn.textContent = 'Selected — press Copy';
        }
        setTimeout(() => { copyBtn.textContent = 'Copy BibTeX'; }, 1800);
      });
      actions.append(copyBtn);
      drawer.append(pre, actions);
      body.append(drawer);
      bibBtn.setAttribute('aria-expanded', 'true');
      return;
    }
    drawer.hidden = !drawer.hidden;
    bibBtn.setAttribute('aria-expanded', String(!drawer.hidden));
  });

  article.append(thumb, body);
  return article;
}

function setupLibrary(entries, authorLookup) {
  const form = document.getElementById('filters');
  const countEl = document.getElementById('count');
  const chipsWrap = document.getElementById('venue-chips');
  if (!form) return;

  const searchInput = form.elements.search;
  const yearSelect = form.elements.year;
  const typeSelect = form.elements.type;

  const years = [...new Set(entries.map((p) => p.year))].sort((a, b) => Number(b) - Number(a));
  for (const y of years) yearSelect.add(new Option(y, y));

  const types = [...new Set(entries.map((p) => p.category))].sort();
  for (const t of types) typeSelect.add(new Option(t, t));

  const params = new URLSearchParams(location.search);
  searchInput.value = params.get('search') || params.get('q') || '';
  yearSelect.value = params.get('year') || '';
  typeSelect.value = params.get('type') || '';
  let activeChip = params.get('chip') || 'All';

  const quickChips = ['All', 'CVPR', 'NeurIPS', 'ICLR', 'ICML', 'ECCV', 'ICCV', 'TPAMI'];
  if (chipsWrap) {
    chipsWrap.innerHTML = quickChips.map((c) =>
      `<button type="button" aria-pressed="${c === activeChip}">${c}</button>`
    ).join('');
  }

  const cache = new Map();

  function render(syncUrl = true) {
    const terms = normalizeSearch(searchInput.value).split(' ').filter(Boolean);
    const yr = yearSelect.value;
    const tp = typeSelect.value;

    const filtered = entries.filter((p) => {
      if (yr && p.year !== yr) return false;
      if (tp && p.category !== tp) return false;
      if (activeChip !== 'All') {
        if (normalizeSearch(p.shortVenue) !== normalizeSearch(activeChip) &&
            !normalizeSearch(p.venue).includes(normalizeSearch(activeChip))) {
          return false;
        }
      }
      return terms.every((t) => p.searchBlob.includes(t));
    });

    if (countEl) {
      countEl.textContent = `${filtered.length} of ${entries.length} publication${entries.length === 1 ? '' : 's'}`;
    }

    const frag = document.createDocumentFragment();
    let lastYear = null;
    for (const p of filtered) {
      if (p.year !== lastYear) {
        lastYear = p.year;
        const h2 = document.createElement('h2');
        h2.className = 'year-heading';
        h2.textContent = lastYear;
        frag.append(h2);
      }
      if (!cache.has(p)) cache.set(p, createPubRow(p, authorLookup));
      frag.append(cache.get(p));
    }

    if (!filtered.length) {
      const empty = document.createElement('p');
      empty.style.padding = '32px 0 64px';
      empty.textContent = 'No matching publications found.';
      frag.append(empty);
    }

    container.replaceChildren(frag);

    if (syncUrl && ['http:', 'https:'].includes(location.protocol)) {
      const q = new URLSearchParams();
      if (searchInput.value.trim()) q.set('search', searchInput.value.trim());
      if (yr) q.set('year', yr);
      if (tp) q.set('type', tp);
      if (activeChip !== 'All') q.set('chip', activeChip);
      history.replaceState(null, '', location.pathname + (q.size ? '?' + q.toString() : '') + location.hash);
    }
  }

  chipsWrap?.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    activeChip = btn.textContent;
    for (const b of chipsWrap.children) b.setAttribute('aria-pressed', String(b === btn));
    render(true);
  });

  form.addEventListener('input', () => render(true));
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('reset', () => {
    activeChip = 'All';
    if (chipsWrap) {
      [...chipsWrap.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === 0)));
    }
    requestAnimationFrame(() => {
      render(true);
      searchInput.focus();
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== searchInput && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      searchInput.focus();
    } else if (e.key === 'Escape' && document.activeElement === searchInput && searchInput.value) {
      searchInput.value = '';
      render(true);
    }
  });

  render(false);
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

async function init() {
  const authorLookup = buildAuthorLookup();
  const isRecent = container.hasAttribute('data-recent');
  const memberSlug = container.dataset.member;

  try {
    const res = await fetch('/publications.bib', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { entries } = parseBibTeX(await res.text());
    if (!entries.length) throw new Error('Empty bibliography');

    entries.reverse().forEach(enrichEntry);
    entries.sort((a, b) => (b.yearNum - a.yearNum) || (b.monthNum - a.monthNum));

    if (isRecent) {
      container.replaceChildren(...entries.slice(0, 6).map((p) => createPubRow(p, authorLookup)));
    } else if (memberSlug) {
      const member = findMemberBySlug(memberSlug);
      const aliases = (member?.aliases || []).map(normalizeSearch);
      const authored = entries.filter((p) =>
        p.authorList.some((a) => aliases.includes(normalizeSearch(a)))
      );
      const section = container.closest('.member-pubs-section');
      const countEl = document.getElementById('member-pub-count');
      if (!authored.length) {
        if (section) section.hidden = true;
      } else {
        if (countEl) countEl.textContent = `(${authored.length})`;
        container.replaceChildren(...authored.map((p) => createPubRow(p, authorLookup)));
      }
    } else {
      setupLibrary(entries, authorLookup);
    }
  } catch (err) {
    console.error(err);
    container.innerHTML = `<p style="padding:20px 0">Publication list unavailable. <a class="prose-link" href="/publications.bib">Download publications.bib</a>.</p>`;
  }
}
