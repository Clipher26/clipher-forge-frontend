// Screenshot deterrents for Clipher Forge.
//
// NOTE: A web page cannot fully prevent OS-level screenshots (Print Screen,
// mobile power+volume buttons, camera photos of the screen, etc.). These are
// deterrents: block the Print Screen key, disable right-click/text selection,
// and blur the UI whenever the tab or window loses focus so content is not
// legible while someone switches away to capture it.

export function enableScreenshotProtection() {
  // Block Print Screen key.
  document.addEventListener(
    'keydown',
    (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || e.key === 'Snapshot') {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    { capture: true, passive: false }
  );

  // Disable right-click context menu.
  document.addEventListener(
    'contextmenu',
    (e: Event) => {
      e.preventDefault();
    },
    { capture: true, passive: false }
  );

  // Full-page blur overlay shown when the tab/window loses focus.
  const overlay = document.createElement('div');
  overlay.id = 'cf-screenshot-overlay';
  overlay.style.cssText =
    'position:fixed;inset:0;z-index:2147483647;' +
    'backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);' +
    'background:rgba(10, 10, 12, 0.45);pointer-events:none;display:none;';
  document.body.appendChild(overlay);

  const setBlurred = (blurred: boolean) => {
    overlay.style.display = blurred ? 'block' : 'none';
    document.body.style.userSelect = blurred ? 'none' : '';
  };

  document.addEventListener('visibilitychange', () => {
    setBlurred(!!document.hidden);
  });
  window.addEventListener('blur', () => setBlurred(true));
  window.addEventListener('focus', () => setBlurred(false));

  // Initial state.
  setBlurred(!!document.hidden);
}
