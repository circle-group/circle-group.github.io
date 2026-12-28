// Clean, unboxed academic team directory & profile renderer

import { TEAM, findMemberBySlug } from './data/team.js';

const LABELS = {
  website: 'website',
  scholar: 'scholar',
  github: 'github',
  twitter: 'x',
  bluesky: 'bluesky',
  linkedin: 'linkedin',
  orcid: 'orcid',
  email: 'email'
};

function formatHref(k, v) {
  if (!v) return '';
  return (k === 'email' && !v.startsWith('mailto:')) ? `mailto:${v}` : v;
}

function memberItemHTML(m) {
  const roleLine = m.badge ? `${m.role} (${m.badge})` : m.role;
  const links = Object.entries(m.links || {})
    .filter(([k]) => ['website', 'scholar', 'github'].includes(k))
    .map(([k, v]) => {
      const href = formatHref(k, v);
      return `<a href="${href}" target="_blank" rel="noopener">${LABELS[k]}</a>`;
    })
    .join(' &middot; ');

  return `
    <article class="member-item">
      <a class="member-photo-link" href="/members/${m.slug}.html">
        <img loading="lazy" src="${m.image}" alt="${m.name}" width="320" height="320">
      </a>
      <div>
        <h3><a href="/members/${m.slug}.html">${m.name}</a></h3>
        <p class="member-role">${roleLine}</p>
        <p class="member-focus">${m.focus}</p>
        ${links ? `<div class="member-links">${links}</div>` : ''}
      </div>
    </article>`;
}

const dir = document.getElementById('team-directory');
if (dir) {
  const groups = [
    { id: 'pi', title: 'Principal Investigator' },
    { id: 'postdoc', title: 'Postdoctoral Researchers' },
    { id: 'phd', title: 'PhD Students' },
    { id: 'alumni', title: 'Alumni & Former Visitors' }
  ];

  dir.innerHTML = groups.map((g) => {
    const people = TEAM.filter((m) => m.group === g.id);
    if (!people.length) return '';
    return `
      <section class="team-group" id="group-${g.id}">
        <h2>${g.title}</h2>
        <div class="member-grid${g.id === 'pi' ? ' pi-row' : ''}">
          ${people.map(memberItemHTML).join('')}
        </div>
      </section>`;
  }).join('');
}

const profileEl = document.getElementById('member-profile');
if (profileEl) {
  const m = findMemberBySlug(profileEl.dataset.slug);
  if (m) {
    document.title = `${m.name} — CIRCLE Group, Imperial College London`;
    const roleLine = m.badge ? `${m.role} · ${m.badge}` : m.role;
    const links = Object.entries(m.links || {})
      .map(([k, v]) => {
        const href = formatHref(k, v);
        const ext = href.startsWith('http') ? ' target="_blank" rel="noopener"' : '';
        return `<a href="${href}"${ext}>${LABELS[k] || k}</a>`;
      })
      .join('<span>&middot;</span>');

    profileEl.innerHTML = `
      <div>
        <a class="more-link" href="/team/">&larr; All team members</a>
        <img class="profile-photo" src="${m.image}" alt="${m.name}" width="360" height="360">
      </div>
      <div>
        <p class="profile-role">${roleLine}</p>
        <h1>${m.name}</h1>
        ${links ? `<div class="profile-links-bar">${links}</div>` : ''}
        <div class="profile-bio">${m.bio}</div>
      </div>`;
  }
}
