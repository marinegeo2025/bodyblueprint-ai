(() => {
  const byId = id => document.getElementById(id);
  const read = key => localStorage.getItem(key);
  const number = value => value.toLocaleString('en-GB', {maximumFractionDigits:1});
  function list(key) {
    try { const rows = JSON.parse(read(key)); return Array.isArray(rows) ? rows.filter(w => w && w.date) : []; } catch { return []; }
  }
  function render() {
    const planned = BB.planned();
    const target = Number(read('targetCalories'));
    let meals = [];
    try {
      meals = MealLog.today();
      byId('reviewOlder').hidden = !MealLog.undated().length;
    } catch {
      byId('reviewOlder').hidden = false;
      byId('reviewOlder').textContent = 'Could not read saved food. Review your meals.';
    }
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
    byId('used').textContent = number(kcal) + ' kcal logged';
    byId('proteinTarget').textContent = BB.protein() ? number(BB.protein()) + ' g protein' : 'Protein';
    byId('proteinUsed').textContent = number(sum('protein')) + ' g logged';
    byId('ringFill').setAttribute('stroke-dasharray',Math.min(100,kcal/target*100) + ' 100');
    const next = byId('next');
    const [href,label] = !meals.length ? ['meals.html','Log my first meal'] :
      !logged ? ['weight.html','Log today’s weight'] : ['meals.html','Add another meal'];
    next.href = href;
    next.querySelector('span').textContent = label;
  }
  window.addEventListener('pageshow', render);
  window.addEventListener('meal-log-change',render);
  window.addEventListener('storage',render);
  render();
})();
