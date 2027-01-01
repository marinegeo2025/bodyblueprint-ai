(() => {
  const el = id => document.getElementById(id);
  const get = key => localStorage.getItem(key);
  const number = n => Number(n).toLocaleString('en-GB', {maximumFractionDigits: 1});
  const label = day => new Date(day + 'T12:00:00').toLocaleDateString('en-GB',
    {weekday:'short', day:'numeric', month:'short', year:'numeric'});
  const input = el('mealInput'), submit = el('addMealButton');
  const kcalField = el('manualCalories'), proteinField = el('manualProtein');
  const examples = document.querySelectorAll('#fuel [data-example]');
  const available = () => BB.unlocked() || BB.left() > 0;
  let selected = BB.date(), today = selected;
  let manual = location.hash === '#manual' || !available(), busy = false, edit = null;

  function status(message, error = false) {
    el('mealStatus').hidden = !message;
    el('mealStatus').textContent = message;
    el('mealStatus').classList.toggle('danger', error);
  }
  function failure(error) {
    status(error.message === 'changed' ?
      'The log changed in another tab. Check the entries before trying again.' :
      'Couldn’t save your changes. Check your available browser storage.', true);
  }
  function plan() {
    const valid = BB.planned();
    return {
      goal: valid ? get('goal') || 'None' : 'None',
      activityLevel: get('activity') || 'moderate',
      targetCalories: valid ? Number(get('targetCalories')) : null,
      tdee: valid ? Number(get('tdee')) : null,
      goalSince: valid ? get('goalSince') : null
    };
  }

  function controls() {
    const unlocked = BB.unlocked(), left = BB.left();
    el('mealCost').textContent = unlocked ? 'Full access' :
      left ? '1 use per attempt · ' + left + ' of 50 left' : 'No AI uses left. Manual entry stays free.';
    el('mealAccess').hidden = unlocked;
    el('mealMode').hidden = Boolean(edit);
    el('aiMode').setAttribute('aria-pressed', String(!manual));
    el('manualMode').setAttribute('aria-pressed', String(manual));
    el('manualInfo').hidden = !manual;
    el('aiInfo').hidden = manual;
    el('moveLabel').hidden = el('moveDate').disabled = !edit;
    el('cancelMeal').hidden = !edit;
    el('entryTitle').textContent = edit ? 'Edit meal' : manual ? 'Meal name' : 'Describe your meal';
    input.setAttribute('aria-describedby', manual ? 'manualTip' : 'mealTip');
    input.placeholder = manual ? 'Chicken wrap' : '2 eggs, 1 slice of toast, 1 tsp butter';
    kcalField.disabled = proteinField.disabled = !manual;
    submit.disabled = busy || (!manual && !available());
    submit.textContent = busy ? 'Analysing meal…' : edit ? 'Save changes' : manual ?
      'Log meal' : available() ? 'Analyse & log meal' : 'Free AI uses finished';
    input.readOnly = busy;
    el('selectedDay').disabled = el('mealHistoryDates').disabled = Boolean(edit) || busy;
    for (const id of ['aiMode','manualMode','resetDataButton','assignOlder','backToToday']) {
      el(id).disabled = busy || Boolean(edit);
    }
    [...examples, ...document.querySelectorAll('#mealList button, #oldList button')]
      .forEach(button => button.disabled = busy || Boolean(edit));
  }

  function row(meals, index, date) {
    const meal = meals[index];
    const li = document.createElement('li');
    const info = document.createElement('div');
    info.className = 'meal-value';
    info.textContent = meal.name;
    const macros = document.createElement('p');
    macros.className = 'small muted';
    macros.textContent = number(meal.calories) + ' kcal · ' + number(meal.protein) + ' g protein';
    info.append(macros);
    const actions = document.createElement('div');
    actions.className = 'meal-controls';
    const modify = document.createElement('button');
    modify.textContent = date === 'undated' ? 'Choose date' : 'Edit';
    modify.type = 'button';
    modify.setAttribute('aria-label', modify.textContent + ' for ' + meal.name);
    modify.onclick = () => {
      if (busy || edit) return;
      if (input.value.trim() && !confirm('Replace your draft with this meal?')) return;
      edit = {date, index, meals, manual};
      manual = true;
      input.value = meal.name;
      kcalField.value = meal.calories;
      proteinField.value = meal.protein;
      el('moveDate').value = date === 'undated' ? '' : date;
      status('');
      controls();
      el('mealForm').scrollIntoView({block: 'start'});
      (date === 'undated' ? el('moveDate') : kcalField).focus({preventScroll: true});
    };
    actions.append(modify);
    if (date !== 'undated') {
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'delete-meal';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', 'Remove ' + meal.name);
      remove.onclick = () => {
        if (busy || edit || !confirm('Remove this meal and refresh your totals?')) return;
        try {
          MealLog.update(date, meals, {meals: meals.filter((_, i) => i !== index)});
          render();
          status('Meal removed.');
        } catch (err) { failure(err); }
      };
      actions.append(remove);
    }
    li.append(info, actions);
    return li;
  }

  function render() {
    MealLog.today();
    if (today !== BB.date()) {
      if (selected === today && !edit) selected = BB.date();
      today = BB.date();
    }
    const {meals, summary} = MealLog.day(selected);
    const old = MealLog.undated();
    el('olderMeals').hidden = !old.length;
    el('oldNotice').textContent = old.length === 1 ?
      'One saved meal has no date. Choose its day to include it in your totals.' :
      old.length + ' saved meals have no dates. Choose their days to include them in your totals.';
    el('oldList').textContent = '';
    old.forEach((meal, i) => el('oldList').append(row(old, i, 'undated')));
    const dates = MealLog.dates().filter(date => date < today);
    el('historyLabel').hidden = !dates.length;
    el('mealHistoryDates').textContent = '';
    el('mealHistoryDates').append(new Option('Choose a day', ''));
    dates.forEach(day => el('mealHistoryDates').append(new Option(label(day), day)));
    el('selectedDay').value = selected;
    el('selectedDay').max = el('oldDate').max = el('moveDate').max = today;
    el('dayLabel').textContent = selected === today ? 'Today' : 'Meal date';
    el('backToToday').hidden = selected === today;
    const current = plan(), calories = current.targetCalories;
    const protein = BB.protein ? BB.protein() : Number(get('targetProtein'));
    const total = key => meals.reduce((sum, meal) => sum + (Number(meal[key]) || 0), 0);
    const kcal = total('calories'), grams = total('protein');
    el('totalCalories').textContent = number(kcal);
    el('totalProtein').textContent = number(grams);
    el('calorieCaption').textContent = calories ? 'of ' + number(calories) + ' kcal' : 'kcal';
    el('proteinCaption').textContent = protein ? 'of ' + number(protein) + ' g' : 'grams';
    el('goalDisplay').textContent = calories ? (selected === today ? current.goal : 'Current targets') : 'No daily target yet';
    el('fuelPlan').textContent = calories ? 'Edit my targets' : 'Set my targets';
    el('calorieProgress').style.width = (calories ? Math.min(100, kcal * 100 / calories) : 0) + '%';
    el('proteinProgress').style.width = (protein ? Math.min(100, grams * 100 / protein) : 0) + '%';
    el('mealList').textContent = '';
    el('mealList').hidden = el('resetDataButton').hidden = !meals.length;
    el('mealEmpty').hidden = Boolean(meals.length);
    el('mealEmpty').textContent = selected === today ? 'Your first meal will appear here.' : 'No meals logged on this day.';
    meals.forEach((meal, index) => el('mealList').append(row(meals, index, selected)));
    el('feedbackSection').hidden = !meals.length || !summary;
    el('dailySummary').textContent = summary || '';
    controls();
  }

  function choose(day) {
    if (day && day <= BB.date() && !busy && !edit) selected = day;
    status('');
    render();
  }
  el('selectedDay').onchange = () => choose(el('selectedDay').value);
  el('mealHistoryDates').onchange = () => choose(el('mealHistoryDates').value);
  el('backToToday').onclick = () => choose(BB.date());
  el('assignOlder').onclick = () => {
    const date = el('oldDate');
    if (!date.reportValidity()) return;
    try {
      const old = MealLog.day('undated');
      if (!old.meals.length || !confirm('Save all remaining undated meals to ' + label(date.value) + '?')) return;
      MealLog.update('undated', old.meals, old, date.value);
      choose(date.value);
      status('Earlier meals saved to ' + label(selected) + '.');
    } catch (err) { failure(err); }
  };
  el('resetDataButton').onclick = () => {
    if (busy || edit) return;
    try {
      const {meals} = MealLog.day(selected);
      if (!confirm('Clear all meals and the summary for ' + label(selected) + '? Your other days will stay.')) return;
      MealLog.update(selected, meals, {meals: []});
      render();
      status('This day’s log is clear.');
    } catch (err) { failure(err); }
  };
  el('aiMode').onclick = () => { manual = false; status(''); controls(); };
  el('manualMode').onclick = () => { manual = true; status(''); controls(); };
  examples.forEach(button => button.onclick = () => {
    if (input.value.trim() && !Array.from(examples).some(item => item.dataset.example === input.value) &&
      !confirm('Replace your draft with this example?')) return;
    input.value = button.dataset.example;
    input.focus();
  });

  function clearForm() {
    if (edit) manual = edit.manual;
    edit = null;
    input.value = kcalField.value = proteinField.value = '';
    render();
  }
  el('cancelMeal').onclick = () => { status(''); clearForm(); };
  function enterManually(name) {
    const calories = kcalField.valueAsNumber, protein = proteinField.valueAsNumber;
    if (![calories, protein].every(value => Number.isFinite(value) && value >= 0)) {
      return status('Enter calories and protein as zero or more.', true);
    }
    const date = edit ? el('moveDate').value : selected;
    if (!date || date > BB.date()) return status('Choose today or an earlier date.', true);
    const entry = {name, calories, protein};
    try {
      if (edit && date !== edit.date) {
        MealLog.update(edit.date, edit.meals, {meals: [entry]}, date, edit.index);
      } else {
        const original = edit ? edit.meals : MealLog.day(date).meals;
        const meals = original.slice();
        if (edit) meals[edit.index] = entry;
        else meals.push(entry);
        MealLog.update(date, original, {meals});
      }
      selected = date;
      clearForm();
      status('Saved to ' + label(date) + '.');
    } catch (err) { failure(err); }
  }

  el('mealForm').onsubmit = async event => {
    event.preventDefault();
    if (busy) return;
    const meal = input.value.trim();
    if (!meal) return status('Add a short meal description first.', true);
    if (!edit && selected === today && today !== BB.date()) render();
    if (manual) return enterManually(meal);
    if (!available()) return controls();
    const date = selected;
    busy = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);
    try {
      const previousMeals = MealLog.day(date).meals;
      const context = {
        meal, previousMeals, ...plan(),
        totalProtein: previousMeals.reduce((n, m) => n + (Number(m.protein) || 0), 0),
        weightData: JSON.parse(get('weightData') || '[]')
          .filter(row => row.date <= date).map(({date, weightKg}) => ({date, weightKg}))
      };
      if (!BB.unlocked()) localStorage.setItem('apiUsage', (Number(get('apiUsage')) || 0) + 1);
      BB.refresh();
      controls();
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
      const entry = {name: meal, calories: Number(result.calories), protein: Number(result.protein)};
      try {
        MealLog.update(date, previousMeals, {meals: [...previousMeals, entry], summary: result.daily_summary});
      } catch (error) { return failure(error); }
      clearForm();
      status('Added ' + number(entry.calories) + ' kcal and ' + number(entry.protein) + ' g protein to ' + label(date) + '.');
    } catch {
      status('Couldn’t analyse this meal. Your description is still here. You can enter the numbers manually.', true);
    } finally {
      clearTimeout(timeout);
      busy = false;
      if (!available()) manual = true;
      controls();
    }
  };

  function restore() {
    try { render(); }
    catch { status('The saved log could not be read. Check browser storage before adding meals.', true); }
  }
  window.addEventListener('storage', event => {
    if (['goal','targetCalories','targetProtein','weight','activity','apiUsage','proUnlocked'].includes(event.key)) restore();
  });
  window.addEventListener('pageshow', restore);
  window.addEventListener('meal-log-change', restore);
  restore();
})();
