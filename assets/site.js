(() => {
  'use strict';

  const navLinks = [
    ['/', 'Home'],
    ['/projects/', 'Research'],
    ['/research/', 'Publications'],
    ['/team/', 'Team'],
    ['/news/', 'News'],
    ['/prospective/', 'Join'],
    ['/contact/', 'Contact']
  ];

  const rawPath = location.pathname.replace(/index\.html$/, '');
  const normPath = rawPath.endsWith('/') ? rawPath : rawPath + '/';

  const isCurrent = (href, label) => {
    if (href === '/') return normPath === '/';
    if (label === 'Publications' && (normPath === '/research/' || normPath === '/publications/')) return true;
    if (label === 'Team' && (normPath === '/team/' || normPath.startsWith('/members/'))) return true;
    return normPath === href;
  };

  const brandHTML = `
    <a class="brand" href="/" aria-label="CIRCLE Group — Home">
      <img class="enso-mark" src="/images/enso.png" alt="CIRCLE Enso logo" width="36" height="36">
      <span class="brand-copy">
        <span class="brand-title">CIRCLE Group</span>
        <small class="brand-sub">Imperial College London</small>
      </span>
    </a>`;

  const navHTML = navLinks.map(([href, label]) => {
    const current = isCurrent(href, label);
    return `<a href="${href}"${current ? ' aria-current="page"' : ''}>${label}</a>`;
  }).join('');

  const header = document.querySelector('.site-header');
  if (header) {
    header.innerHTML = `
      <a href="#main" class="skip">Skip to content</a>
      <div class="container nav-wrap">
        ${brandHTML}
        <button type="button" class="menu-toggle" aria-expanded="false" aria-label="Toggle navigation" aria-controls="site-nav">
          <span></span><span></span><span></span>
        </button>
        <nav id="site-nav" class="site-nav" aria-label="Primary navigation">
          ${navHTML}
        </nav>
      </div>`;

    const btn = header.querySelector('.menu-toggle');
    const setOpen = (open) => {
      header.classList.toggle('nav-open', open);
      btn.setAttribute('aria-expanded', String(open));
    };
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setOpen(!header.classList.contains('nav-open'));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && header.classList.contains('nav-open')) {
        setOpen(false);
        btn.focus();
      }
    });
    document.addEventListener('click', (e) => {
      if (header.classList.contains('nav-open') && !header.contains(e.target)) {
        setOpen(false);
      }
    });
  }

  // Default to clean white light theme; allow optional dark mode via footer toggle
  let metaScheme = document.querySelector('meta[name="color-scheme"]');
  if (!metaScheme) {
    metaScheme = document.createElement('meta');
    metaScheme.name = 'color-scheme';
    metaScheme.content = 'light';
    document.head.prepend(metaScheme);
  }

  const getStored = () => {
    try {
      return localStorage.getItem('circle-theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  };

  const applyTheme = (mode) => {
    metaScheme.content = mode;
    document.documentElement.dataset.theme = mode;
    const tBtn = document.getElementById('footer-theme-btn');
    if (tBtn) {
      tBtn.textContent = mode === 'dark' ? 'Light theme' : 'Dark theme';
    }
  };
  applyTheme(getStored());

  const footer = document.querySelector('.site-footer');
  if (footer) {
    footer.innerHTML = `
      <div class="container">
        <div class="footer-columns">
          <div class="footer-about">
            <a class="brand footer-brand" href="/">
              <img class="enso-mark" src="/images/enso.png" alt="" width="32" height="32">
              <span class="brand-copy">
                <span class="brand-title">CIRCLE Group</span>
                <small class="brand-sub">Department of Computing &middot; Imperial College London</small>
              </span>
            </a>
            <p class="footer-address">
              Huxley Building, 180 Queen’s Gate, South Kensington Campus, London SW7 2AZ, UK
            </p>
          </div>
          <div class="footer-links">
            <b>Pages</b>
            <a href="/projects/">Research</a>
            <a href="/research/">Publications</a>
            <a href="/team/">Team</a>
            <a href="/news/">News</a>
            <a href="/prospective/">Prospective</a>
            <a href="/contact/">Contact</a>
          </div>
          <div class="footer-links">
            <b>Resources</b>
            <a href="https://tdlbook.org/" target="_blank" rel="noopener">TDL Book &nearrow;</a>
            <a href="https://pyt-team.github.io/" target="_blank" rel="noopener">TopoX &nearrow;</a>
            <a href="https://github.com/circle-group" target="_blank" rel="noopener">GitHub &nearrow;</a>
            <a href="https://www.logml.ai/" target="_blank" rel="noopener">LOGML &nearrow;</a>
            <a href="https://tolgabirdal.com/" target="_blank" rel="noopener">Tolga Birdal &nearrow;</a>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; ${new Date().getFullYear()} CIRCLE Group, Imperial College London</span>
          <div class="footer-meta-links">
            <a href="mailto:tbirdal@imperial.ac.uk">tbirdal@imperial.ac.uk</a>
            <span>&middot;</span>
            <a href="https://scholar.google.com/citations?user=_Bxd5ggAAAAJ&hl=en" target="_blank" rel="noopener">Google Scholar</a>
            <span>&middot;</span>
            <button type="button" id="footer-theme-btn" class="theme-link">Dark theme</button>
          </div>
        </div>
      </div>`;

    const tBtn = document.getElementById('footer-theme-btn');
    applyTheme(getStored());
    tBtn?.addEventListener('click', () => {
      const next = getStored() === 'dark' ? 'light' : 'dark';
      try {
        if (next === 'light') localStorage.removeItem('circle-theme');
        else localStorage.setItem('circle-theme', 'dark');
      } catch {}
      applyTheme(next);
    });
  }
})();
