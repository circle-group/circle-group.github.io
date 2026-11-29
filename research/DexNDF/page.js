const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const videos = document.querySelectorAll("#applications video");

function isExpanded(video) {
  const group = video.closest("details");
  return !group || group.open;
}

// Start each clip once it comes into view. Scrolling leaves playback controls alone.
const observer = new IntersectionObserver(entries => {
  for (const { target: video, isIntersecting } of entries) {
    if (!isIntersecting || motion.matches || !isExpanded(video)) continue;
    observer.unobserve(video);
    video.play().catch(() => {
      // The native play button remains available if the browser blocks autoplay.
    });
  }
}, { rootMargin: "100px" });

function updatePlayback(video) {
  if (motion.matches || !isExpanded(video)) {
    observer.unobserve(video);
    video.pause();
  } else {
    observer.observe(video);
  }
}

for (const video of videos) {
  video.loop = true;
  updatePlayback(video);
}
document.querySelectorAll("details.more-videos").forEach(group => {
  group.addEventListener("toggle", () => {
    group.querySelectorAll("video").forEach(updatePlayback);
  });
});
motion.addEventListener("change", () => videos.forEach(updatePlayback));
