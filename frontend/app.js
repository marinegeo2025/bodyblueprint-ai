const BB = (() => {
  const stored = key => localStorage.getItem(key);
  const unlocked = () => stored('proUnlocked') === 'true';
  const left = () => Math.max(0, 50 - (Number(stored('apiUsage')) || 0));
  const planned = () => stored('energyVersion') === '2' && Number(stored('targetCalories')) > 0;
  function defaultProtein(kg, mode, activity) {
    const factor = ['high', 'veryHigh'].includes(activity) ? 1.7 : mode === 'maintain' ? 1.2 : 1.6;
    return Math.round(Number(kg) * factor);
  }
  function protein() {
    if (!planned()) return null;
    const override = Number(stored('proteinOverride'));
    if (Number.isFinite(override) && override > 0) return override;
    const mode = /^Cut/.test(stored('goal')) ? 'cut' : /^Bulk/.test(stored('goal')) ? 'bulk' : 'maintain';
    return defaultProtein(stored('weight'),mode,stored('activity')) || null;
  }
  const date = () => {
    const d = new Date();
    return new Date(d - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
  };
  function refresh() {
    document.querySelectorAll('[data-usage]').forEach(el => {
      el.textContent = unlocked() ? 'Full access' : left() + ' AI uses left';
    });
    document.querySelectorAll('[data-free]').forEach(el => el.hidden = unlocked());
    document.querySelectorAll('[data-paid]').forEach(el => el.hidden = !unlocked());
    document.querySelectorAll('[data-start]').forEach(el => {
      if (planned() && !el.hasAttribute('data-selected')) {
        el.href = 'today.html';
        el.querySelector('span').textContent = 'View my day';
      }
    });
  }
  window.addEventListener('pageshow',refresh);
  window.addEventListener('storage',refresh);
  document.addEventListener('DOMContentLoaded', () => {
    refresh();
    const toggle = document.getElementById('menuButton');
    if (toggle) {
      const menu = document.getElementById('menu');
      function show(open) {
        menu.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      }
      toggle.onclick = () => show(menu.hidden);
      document.addEventListener('click',e => { if(!toggle.contains(e.target)) show(false); });
      document.addEventListener('keydown',e => {
        if(e.key === 'Escape' && !menu.hidden) { show(false); toggle.focus(); }
      });
    }
  });
  return { unlocked, left, planned, refresh, date, defaultProtein, protein };
})();
window.BB = BB;
// Cache only the public app shell. Tracking data stays in the browser's local storage.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('service-worker.js').catch(() => {
      // The online tracker also works in browsers that block service workers.
    });
  });
}
