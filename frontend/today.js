(() => {
  const byId = id => document.getElementById(id);
  const read = key => localStorage.getItem(key);
  const number = value => value.toLocaleString('en-GB', {maximumFractionDigits:1});
  function list(key) {
    try { return JSON.parse(read(key)) || []; } catch { return []; }
  }
  function render() {
    const planned = BB.planned();
    const target = Number(read('targetCalories'));
    const meals = list('mealHistory');
    const weights = list('weightData');
    const logged = weights.some(w => w.date === BB.date());
    const sum = key => meals.reduce((n,m) => n + (Number(m[key])||0),0);
    const kcal = sum('calories');
    byId('todayDate').textContent = new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});
    byId('welcome').hidden = planned;
    byId('daily').hidden = !planned;
    byId('weighLabel').textContent = logged ? 'Logged today · View trend' :
      weights.length ? 'Add today’s weigh-in' : 'Add your first weigh-in';
    byId('mealLabel').textContent = meals.length ? number(kcal) + ' kcal · ' + number(sum('protein')) + ' g protein in log' : 'Log your first meal';
    byId('planLabel').textContent = planned ? read('goal') + ' · Edit plan' : 'Choose your goal';
    if (!planned) return;
    byId('kcal').textContent = number(target);
    byId('used').textContent = number(kcal) + ' kcal in your meal log';
    byId('ringFill').setAttribute('stroke-dasharray',Math.min(100,kcal/target*100) + ' 100');
    const next = byId('next');
    const [href,label] = !logged ? ['weight.html','Log today’s weight'] :
      !BB.left() && !BB.unlocked() ? ['unlock.html','See access options'] :
      meals.length ? ['meals.html','Review meal log'] : ['meals.html','Add a meal'];
    next.href = href;
    next.querySelector('span').textContent = label;
  }
  window.addEventListener('pageshow', render);
  window.addEventListener('storage',render);
  render();
})();
