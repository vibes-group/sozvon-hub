// Apply saved appearance before first paint; see src/utils/palette.ts and motion.ts.
// External file (not inline in index.html) so strict CSP `script-src 'self'` allows it.
try {
  var p = localStorage.getItem('sozvon-hub.palette');
  if (p && p !== 'dusk') document.documentElement.dataset.palette = p;
  var m = localStorage.getItem('sozvon-hub.motion');
  if (m === 'off' || (!m && matchMedia('(prefers-reduced-motion: reduce)').matches))
    document.documentElement.dataset.motion = 'off';
} catch (e) {}
