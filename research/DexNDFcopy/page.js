const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const demos = document.querySelectorAll("video[data-motion-preview]");
const previews = new Map();

function mayAnimate(video) {
  const fold = video.closest("details");
  return !reducedMotion.matches && (!fold || fold.open);
}

function removePreview(video) {
  previews.get(video)?.remove();
  previews.delete(video);
  video.hidden = false;
}

function showPreview(video) {
  if (!mayAnimate(video) || !video.paused || previews.has(video)) return;
  const image = new Image();
  const title =
    video.getAttribute("aria-label") ||
    document.getElementById(video.getAttribute("aria-labelledby"))?.textContent ||
    "demonstration";
  previews.set(video, image);
  image.className = "motion-preview";
  image.alt = title;
  image.tabIndex = 0;
  image.setAttribute("role", "button");
  image.setAttribute("aria-label", "Pause animation: " + title);
  image.hidden = true;
  image.width = video.width;
  image.height = video.height;
  video.after(image);
  image.addEventListener("load", () => {
    if (previews.get(video) !== image || !mayAnimate(video)) return;
    observer.unobserve(video);
    video.hidden = true;
    image.hidden = false;
  }, { once: true });
  image.addEventListener("error", () => removePreview(video), { once: true });

  let paused = false;
  function toggle() {
    paused = !paused;
    image.src = paused ? video.poster : video.dataset.motionPreview;
    image.setAttribute("aria-label", (paused ? "Resume animation: " : "Pause animation: ") + title);
  }
  image.addEventListener("click", toggle);
  image.addEventListener("keydown", event => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      toggle();
    }
  });
  image.src = video.dataset.motionPreview;
}

const observer = new IntersectionObserver(entries => {
  for (const { target: video, isIntersecting } of entries) {
    if (!isIntersecting || !mayAnimate(video)) continue;
    video.autoplay = true;
    video.play().catch(error => {
      if (error.name === "NotAllowedError" || error.name === "NotSupportedError") showPreview(video);
    });
  }
});

function update(video) {
  if (mayAnimate(video)) {
    observer.observe(video);
  } else {
    observer.unobserve(video);
    removePreview(video);
    video.autoplay = false;
    video.pause();
  }
}

for (const video of demos) {
  video.defaultMuted = true;
  video.muted = true;
  video.addEventListener("playing", () => {
    observer.unobserve(video);
    if (previews.has(video)) removePreview(video);
  });
  update(video);
}

document.querySelectorAll("#applications details").forEach(fold => {
  fold.addEventListener("toggle", () => fold.querySelectorAll("video").forEach(update));
});
reducedMotion.addEventListener("change", () => demos.forEach(update));

// Copy BibTeX button (works across HTTPS, HTTP, and file://)
const copyBtn = document.getElementById("copy-bib");
const bibEl = document.getElementById("bib");
if (copyBtn && bibEl) {
  copyBtn.addEventListener("click", async () => {
    const text = bibEl.textContent.trim();
    let ok = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand("copy"); } catch { ok = false; }
      ta.remove();
    }
    const label = copyBtn.querySelector("span");
    if (ok && label) {
      const orig = label.textContent;
      label.textContent = "Copied";
      setTimeout(() => { label.textContent = orig; }, 1800);
    }
  });
}
