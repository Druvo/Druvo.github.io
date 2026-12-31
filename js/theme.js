// Runs in <head> so the page is never painted in the wrong theme.
(function () {
  const root = document.documentElement;
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const saved = () => { try { return localStorage.getItem('theme'); } catch { return null; } };
  function apply(theme) {
    root.dataset.theme = theme;
    const button = document.querySelector('.theme');
    if (button) {
      button.textContent = theme === 'dark' ? 'Light' : 'Dark';
      button.setAttribute('aria-label', `Switch to ${button.textContent.toLowerCase()} mode`);
    }
  }
  apply(saved() || (system.matches ? 'dark' : 'light'));
  system.addEventListener('change', () => { if (!saved()) apply(system.matches ? 'dark' : 'light'); });
  document.addEventListener('DOMContentLoaded', () => {
    apply(root.dataset.theme);
    document.querySelector('.theme')?.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('theme', next); } catch { /* private mode: lasts for this page */ }
      apply(next);
    });
  });
})();
