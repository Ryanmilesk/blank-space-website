(() => {
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme:light)');
  const recommended =
    !!navigator.connection?.saveData || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;
  let value = {
    theme: 'dark',
    size: 100,
    lightweight: 'auto',
    contrast: false,
    motion: false,
    sound: false,
    volume: 25,
  };
  try {
    Object.assign(value, JSON.parse(localStorage.getItem('bs-display')));
  } catch {}
  function apply(p = value) {
    root.dataset.mode = p.theme === 'system' ? (system.matches ? 'light' : 'dark') : p.theme;
    root.classList.toggle('lite', p.lightweight === 'on' || (p.lightweight === 'auto' && recommended));
    root.classList.toggle('quiet', p.motion || root.classList.contains('lite'));
    root.classList.toggle('contrast', p.contrast);
    root.style.fontSize = Math.min(150, Math.max(100, Number(p.size))) + '%';
  }
  let audio;
  function chime(hz = 440) {
    if (!value.sound || !value.volume || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      const osc = audio.createOscillator(),
        amp = audio.createGain();
      osc.frequency.value = hz;
      amp.gain.value = value.volume / 1500;
      amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.14);
      osc.connect(amp).connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + 0.15);
    } catch {}
  }
  window.appearance = {
    value,
    apply,
    recommended,
    chime,
    save(p) {
      Object.assign(value, p);
      apply();
      try {
        localStorage.setItem('bs-display', JSON.stringify(value));
      } catch {}
    },
  };
  system.addEventListener('change', () => apply());
  apply();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol))
    navigator.serviceWorker.register('./sw.js').catch(() => {});
})();
window.addEventListener('pageshow', (event) => {
  if (event.persisted && /\/(dashboard|community|profile|centre)\.html$/.test(location.pathname))
    location.reload();
});
