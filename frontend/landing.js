const steps = document.querySelectorAll('[data-step]');
steps.forEach(btn => {
  btn.onclick = () => {
    steps.forEach(step => step.setAttribute('aria-pressed', String(btn === step)));
    document.querySelectorAll('[data-view]').forEach(panel => panel.hidden = panel.dataset.view !== btn.dataset.step);
  };
});
// One selection drives the illustration, guided example and plan hand-off.
const examples = {
  cut: { kcal:2150, weekly:'−0.23', title:'Up today, down overall',
    detail:'Your weight rose slightly today, but the two-week trend is still falling.',
    line:'M2 11L18 6 34 19 50 15 66 27 82 21 98 33 114 29 130 41 146 34 162 42 178 39 194 51 210 46',
    fit:'M2 7 210 52', y:46, direction:'falling' },
  maintain: { kcal:2400, weekly:'0.0', title:'Holding steady',
    detail:'Your weight rose slightly today. Over the past two weeks it has stayed close to the same level.',
    line:'M2 30L18 16 34 26 50 15 66 33 82 22 98 34 114 27 130 42 146 29 162 24 178 34 194 36 210 30',
    fit:'M2 28 210 28', y:30, direction:'steady' },
  bulk: { kcal:2650, weekly:'+0.23', title:'Down today, up overall',
    detail:'Your weight dipped today, but the two-week trend is rising. Weight alone cannot tell you how much is muscle.',
    line:'M2 46L18 53 34 42 50 48 66 35 82 40 98 26 114 33 130 18 146 25 162 17 178 23 194 6 210 12',
    fit:'M2 50 210 9', y:12, direction:'rising' }
};
const goals = document.querySelectorAll('[data-goal]');
const demo = document.querySelector('[data-view="trend"]');
function chooseGoal(mode) {
  const entry = examples[mode];
  goals.forEach(goal => goal.setAttribute('aria-pressed',String(goal.dataset.goal === mode)));
  document.querySelectorAll('[data-start]').forEach(link => {
    link.dataset.selected = mode;
    link.href = 'bmr.html?goal=' + mode;
    link.querySelector('span').textContent = BB.planned() ? 'Review my plan' : 'Get my free plan';
  });
  document.querySelector('.metric').firstChild.nodeValue = mode === 'maintain' ? 'Steady ' : entry.weekly + ' ';
  document.querySelector('.metric span').textContent = mode === 'maintain' ? '' : 'kg / week';
  const chart = document.querySelector('.sample svg');
  chart.setAttribute('aria-label','Example of a ' + entry.direction + ' weight trend');
  const paths = chart.querySelectorAll('path');
  paths[0].setAttribute('d',entry.line+'V60H2Z');
  paths[1].setAttribute('d',entry.line);
  paths[2].setAttribute('d',entry.fit);
  chart.querySelectorAll('circle').forEach(dot => dot.setAttribute('cy',entry.y));
  document.getElementById('target').textContent = entry.kcal.toLocaleString('en-GB');
  document.getElementById('difference').textContent = entry.kcal === 2400 ? 'At estimated maintenance.' :
      '250 kcal ' + (entry.kcal < 2400 ? 'below' : 'above') + ' estimated maintenance.';
  demo.querySelector('h3').textContent = entry.title;
  demo.querySelector('.bubble').textContent = mode === 'bulk' ? 'Yesterday 78.3 kg → Today 78.1 kg' : 'Yesterday 78.1 kg → Today 78.3 kg';
  demo.querySelector('.demoNumber').firstChild.nodeValue = entry.weekly + ' ';
  demo.querySelector('p:last-child').textContent = entry.detail;
}
goals.forEach(btn => btn.onclick = () => chooseGoal(btn.dataset.goal));
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  const install = document.getElementById('install');
  install.hidden = false;
  install.onclick = () => { e.prompt(); install.hidden = true; };
});
