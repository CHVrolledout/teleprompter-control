// Keep the screen from dimming/locking while the app is in use — no need to change Auto-Lock.
//
// Two layers, because neither works everywhere on its own:
//  1. The Screen Wake Lock API (Safari 16.4+, Chrome). It's dropped by the browser whenever
//     the page is hidden, so we take it again when the page comes back.
//  2. A tiny, silent, invisible looping video. iPhone/iPad and Android treat a playing
//     video like "watching something" and stay awake. This covers older iPads and
//     home-screen web apps where the Wake Lock API exists but doesn't work.
//
// enable() must be called from a tap (browsers only allow video playback after a user gesture).

export function createWakeKeeper() {
  let want = false;
  let lock = null;
  let video = null;

  async function takeLock() {
    if (!want || lock || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch { lock = null; }
  }

  function playVideo() {
    if (!video) {
      video = document.createElement('video');
      video.setAttribute('playsinline', '');
      video.setAttribute('muted', '');
      video.muted = true;
      video.loop = true;
      video.disableRemotePlayback = true;
      video.setAttribute('aria-hidden', 'true');
      Object.assign(video.style, {
        position: 'fixed', left: '0', top: '0', width: '1px', height: '1px',
        opacity: '0.01', pointerEvents: 'none', zIndex: '-1',
      });
      for (const [src, type] of [['keepawake.webm', 'video/webm'], ['keepawake.mp4', 'video/mp4']]) {
        const s = document.createElement('source');
        s.src = new URL(src, import.meta.url).href;
        s.type = type;
        video.appendChild(s);
      }
      document.body.appendChild(video);
    }
    if (video.paused) video.play().catch(() => {});
  }

  document.addEventListener('visibilitychange', () => {
    if (want && document.visibilityState === 'visible') { takeLock(); playVideo(); }
  });

  return {
    enable() { want = true; takeLock(); playVideo(); },
    disable() {
      want = false;
      lock?.release().catch(() => {});
      lock = null;
      video?.pause();
    },
    get on() { return want; },
    status: () => ({ want, lock: !!lock, video: !!video && !video.paused }),
  };
}
