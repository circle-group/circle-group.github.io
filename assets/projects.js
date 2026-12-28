// Clean academic project showcase (Morphing Matter Lab / academic portfolio style)
// Preserves all /research/<Project>/ links without floating badges or SaaS clutter.

const V = '3D & 4D Vision';
const R = 'Robotics';
const T = 'Geometry & Topology';
const L = 'Learning Theory';
const S = 'AI for Science';
const Q = 'Quantum';

export const PROJECTS = [
  {
    title: 'Heat Kernel Textures',
    topic: V,
    venue: 'ECCV 2026',
    award: 'Best Paper Award',
    url: '/research/HeatKernelTextures/',
    image: '/images/publication_preview/foti2026heat.jpg',
    video: '/research/HeatKernelTextures/static/videos/teaser_video.mp4',
    description: 'Intrinsic surface texturing via geodesic Gaussians defined directly on 3D meshes.',
    paper: 'https://arxiv.org/abs/2609.07557',
    code: 'https://github.com/circle-group/hktex',
    featured: true
  },
  {
    title: 'Topological Neural Operators',
    topic: T,
    venue: 'ICLR 2027',
    url: '/research/TNO/',
    image: '/images/publication_preview/bastian2026TNO.jpg',
    description: 'Learning physical fields and PDE dynamics across domains varying in shape and topology.',
    paper: 'https://arxiv.org/abs/2606.09806',
    featured: true
  },
  {
    title: 'RNADyn & RNADynBench',
    topic: S,
    venue: 'ICLR 2027',
    url: '/research/RNADyn/',
    image: '/images/publication_preview/huang2026rnadyn.jpg',
    video: '/research/RNADyn/assets/trajectories/6AZ4_A.mp4',
    description: 'All-atom molecular dynamics benchmark and models for RNA conformational trajectories.',
    paper: 'https://arxiv.org/abs/2610.03712',
    extra: { label: 'explorer', href: '/research/RNADynBench/' },
    featured: true
  },
  {
    title: 'HaNDF: Hand Distance Fields',
    topic: V,
    venue: 'NeurIPS 2026',
    url: '/research/HaNDF/',
    image: '/research/HaNDF/static/images/joint_distributions.png',
    description: 'Object-conditioned geometric neural hand distance fields for dexterous grasping.',
    paper: 'https://arxiv.org/abs/2611.08578',
    code: 'https://github.com/circle-group/HaNDF',
    featured: true
  },
  {
    title: 'Generalization at the Edge of Stability',
    topic: L,
    venue: 'NeurIPS 2026',
    url: '/research/GATES/',
    image: '/images/publication_preview/tuci2026generalization.jpg',
    description: 'How gradient descent dynamics at the edge of stability shape generalization.',
    paper: 'https://arxiv.org/abs/2604.19740',
    featured: true
  },
  {
    title: 'Higher-Order Molecular Grammars',
    topic: S,
    venue: 'arXiv 2026',
    url: '/research/HGR-page/',
    image: '/research/HGR-page/fig/hgr-overview.webp',
    description: 'Chemical motif grammars for generative and foundation models in chemistry.',
    paper: 'https://arxiv.org/abs/2610.02186',
    featured: true
  },
  {
    title: 'DexNDF',
    topic: R,
    venue: 'arXiv 2026',
    url: '/research/DexNDF/',
    image: '/research/DexNDF/assets/figures/torushand.webp',
    video: '/research/DexNDF/assets/videos/denoising_sharpa_1x3_smooth.mp4',
    description: 'Object-aware geometric neural distance fields on Riemannian tori for cross-embodiment dexterous robot hands.',
    paper: 'https://arxiv.org/abs/2612.06306'
  },
  {
    title: 'SAMoR',
    topic: V,
    venue: 'NeurIPS 2026',
    url: '/research/SaMoR/',
    image: '/images/publication_preview/zhang2026samor.jpg',
    video: '/research/SaMoR/supplementary_material/composition/composed_lbs.mp4',
    description: 'Motion modeling and retargeting across articulated objects of arbitrary skeleton and topology.',
    paper: 'https://arxiv.org/abs/2607.02148'
  },
  {
    title: 'Geometric NDFs for Human Motion (NRMF)',
    topic: V,
    venue: 'CVPR 2026',
    award: 'Highlight',
    url: '/research/NRMF/',
    image: '/images/publication_preview/yu2026geometric.jpg',
    video: '/research/NRMF/static/videos/generation.mp4',
    description: 'Geometric neural distance fields on articulated pose manifolds for human motion priors.',
    paper: 'https://arxiv.org/abs/2509.09667',
    code: 'https://github.com/ZhengdiYu/NRMF'
  },
  {
    title: 'Collapsed Effective Operators',
    topic: T,
    venue: 'ICML 2026',
    url: '/research/CollapsedEffectiveOperators/',
    image: '/images/publication_preview/krahn2026collapsed.jpg',
    description: 'Condensing higher-order simplicial and cellular topology into a vertex-level spectral operator.',
    paper: 'https://arxiv.org/abs/2606.23517',
    code: 'https://github.com/mk2510/CollapsedEffectiveOperators'
  },
  {
    title: 'Adversarial Feature Superposition',
    topic: L,
    venue: 'ICML 2026',
    url: '/research/AdversarialSuperposition/',
    image: '/images/publication_preview/stevinson2026adversarial.jpg',
    description: 'How interference between features in superposition produces adversarial vulnerability.',
    paper: 'https://icml.cc/virtual/2026/poster/62594',
    code: 'https://github.com/Stevinson/adversarial-mechinterp'
  },
  {
    title: 'Intrinsic Riemannian Mappings',
    topic: T,
    venue: 'ECCV 2026',
    url: '/research/LearningRiemannianGeometry/',
    image: '/images/publication_preview/pang2026learning.jpg',
    description: 'Geometry-aware embedding fields for intrinsic Riemannian mappings between curved surfaces.',
    paper: '/research/LearningRiemannianGeometry/paper.pdf'
  },
  {
    title: 'Differentiable Straightest Geodesics',
    topic: T,
    venue: 'CVPR 2026',
    url: '/research/DSG/',
    image: '/images/publication_preview/verninas2026DSG.jpg',
    description: 'Parallelised differentiable geodesic tracing and transport on triangular 3D meshes.',
    paper: 'https://arxiv.org/abs/2603.15780',
    code: 'https://github.com/circle-group/DiGeo'
  },
  {
    title: 'PoseD-Flow',
    topic: V,
    venue: 'CVPR 2026',
    award: 'Highlight',
    url: '/research/PoseD-Flow/',
    image: '/images/publication_preview/nadar2026PoseDFlow.jpg',
    description: 'Guided flow matching on human pose manifolds for completion, IK, and generation.',
    paper: 'https://openaccess.thecvf.com/content/CVPR2026/html/Nadar_PoseD-Flow_Versatile_and_Guided_Flow_Matching_Model_of_Human_Pose_CVPR_2026_paper.html'
  },
  {
    title: 'Complex Schrödinger Bridges',
    topic: L,
    venue: 'NeurIPS 2026',
    url: '/research/CSB/',
    image: '/images/publication_preview/han2026complex.jpg',
    video: '/research/CSB/static/vid/moons_cld.mp4',
    description: 'Complex-valued Schrödinger bridge dynamics for generative modeling.',
    paper: 'https://arxiv.org/abs/2611.17746'
  },
  {
    title: 'COMPOSE',
    topic: V,
    venue: 'NeurIPS 2026',
    url: 'https://wngtn.github.io/COMPOSE/',
    image: '/images/publication_preview/wang2026COMPOSE.jpg',
    description: 'Hypergraph cover optimization for multi-view 3D human pose estimation.',
    paper: 'https://arxiv.org/abs/2601.09698'
  },
  {
    title: 'HOG-Diff',
    topic: S,
    venue: 'ICLR 2026',
    url: '/research/hog-diff/',
    image: '/images/publication_preview/huang2026hog.jpg',
    description: 'Higher-order cell-complex guided diffusion for molecular and graph generation.',
    paper: 'https://arxiv.org/abs/2502.04308',
    code: 'https://github.com/Yiminghh/HOG-Diff'
  },
  {
    title: 'Neural Tilting for Lévy SDEs',
    topic: L,
    venue: 'Project',
    url: '/research/NeuralTilting/',
    image: '/research/NeuralTilting/static/images/NeuralTilting.png',
    description: 'Variational inference and stochastic control for SDEs driven by Lévy processes.'
  },
  {
    title: 'Paradifferential Neural Operators',
    topic: S,
    venue: 'arXiv 2026',
    url: '/research/ParaNO/',
    image: '/images/publication_preview/sanchez2026parano.jpg',
    description: 'Bony paraproduct decompositions for learning multiscale frequency interactions in non-linear PDEs.',
    paper: 'https://arxiv.org/html/2612.19029',
    code: 'https://github.com/danidss/ParaNO'
  },
  {
    title: 'TopoOR',
    topic: S,
    venue: 'MICCAI 2026',
    award: 'Young Scientist Award',
    url: 'https://wngtn.github.io/TopoOR/',
    image: '/images/publication_preview/wang2026TopoOR.jpg',
    description: 'Unified higher-order topological scene representation for the operating room.',
    paper: 'https://arxiv.org/abs/2603.09466'
  },
  {
    title: 'Quantum-Enhanced Computer Vision',
    topic: Q,
    venue: 'arXiv 2026',
    url: 'https://quantumcomputervision.github.io/',
    image: '/images/publication_preview/meli2026quantum.jpg',
    description: 'Quantum annealing and interference algorithms for synchronization and visual computing.',
    paper: 'https://arxiv.org/abs/2510.07317'
  },
  {
    title: 'Dyn-HaMR',
    topic: V,
    venue: 'CVPR 2025',
    award: 'Highlight',
    url: 'https://dyn-hamr.github.io/',
    image: '/images/publication_preview/yu2025dyn.jpg',
    description: 'Recovering 4D interacting hand motion from a moving monocular camera.',
    paper: 'https://arxiv.org/abs/2412.12861',
    code: 'https://github.com/ZhengdiYu/Dyn-HaMR'
  }
];

function renderItem(p) {
  const ext = p.url.startsWith('http') ? ' target="_blank" rel="noopener"' : '';
  const metaParts = [];
  metaParts.push(`<span class="venue-text">${p.venue}</span>${p.award ? ` <span class="award-text">(${p.award})</span>` : ''}`);
  metaParts.push(`<a href="${p.url}"${ext}>project page</a>`);
  if (p.paper) {
    const pExt = p.paper.startsWith('http') ? ' target="_blank" rel="noopener"' : '';
    metaParts.push(`<a href="${p.paper}"${pExt}>paper</a>`);
  }
  if (p.code) {
    metaParts.push(`<a href="${p.code}" target="_blank" rel="noopener">code</a>`);
  }
  if (p.extra) {
    metaParts.push(`<a href="${p.extra.href}">${p.extra.label}</a>`);
  }

  return `
    <article class="project-item"${p.video ? ` data-video="${p.video}"` : ''}>
      <a class="project-thumb${p.cover ? ' cover' : ''}" href="${p.url}"${ext} tabindex="-1" aria-hidden="true">
        <img loading="lazy" src="${p.image}" alt="" width="480" height="300">
      </a>
      <h3><a href="${p.url}"${ext}>${p.title}</a></h3>
      <p class="project-desc">${p.description}</p>
      <p class="project-meta-line">${metaParts.join(' &nbsp;|&nbsp; ')}</p>
    </article>`;
}

function wireVideos(container) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const item of container.querySelectorAll('.project-item[data-video]')) {
    let video = null;
    item.addEventListener('pointerenter', () => {
      if (!video) {
        video = document.createElement('video');
        video.src = item.dataset.video;
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.setAttribute('aria-hidden', 'true');
        item.querySelector('.project-thumb').append(video);
      }
      video.play().then(() => item.classList.add('playing')).catch(() => {});
    });
    item.addEventListener('pointerleave', () => {
      item.classList.remove('playing');
      if (video) video.pause();
    });
  }
}

// Homepage group photo switcher
const stageImg = document.getElementById('gallery-main-img');
const stageCap = document.getElementById('gallery-caption');
const thumbsWrap = document.getElementById('gallery-thumbs');
if (stageImg && thumbsWrap) {
  thumbsWrap.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-src]');
    if (!btn) return;
    stageImg.src = btn.dataset.src;
    stageImg.alt = btn.dataset.caption;
    if (stageCap) stageCap.textContent = btn.dataset.caption;
    for (const b of thumbsWrap.children) b.setAttribute('aria-pressed', String(b === btn));
  });
}

// Project grid rendering
const grid = document.getElementById('projects');
if (grid) {
  if (grid.hasAttribute('data-featured')) {
    grid.innerHTML = PROJECTS.filter((p) => p.featured).slice(0, 6).map(renderItem).join('');
    wireVideos(grid);
  } else {
    const filterWrap = document.getElementById('project-filters');
    const topics = ['All', V, R, T, L, S, Q];
    let selected = new URLSearchParams(location.search).get('topic') || 'All';
    if (!topics.includes(selected)) selected = 'All';

    if (filterWrap) {
      filterWrap.innerHTML = topics.map((t) =>
        `<button type="button" aria-pressed="${t === selected}">${t}</button>`
      ).join('');
    }

    const update = (syncUrl = false) => {
      const list = PROJECTS.filter((p) => selected === 'All' || p.topic === selected);
      grid.innerHTML = list.map(renderItem).join('');
      wireVideos(grid);
      if (syncUrl && ['http:', 'https:'].includes(location.protocol)) {
        const q = selected === 'All' ? '' : `?topic=${encodeURIComponent(selected)}`;
        history.replaceState(null, '', location.pathname + q + location.hash);
      }
    };

    filterWrap?.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      selected = btn.textContent;
      for (const b of filterWrap.children) b.setAttribute('aria-pressed', String(b === btn));
      update(true);
    });

    update(false);
  }
}
