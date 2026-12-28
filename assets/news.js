// Plain chronological group news list (no colored SaaS badges)

const NEWS = [
  ['2026-12', '<strong>Four papers accepted at ICLR 2027</strong> — covering topological neural operators (<a href="/research/TNO/">TNO</a>), RNA conformational dynamics (<a href="/research/RNADyn/">RNADyn</a>), <a href="/research/#prieto2027shared">Shared Geometry of Language Models</a>, and <a href="https://arxiv.org/html/2611.41894" target="_blank" rel="noopener">Hodge Spectral Concentration</a>.'],
  ['2026-11', '<strong>Seven papers at NeurIPS 2026</strong> — covering edge-of-stability generalization (<a href="/research/GATES/">GATES</a>), skeleton-agnostic motion (<a href="/research/SaMoR/">SAMoR</a>), hand distance fields (<a href="/research/HaNDF/">HaNDF</a>), <a href="/research/CSB/">Complex Schrödinger Bridges</a>, <a href="https://wngtn.github.io/COMPOSE/" target="_blank" rel="noopener">COMPOSE</a>, and Riemannian flow matching.'],
  ['2026-10', '<strong>MICCAI 2026 Young Scientist Award &amp; Best Paper Finalist</strong> — Tony Danjun Wang receives the Young Scientist Award for <a href="https://wngtn.github.io/TopoOR/" target="_blank" rel="noopener">TopoOR</a>.'],
  ['2026-09', '<strong>Best Paper Award at ECCV 2026</strong> — Simone Foti, Caner Korkmaz, Stefanos Zafeiriou, and Tolga Birdal receive the ECCV Best Paper Award in Malmö for <a href="/research/HeatKernelTextures/">Heat Kernel Textures</a>.'],
  ['2026-07', '<strong>Two papers accepted at ECCV 2026</strong> — Bo Pang, Caner Korkmaz, and Simone Foti present works on intrinsic Riemannian mappings and geodesic surface texturing. <a href="/research/?search=ECCV&year=2026">See papers &rarr;</a>'],
  ['2026-07', '<strong>LOGML 2026 takes place at Imperial</strong> — <a href="https://www.logml.ai/" target="_blank" rel="noopener">London Geometry and Machine Learning</a> brought mathematicians and computer scientists together from 13–17 July, led by Lennart Bastian.'],
  ['2026-06', '<strong>Four papers at CVPR 2026 (two Highlights)</strong> — <a href="/research/NRMF/">NRMF</a> and <a href="/research/PoseD-Flow/">PoseD-Flow</a> are selected as Highlights alongside <a href="/research/DSG/">DSG</a> and MoLingo.'],
  ['2026-04', '<strong>Three papers accepted at ICML 2026</strong> — Maximilian, Lennart, Edward, Lucas, and Melih present works on <a href="/research/CollapsedEffectiveOperators/">Collapsed Effective Operators</a>, DisPOSE, and <a href="/research/AdversarialSuperposition/">Adversarial Superposition</a> in Seoul.'],
  ['2026-03', '<strong>UKRI Isambard-AI Compute Grant</strong> — CIRCLE is awarded 300,000 GPU hours on the <a href="https://www.ukri.org/opportunity/airr-compute-opportunity-ai-for-science/" target="_blank" rel="noopener">Isambard-AI AIRR facility</a> for AI4Science.'],
  ['2026-01', '<strong>Three papers accepted at ICLR 2026</strong> — Melih, Edward, Lucas, and Yiming present works on <a href="/research/hog-diff/">HOG-Diff</a>, feature superposition, and compressibility vs. robustness.'],
  ['2025-11', '<strong>Royal Society Newton International Fellowship</strong> — Lennart Bastian joins CIRCLE as a <a href="https://royalsociety.org/news/2025/11/early-career-fellowships-2025/" target="_blank" rel="noopener">Royal Society Newton Fellow</a>.'],
  ['2025-10', '<strong>Three papers accepted at NeurIPS 2025</strong> — Zhengdi, Lennart, and Gabriel present works in San Diego and Mexico City. <a href="/research/?search=NeurIPS&year=2025">See papers &rarr;</a>'],
  ['2025-07', '<strong>Three papers accepted at ICCV 2025</strong> — Caner, Melih, Lucas, and Lennart present works in Honolulu. <a href="/research/?search=ICCV&year=2025">See papers &rarr;</a>'],
  ['2025-07', '<strong>LOGML 2025 hosted at Imperial</strong> — Co-organized by Simone Foti, uniting mathematicians and ML researchers for collaborative projects. <a href="https://www.logml.ai/" target="_blank" rel="noopener">logml.ai &nearrow;</a>'],
  ['2025-02', '<strong>Two papers accepted at CVPR 2025</strong> — Zhengdi Yu’s <a href="https://dyn-hamr.github.io/" target="_blank" rel="noopener">Dyn-HaMR</a> is selected as a CVPR Highlight.'],
  ['2025-01', '<strong>Two papers accepted at ICLR 2025</strong> — Lucas and Melih’s work on grokking at the edge of numerical stability goes to Singapore.'],
  ['2024-09', '<strong>Three papers accepted at NeurIPS 2024</strong> — Rayna, Gabriel, and Simone present their works in Vancouver.'],
  ['2024-07', '<strong>UKRI Future Leaders Fellowship</strong> — Tolga Birdal is awarded a <a href="https://www.imperial.ac.uk/news/254977/four-imperial-academics-awarded-future-leaders/" target="_blank" rel="noopener">UKRI Future Leaders Fellowship</a>.'],
  ['2022-07', '<strong>Group established at Imperial College London</strong> — Tolga Birdal joins the <a href="https://profiles.imperial.ac.uk/t.birdal" target="_blank" rel="noopener">Department of Computing</a> at Imperial.']
];

const newsEl = document.getElementById('news');
if (newsEl) {
  const isRecent = newsEl.hasAttribute('data-recent');
  const fmt = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  const list = isRecent ? NEWS.slice(0, 5) : NEWS;
  newsEl.innerHTML = list.map(([date, html]) => `
    <div class="news-row">
      <time class="news-date" datetime="${date}">${fmt.format(new Date(date + '-01T00:00:00Z'))}</time>
      <div class="news-text">${html}</div>
    </div>
  `).join('');
}
