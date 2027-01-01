const steps = document.querySelectorAll('[data-step]');
steps.forEach(btn => {
  btn.onclick = () => {
    steps.forEach(step => step.setAttribute('aria-pressed', String(btn === step)));
    document.querySelectorAll('[data-view]').forEach(panel => panel.hidden = panel.dataset.view !== btn.dataset.step);
  };
});
const goals = document.querySelectorAll('[data-kcal]');
goals.forEach(btn => {
  btn.onclick = () => {
    goals.forEach(goal => goal.setAttribute('aria-pressed',String(btn === goal)));
    const kcal = Number(btn.dataset.kcal);
    document.getElementById('target').textContent = kcal.toLocaleString('en-GB');
    document.getElementById('difference').textContent = kcal === 2400 ? 'At estimated maintenance.' :
      '250 kcal ' + (kcal < 2400 ? 'below' : 'above') + ' estimated maintenance.';
  };
});
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  const install = document.getElementById('install');
  install.hidden = false;
  install.onclick = () => { e.prompt(); install.hidden = true; };
});
