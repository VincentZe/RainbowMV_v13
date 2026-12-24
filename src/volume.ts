export function setupVolume(audio: HTMLAudioElement) {
  const controls = document.getElementById('volume')!;
  const button = document.getElementById('volume-button')!;
  const panel = document.getElementById('volume-panel')!;
  const slider = document.getElementById('volume-slider') as HTMLInputElement;
  const value = document.getElementById('volume-value')!;
  const mute = document.getElementById('mute')!;
  const hint = document.getElementById('volume-hint')!;
  const storageKey = 'rainbow-factory-v13.volume';
  let lastAudible = 100;
  let hintTimer: number | undefined;

  const level = () => Math.round(audio.volume * 100);
  function update() {
    const n = level();
    if (n > 0) lastAudible = n;
    slider.valueAsNumber = n;
    slider.setAttribute('aria-valuetext', n + '%');
    value.textContent = n + '%';
    button.setAttribute('aria-label', '音量设置，当前 ' + n + '%');
    button.classList.toggle('silent', n === 0);
    mute.textContent = n === 0 ? '取消静音' : '静音';
  }

  function setVolume(percent: number) {
    audio.volume = Math.min(100, Math.max(0, percent)) / 100;
    update();
    try { localStorage.setItem(storageKey, String(level())); } catch { /* Storage may be disabled. */ }
  }

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved !== null && /^([0-9]{1,2}|100)$/.test(saved)) audio.volume = Number(saved) / 100;
  } catch { /* Keep the browser default. */ }
  update();
  slider.oninput = () => setVolume(slider.valueAsNumber);
  mute.onclick = () => setVolume(level() ? 0 : lastAudible);

  function openPanel(open: boolean) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }
  button.onclick = () => openPanel(panel.hidden);
  document.addEventListener('pointerdown', e => {
    if (!controls.contains(e.target as Node)) openPanel(false);
  });
  document.addEventListener('focusin', e => {
    if (!controls.contains(e.target as Node)) openPanel(false);
  });

  return (event: KeyboardEvent) => {
    if (event.code === 'Escape' && !panel.hidden) {
      openPanel(false);
      button.focus();
      return true;
    }
    if (event.key === 'h') openPanel(false);
    if (event.code !== 'ArrowUp' && event.code !== 'ArrowDown') {
      // Let a focused range input handle horizontal arrows without seeking the film.
      return event.target === slider && (event.code === 'ArrowLeft' || event.code === 'ArrowRight');
    }
    event.preventDefault();
    setVolume(level() + (event.code === 'ArrowUp' ? 5 : -5));
    hint.textContent = '音量 ' + value.textContent;
    hint.hidden = false;
    clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => { hint.hidden = true; }, 900);
    return true;
  };
}
