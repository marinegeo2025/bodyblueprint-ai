(() => {
  const el = id => document.getElementById(id);
  const get = key => localStorage.getItem(key);
  const set = (key, value) => localStorage.setItem(key, value);
  const number = n => n.toLocaleString('en-GB', {maximumFractionDigits: 1});
  const input = el('mealInput');
  const submit = el('addMealButton');
  let busy = false;

  function list(key) {
    const value = JSON.parse(get(key) || '[]');
    if (!Array.isArray(value)) throw new Error('Invalid log');
    return value;
  }

  function plan() {
    const valid = get('energyVersion') === '2' && Number(get('targetCalories')) > 0;
    const goal = valid ? get('goal') || 'None' : 'None';
    const activityLevel = get('activity') || 'moderate';
    const weight = Number(get('weight'));
    let multiplier = /Cut|Bulk/.test(goal) ? 1.6 : 1.2;
    if (['high', 'veryHigh'].includes(activityLevel)) multiplier = 1.7;
    if (valid && weight > 0) set('targetProtein', Math.round(weight * multiplier));
    else localStorage.removeItem('targetProtein');
    return {
      goal, activityLevel,
      targetCalories: valid ? Number(get('targetCalories')) : null,
      tdee: valid ? Number(get('tdee')) : null,
      goalSince: valid ? get('goalSince') : null
    };
  }

  function status(message, error = false) {
    el('mealStatus').hidden = !message;
    el('mealStatus').textContent = message;
    el('mealStatus').classList.toggle('danger', error);
  }

  function access() {
    const unlocked = BB.unlocked(), left = BB.left();
    el('mealCost').textContent = unlocked ? 'Full access' :
      left ? '1 AI use · ' + left + ' of 50 left' : 'All 50 free AI uses used';
    el('mealAccess').hidden = unlocked;
    submit.disabled = busy || (!unlocked && !left);
    submit.textContent = busy ? 'Analysing meal…' :
      submit.disabled ? 'Free AI uses finished' : 'Analyse & log meal';
    input.readOnly = busy;
    el('resetDataButton').disabled = busy;
    el('mealList').querySelectorAll('button').forEach(button => button.disabled = busy);
  }

  function writeLog(meals, summary) {
    if (meals.length) set('mealHistory', JSON.stringify(meals));
    else localStorage.removeItem('mealHistory');
    if (summary) set('dailySummary', summary);
    else localStorage.removeItem('dailySummary');
    render();
  }

  function render() {
    const meals = list('mealHistory');
    const current = plan();
    const protein = Number(get('targetProtein'));
    const calories = current.targetCalories;
    const total = key => meals.reduce((sum, row) => sum + (Number(row[key]) || 0), 0);
    const kcal = total('calories'), grams = total('protein');
    for (const [key, value] of [['totalCalories', kcal], ['totalProtein', grams]]) {
      el(key).textContent = number(value);
      if (meals.length) set(key, value);
      else localStorage.removeItem(key);
    }
    el('calorieCaption').textContent = calories ? 'of ' + number(calories) + ' kcal' : 'kcal';
    el('proteinCaption').textContent = protein ? 'of ' + number(protein) + ' g' : 'grams';
    el('goalDisplay').textContent = calories ? current.goal : 'No daily target yet';
    el('fuelPlan').textContent = calories ? 'Edit my targets' : 'Set my targets';
    el('calorieProgress').style.width = (calories ? Math.min(100, kcal * 100 / calories) : 0) + '%';
    el('proteinProgress').style.width = (protein ? Math.min(100, grams * 100 / protein) : 0) + '%';
    el('mealList').textContent = '';
    el('mealList').hidden = !meals.length;
    el('mealEmpty').hidden = Boolean(meals.length);
    el('resetDataButton').hidden = el('resetTip').hidden = !meals.length;
    meals.forEach((meal, index) => {
      const li = document.createElement('li');
      const info = document.createElement('div');
      const macros = document.createElement('p');
      info.textContent = meal.name;
      macros.className = 'small muted';
      macros.textContent = number(Number(meal.calories)) + ' kcal · ' +
        number(Number(meal.protein)) + ' g protein';
      info.append(macros);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + meal.name);
      remove.onclick = () => {
        if (busy || !confirm('Remove this meal and refresh your totals?')) return;
        if (JSON.stringify(list('mealHistory')) !== JSON.stringify(meals)) return render();
        writeLog(meals.filter((_, i) => i !== index));
        status('Meal removed. Your totals are up to date.');
      };
      li.append(info, remove);
      el('mealList').append(li);
    });
    const summary = get('dailySummary');
    el('feedbackSection').hidden = !meals.length || !summary;
    el('dailySummary').textContent = summary || '';
    access();
  }

  el('resetDataButton').onclick = () => {
    if (busy || !confirm('Clear the meal log, totals and summary? Your targets and weigh-ins will stay.')) return;
    writeLog([]);
    status('Ready for a new day.');
  };

  el('mealForm').onsubmit = async event => {
    event.preventDefault();
    const meal = input.value.trim();
    if (!meal) return status('Add a short meal description first.', true);
    if (busy || (!BB.unlocked() && !BB.left())) return access();
    busy = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);
    try {
      const previousMeals = list('mealHistory');
      const context = {
        meal, previousMeals, ...plan(), totalProtein: Number(get('totalProtein')) || 0,
        weightData: list('weightData').map(({date, weightKg}) => ({date, weightKg}))
      };
      if (!BB.unlocked()) set('apiUsage', (Number(get('apiUsage')) || 0) + 1);
      BB.refresh();
      access();
      status('');
      const response = await fetch('https://bodyblueprint-ai.onrender.com/api/analyze-meal', {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        signal: controller.signal, body: JSON.stringify(context)
      });
      if (!response.ok) throw new Error('Analysis unavailable');
      const result = await response.json();
      if (result.error || ![result.calories, result.protein].every(v =>
        (typeof v === 'number' || typeof v === 'string' && v.trim()) &&
        Number.isFinite(Number(v)) && Number(v) >= 0)) throw new Error('Incomplete analysis');
      if (JSON.stringify(list('mealHistory')) !== JSON.stringify(previousMeals)) {
        return status('The log changed in another tab. Check it before adding this meal again.', true);
      }
      const entry = {name: meal, calories: Number(result.calories), protein: Number(result.protein)};
      writeLog([...previousMeals, entry], result.daily_summary);
      input.value = '';
      status('Added ' + number(entry.calories) + ' kcal and ' + number(entry.protein) + ' g protein.');
    } catch {
      status('Couldn’t log this meal. Your description is still here. Check your connection before retrying.', true);
    } finally {
      clearTimeout(timeout);
      busy = false;
      access();
    }
  };
  function restore() {
    try { render(); }
    catch { status('The saved log could not be read. Check browser storage before adding meals.', true); }
  }
  window.addEventListener('storage', event => {
    if (!['totalCalories','totalProtein','targetProtein'].includes(event.key)) restore();
  });
  window.addEventListener('pageshow', restore);
  restore();
})();
