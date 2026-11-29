const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

for (const panel of document.querySelectorAll("#applications .application-box")) {
  const videos = Array.from(panel.querySelectorAll("video"));
  if (!videos.length) continue;

  const playButton = document.createElement("button");
  playButton.type = "button";
  playButton.className = "button";
  playButton.textContent = "Play demos";
  playButton.hidden = true;
  panel.querySelector("h3").after(playButton);
  let optedIn = false;
  const blocked = new Set();

  function isOpen(video) {
    const group = video.closest("details");
    return !group || group.open;
  }

  function updateButton() {
    playButton.hidden = !(motion.matches && !optedIn) && blocked.size === 0;
  }

  function start(video) {
    video.autoplay = true;
    video.play().catch(error => {
      if (error.name === "NotAllowedError" && isOpen(video)) {
        blocked.add(video);
        updateButton();
      }
    });
  }

  const observer = new IntersectionObserver(entries => {
    for (const {target: video, isIntersecting} of entries) {
      if (isIntersecting && isOpen(video) && (!motion.matches || optedIn)) start(video);
    }
  });

  function prepare(video) {
    if (!isOpen(video) || (motion.matches && !optedIn)) {
      observer.unobserve(video);
      video.autoplay = false;
      video.pause();
      blocked.delete(video);
    } else {
      observer.observe(video);
    }
    updateButton();
  }

  for (const video of videos) {
    video.defaultMuted = true;
    video.muted = true;
    video.addEventListener("playing", () => {
      // Once playing, leave subsequent pauses to the visitor.
      observer.unobserve(video);
      blocked.delete(video);
      updateButton();
    });
    prepare(video);
  }

  playButton.addEventListener("click", () => {
    optedIn = true;
    for (const video of videos.filter(isOpen)) start(video);
    updateButton();
  });

  panel.querySelectorAll("details").forEach(group => {
    group.addEventListener("toggle", () => group.querySelectorAll("video").forEach(prepare));
  });
  motion.addEventListener("change", () => {
    optedIn = false;
    videos.forEach(prepare);
  });
}
