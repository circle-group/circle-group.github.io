/* Visible comparisons share playback, buffering and loop boundaries. */
(() => {
  'use strict';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lightboxOpen = false;
  const groups = new Map();

  function ready(video) {
    if (video.readyState >= 3) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer);
        video.removeEventListener('canplay', loaded);
        video.removeEventListener('error', failed);
      };
      const loaded = () => { cleanup(); resolve(); };
      const failed = () => { cleanup(); reject(new Error('Video unavailable')); };
      const timer = setTimeout(failed, 45000);
      video.addEventListener('canplay', loaded);
      video.addEventListener('error', failed);
    });
  }

  class Comparison {
    constructor(root, videos) {
      this.root = root;
      this.videos = videos;
      this.master = videos[0];
      this.visible = false;
      this.userPaused = reducedMotion;
      this.playing = false;
      this.starting = false;
      this.epoch = 0;
      this.raf = 0;
      this.loading = null;
      this.controls = document.createElement('div');
      this.controls.className = 'motion-controls';
      this.controls.innerHTML = '<button type="button" class="motion-toggle">Play</button>' +
        '<button type="button" class="motion-replay" aria-label="Replay this comparison">Replay</button>' +
        '<span class="motion-status" role="status"></span>';
      this.button = this.controls.querySelector('.motion-toggle');
      this.status = this.controls.querySelector('.motion-status');
      if (root.matches('.pipeline, .pipeline-row-with-side')) root.after(this.controls);
      else root.append(this.controls);
      this.button.addEventListener('click', () => {
        this.userPaused = this.wanted();
        this.reconcile();
      });
      this.controls.querySelector('.motion-replay').addEventListener('click', () => {
        this.halt();
        videos.forEach(v => { if (v.readyState) v.currentTime = 0; });
        this.userPaused = false;
        this.reconcile();
      });
      videos.forEach(v => {
        v.muted = true;
        v.defaultMuted = true;
        v.loop = false;
        v.addEventListener('waiting', () => { if (this.playing) this.halt('buffering'); });
        v.addEventListener('canplay', () => {
          if (root.dataset.playback === 'buffering' && videos.every(x => x.readyState >= 3)) this.reconcile();
        });
        v.addEventListener('error', () => {
          this.loading = null;
          if (this.visible) { this.userPaused = true; this.halt('error'); }
        });
      });
      this.master.addEventListener('ended', () => {
        if (!this.wanted()) return;
        this.halt();
        videos.forEach(v => { v.currentTime = 0; });
        this.reconcile();
      });
      this.render('paused');
    }

    wanted() { return this.visible && !this.userPaused && !document.hidden && !lightboxOpen; }

    render(state) {
      this.root.dataset.playback = state;
      this.button.textContent = this.wanted() ? 'Pause' : 'Play';
      this.button.setAttribute('aria-pressed', String(this.wanted()));
      this.status.textContent = state === 'loading' || state === 'buffering' ? 'Loading…' :
        state === 'error' ? 'Unable to play. Tap Play to retry.' : '';
    }

    hydrate() {
      if (!this.loading) {
        this.videos.forEach(v => {
          if (!v.getAttribute('src') || v.error) {
            v.preload = 'auto';
            v.src = v.dataset.src;
            v.load();
          }
        });
        this.loading = Promise.all(this.videos.map(ready)).catch(error => {
          this.loading = null;
          throw error;
        });
      }
      return this.loading;
    }

    async start() {
      if (this.starting || this.playing || !this.wanted()) return;
      const epoch = ++this.epoch;
      this.starting = true;
      this.render('loading');
      try {
        await this.hydrate();
        if (epoch !== this.epoch || !this.wanted()) return;
        const t = this.master.ended ? 0 : this.master.currentTime;
        this.videos.forEach(v => {
          v.playbackRate = 1;
          if (Math.abs(v.currentTime - t) > 0.03) v.currentTime = t;
        });
        await Promise.all(this.videos.map(v => v.play()));
        if (epoch !== this.epoch) return;
        if (!this.wanted()) { this.halt(); return; }
        this.playing = true;
        this.render('playing');
        this.tick();
      } catch (error) {
        if (epoch === this.epoch) {
          this.userPaused = true;
          this.halt('error');
        }
      } finally {
        if (epoch === this.epoch) this.starting = false;
      }
    }

    halt(state = 'paused') {
      ++this.epoch;
      this.starting = false;
      this.playing = false;
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.videos.forEach(v => { v.pause(); v.playbackRate = 1; });
      this.render(state);
    }

    reconcile() {
      if (this.wanted()) this.start();
      else this.halt();
    }

    tick() {
      if (!this.playing) return;
      if (!this.wanted()) { this.halt(); return; }
      if (this.videos.some(v => !v.ended && v.readyState < 3)) { this.halt('buffering'); return; }
      const t = this.master.currentTime;
      this.videos.slice(1).forEach(v => {
        if (v.seeking || this.master.seeking || v.ended) return;
        const drift = v.currentTime - t;
        if (Math.abs(drift) > 0.10) {
          v.currentTime = t;
          v.playbackRate = 1;
        } else v.playbackRate = 1 - Math.max(-0.03, Math.min(0.03, drift * 0.5));
      });
      this.raf = requestAnimationFrame(() => this.tick());
    }
  }

  document.querySelectorAll('video.motion-video').forEach(video => {
    const root = video.closest('.teaser-many, .pipeline-row-with-side, .qual-pair, .gen-card, .edit-card') ||
      (video.closest('#composition') && video.closest('#composition').querySelector('.container')) ||
      video.closest('.pipeline');
    if (!root) return;
    if (!groups.has(root)) groups.set(root, []);
    groups.get(root).push(video);
  });
  const players = new Map([...groups].map(([root, videos]) => [root, new Comparison(root, videos)]));
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    const player = players.get(entry.target);
    player.visible = entry.isIntersecting;
    player.reconcile();
  }), { threshold: 0 });
  players.forEach(player => observer.observe(player.root));
  document.addEventListener('visibilitychange', () => players.forEach(player => player.reconcile()));
  document.addEventListener('motion-lightbox-open', () => {
    lightboxOpen = true;
    players.forEach(player => player.reconcile());
  });
  document.addEventListener('motion-lightbox-close', () => {
    lightboxOpen = false;
    players.forEach(player => player.reconcile());
  });
})();
