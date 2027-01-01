// The dated log is authoritative. mealHistory and totals mirror only today's entries.
(() => {
  const key = 'bbMealLogV1';
  const get = name => localStorage.getItem(name);
  const empty = () => ({meals: [], summary: ''});
  const dateOK = value => /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

  function read() {
    const saved = get(key);
    if (saved !== null) {
      const log = JSON.parse(saved);
      if (!log.days || !Array.isArray(log.undated.meals)) throw new Error('Invalid meal log');
      return log;
    }
    // The original log had no date. Never silently count it towards today's intake.
    const meals = JSON.parse(get('mealHistory') || '[]');
    if (!Array.isArray(meals)) throw new Error('Unreadable meal history');
    const log = {days: {}, undated: {meals, summary: get('dailySummary') || ''}};
    localStorage.setItem(key, JSON.stringify(log));
    return log;
  }

  function record(log, date) {
    if (date === 'undated') return log.undated;
    if (!dateOK(date)) throw new Error('Invalid date');
    return log.days[date] || empty();
  }

  function mirror(log) {
    const {meals, summary} = record(log, BB.date());
    const total = field => meals.reduce((n, meal) => n + (Number(meal[field]) || 0), 0);
    const current = {
      mealHistory: meals.length ? JSON.stringify(meals) : null,
      totalCalories: meals.length ? total('calories') : null,
      totalProtein: meals.length ? total('protein') : null,
      dailySummary: summary || null
    };
    for (const [name, value] of Object.entries(current)) {
      if (value === null) localStorage.removeItem(name);
      else if (get(name) !== String(value)) localStorage.setItem(name, value);
    }
    return meals;
  }

  // Re-read before a write to protect against stale forms and slow AI responses.
  function update(from, expected, replacement, to = from, position = null) {
    const log = read();
    const source = record(log, from);
    if (JSON.stringify(source.meals) !== JSON.stringify(expected)) {
      throw new Error('changed');
    }
    if (!dateOK(to) || to > BB.date()) throw new Error('Invalid date');
    if (from === to) {
      if (replacement.meals.length) log.days[to] = replacement;
      else delete log.days[to];
    } else {
      const target = record(log, to);
      const moving = replacement.meals;
      const keepSummary = !target.meals.length && position === null;
      log.days[to] = {
        meals: [...target.meals, ...moving],
        summary: keepSummary ? replacement.summary : ''
      };
      if (position === null) source.meals = [];
      else source.meals.splice(position, 1);
      source.summary = '';
      if (from !== 'undated' && !source.meals.length) delete log.days[from];
    }
    localStorage.setItem(key, JSON.stringify(log));
    // A full storage quota during mirroring must not cause users to re-submit a saved meal.
    try { mirror(log); } catch { /* The dated record is already saved. */ }
  }

  let day = BB.date(), timer;
  function checkDay(force = false) {
    const changed = day !== BB.date();
    day = BB.date();
    clearTimeout(timer);
    const next = new Date();
    next.setHours(24, 0, 0, 75);
    timer = setTimeout(checkDay, Math.max(100, next.getTime() - Date.now()));
    if (changed || force) window.dispatchEvent(new Event('meal-log-change'));
  }

  window.MealLog = {
    today() {
      const log = read();
      try { return mirror(log); } catch { return record(log, BB.date()).meals; }
    },
    undated: () => read().undated.meals,
    day: date => record(read(), date),
    dates: () => Object.keys(read().days).sort().reverse(),
    update
  };
  window.addEventListener('storage', e => {
    if (!e.key || e.key === key) checkDay(true);
  });
  window.addEventListener('pageshow', () => checkDay());
  window.addEventListener('focus', () => checkDay());
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
  checkDay();
})();
