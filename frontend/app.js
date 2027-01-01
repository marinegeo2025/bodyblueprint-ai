const BB = (() => {
  const stored = key => localStorage.getItem(key);
  const unlocked = () => stored('proUnlocked') === 'true';
  const left = () => Math.max(0, 50 - (Number(stored('apiUsage')) || 0));
  const planned = () => stored('energyVersion') === '2' && Number(stored('targetCalories')) > 0;
  const date = () => {
    const d = new Date();
    return new Date(d - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
  };
  function refresh() {
    document.querySelectorAll('[data-usage]').forEach(el => {
      el.textContent = unlocked() ? 'Full access' : left() + ' free AI uses left';
    });
    document.querySelectorAll('[data-free]').forEach(el => el.hidden = unlocked());
    document.querySelectorAll('[data-paid]').forEach(el => el.hidden = !unlocked());
    document.querySelectorAll('[data-start]').forEach(el => {
      if (planned()) {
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
  return { unlocked, left, planned, refresh, date };
})();
window.BB = BB;
