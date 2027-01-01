(() => {
  const $ = id => document.getElementById(id);
  const get = key => localStorage.getItem(key);
  const fmt = n => Number(n).toLocaleString('en-GB');
  const titles = { cut:'Lose weight', maintain:'Maintain weight', bulk:'Gain weight' };
  const activities = {
    low:'You spend much of the day sitting and rarely exercise.',
    moderate:'You mostly sit at work and regularly walk or train.',
    high:'You’re on your feet much of the day and train often.',
    veryHigh:'You do demanding physical work and strenuous training.'
  };
  for (const option of $('activity').options) {
    if (!option.value) continue;
    const label = document.createElement('dt'), description = document.createElement('dd');
    label.textContent = option.text;
    description.textContent = activities[option.value];
    $('activityGuide').append(label, description);
  }
  $('activity').onchange = () => $('activityHelp').textContent = activities[$('activity').value] || 'Include your job, walking and training.';

  // Store measurements in metric units. Keep the full conversion until the user edits the displayed value.
  const kgPerLb = 0.45359237;
  const units = {
    cm: { label:'centimetres', factor:1 }, ft: { label:'feet', factor:2.54, base:12 },
    kg: { label:'kilograms', factor:1 }, lb: { label:'pounds', factor:kgPerLb },
    st: { label:'stone', factor:kgPerLb, base:14 }
  };
  function measurement(id, remainderId) {
    const field = $(id), extra = $(remainderId), select = $(id + 'Unit');
    if (Array.from(select.options).some(item => item.value === get(select.id))) select.value = get(select.id);
    let unit = select.value, exact, displayed;
    const text = () => field.value + '/' + extra.value;
    const read = () => {
      if (displayed === text() && Number.isFinite(exact)) return exact;
      const { factor, base } = units[unit];
      return (field.valueAsNumber * (base || 1) + (base && extra.value ? extra.valueAsNumber : 0)) * factor;
    };
    function render(value) {
      unit = select.value;
      const { factor, base, label } = units[unit];
      const amount = Number.isFinite(value) ? +(value / factor).toFixed(2) : null;
      field.placeholder = unit;
      field.setAttribute('aria-label', id === 'weight' ? 'Weight in ' + label : 'Height in ' + label);
      field.min = base ? 0 : 1;
      field.step = base ? '1' : 'any';
      field.inputMode = base ? 'numeric' : 'decimal';
      field.value = amount === null ? '' : base ? Math.floor(amount / base) : amount;
      extra.hidden = extra.disabled = !base;
      extra.value = base && amount !== null ? +(amount % base).toFixed(2) : '';
      exact = value;
      displayed = text();
    }
    select.onchange = () => render(read());
    render();
    return { read, render };
  }
  const height = measurement('height','inches'), weight = measurement('weight','pounds');
  function weightText(kg) {
    const unit = $('weightUnit').value;
    if (unit === 'kg') return fmt(+kg.toFixed(2)) + ' kg';
    const lb = +(kg / kgPerLb).toFixed(2);
    return unit === 'st' ? Math.floor(lb / 14) + ' st ' + fmt(+(lb % 14).toFixed(2)) + ' lb' : fmt(lb) + ' lb';
  }

  const steps = ['choose','bmrForm','review'];
  const savedMode = () => /^Cut/.test(get('goal')) ? 'cut' : /^Bulk/.test(get('goal')) ? 'bulk' : 'maintain';
  let mode, estimate, step, kg, activity, suggested, customProtein, direct = false;
  function forecast(weekly) {
    if (!weekly) return 'Your estimated weight trend is steady at this target.';
    const change = $('weightUnit').value === 'kg' ? Math.abs(weekly) + ' kg' : +(Math.abs(weekly) / kgPerLb).toFixed(2) + ' lb';
    return 'Estimated ' + (weekly < 0 ? 'loss' : 'gain') + ' of about ' + change + ' a week. Your actual trend may differ.';
  }
  function show(id, focus = true) {
    step = steps.indexOf(id);
    $('wizard').hidden = step < 0;
    $('current').hidden = step >= 0;
    $('prev').hidden = step === 0 && !BB.planned();
    $('progress').textContent = 'Step ' + (step + 1) + ' of 3';
    $('detailsTitle').textContent = titles[mode] || 'Your details';
    $('setupError').textContent = '';
    steps.forEach(key => $(key).hidden = key !== id);
    document.querySelectorAll('.bar i').forEach((el,n) => el.classList.toggle('on', n <= step));
    if (focus) {
      $(id).querySelector('h1').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  }
  function current(newPlan = false, weightMessage = '') {
    direct = false;
    mode = savedMode();
    estimate = { tdee:Number(get('tdee')), bmr:Number(get('bmr')) };
    kg = Number(get('weight'));
    activity = get('activity') || 'moderate';
    $('currentHeading').textContent = newPlan ? 'Your plan is saved' : 'Your daily targets';
    $('activeGoal').textContent = titles[mode];
    $('savedKcal').textContent = fmt(get('targetCalories'));
    $('savedProtein').textContent = BB.protein() || '—';
    $('savedProteinHelp').textContent = Number(get('proteinOverride')) > 0 ?
      'You set your own protein target. Choose Edit calories and protein to return to the estimate.' :
      'We estimate protein using your plan weight, goal and activity level.';
    $('savedTdee').textContent = fmt(estimate.tdee);
    $('savedBmr').textContent = fmt(estimate.bmr);
    $('savedTrend').textContent = forecast(Energy.change(Number(get('targetCalories'))-estimate.tdee,7));
    $('weightStatus').hidden = !weightMessage;
    $('weightStatus').textContent = weightMessage;
    weight.render(kg > 0 ? kg : undefined);
    $('activity').value = activity;
    $('activity').onchange();
    show('current',newPlan);
  }

  // Re-read on save so another tab's weigh-in is never silently replaced.
  function weightHistory() {
    try {
      const records = JSON.parse(get('weightData') ?? '[]');
      if (Array.isArray(records) && records.every(row => row && typeof row.date === 'string')) return records;
    } catch { /* Keep unreadable records untouched. */ }
    return null;
  }
  function offerWeighIn() {
    const records = weightHistory();
    const hasToday = records && records.some(row => row.date === BB.date());
    $('weighOption').hidden = direct || !records || hasToday;
    $('weighText').textContent = 'Log ' + weightText(kg) + ' as today’s weigh-in';
    $('addWeight').checked = false;
    $('weighInfo').hidden = direct || (!hasToday && Boolean(records));
    $('weighInfo').textContent = hasToday ? 'You’ve already logged a weight today. We’ll keep that entry.' :
      'We couldn’t read your weigh-ins. Saving your plan will leave them unchanged.';
  }
  function logWeight() {
    if (direct || $('weighOption').hidden || !$('addWeight').checked) return '';
    const records = weightHistory(), date = BB.date();
    if (!records) return 'Couldn’t read your weight history. Your weigh-ins are unchanged.';
    if (records.some(row => row.date === date)) return 'Kept today’s existing weigh-in.';
    try {
      records.push({date, weightKg:kg, notes:''});
      localStorage.setItem('weightData', JSON.stringify(records));
      return 'Logged ' + weightText(kg) + ' for today.';
    } catch { return 'Couldn’t save this weigh-in. Check browser storage and try again in Weight.'; }
  }

  function preview() {
    const grams = $('protein').valueAsNumber;
    $('previewProtein').textContent = Number.isInteger(grams) && grams > 0 ? fmt(grams) : '—';
    $('resetProtein').hidden = !suggested || !customProtein;
    $('proteinHelp').textContent = !suggested ? 'Enter a daily protein target or update your weight to get an estimate.' :
      !customProtein ? 'For your activity and goal, we use ' + (suggested / kg).toFixed(1) + ' g of protein per kg of body weight.' :
      'You’re setting a custom protein target. Our estimate is ' + fmt(suggested) + ' g a day.';
    try {
      const result = Energy.plan(estimate.tdee,mode,$('delta').valueAsNumber);
      $('previewTarget').textContent = fmt(result.target);
      $('projection').textContent = forecast(result.weekly);
      $('savePlan').disabled = false;
      return result;
    } catch(error) {
      $('previewTarget').textContent = '—';
      $('projection').textContent = error.message;
      $('savePlan').disabled = true;
    }
  }
  function review(edit = false) {
    show('review');
    const maintain = mode === 'maintain';
    const saved = BB.planned() && mode === savedMode();
    const amount = saved ? (Number(get('targetCalories')) - Number(get('tdee'))) * (mode === 'cut' ? -1 : 1) : maintain ? 0 : 250;
    $('rationale').textContent = 'We estimate you use ' + fmt(estimate.tdee) + ' kcal a day, including exercise.' +
      (BB.planned() ? ' Your plan only changes when you save.' : '');
    $('modeTitle').textContent = titles[mode];
    $('deltaTitle').textContent = {cut:'Daily deficit', bulk:'Daily surplus',maintain:'Maintenance adjustment'}[mode] + ' (kcal)';
    $('delta').min = maintain ? -1000 : 1;
    $('delta').inputMode = maintain ? 'text' : 'numeric';
    $('delta').value = amount;
    $('deltaHelp').textContent = maintain ? 'Keep zero to match the calories you use. You can add or subtract calories here.' :
      'We start with 250 kcal ' + (mode === 'cut' ? 'below' : 'above') + ' estimated maintenance. Enter a positive number to change the difference.';
    suggested = kg > 0 ? BB.defaultProtein(kg,mode,activity) : null;
    customProtein = Number(get('proteinOverride')) > 0;
    $('protein').value = customProtein ? get('proteinOverride') : suggested || '';
    $('resetProtein').textContent = 'Use estimate of ' + suggested + ' g';
    offerWeighIn();
    preview();
    $('adjustments').open = edit || !$('protein').value || $('savePlan').disabled;
  }

  $('adjust').onclick = () => { direct = true; review(true); };
  $('recalculate').onclick = () => { direct = false; show('bmrForm'); };
  $('editGoal').onclick = () => { direct = false; show('choose'); };
  $('prev').onclick = () => {
    if (direct || step === 0 || (step === 1 && BB.planned())) current();
    else show(steps[step-1]);
  };
  function choose(goal) {
    mode = goal;
    direct = BB.planned();
    if (direct) review();
    else show('bmrForm');
  }
  document.querySelectorAll('[data-mode]').forEach(btn => btn.onclick = () => choose(btn.dataset.mode));
  $('bmrForm').onsubmit = event => {
    event.preventDefault();
    try {
      const cm = height.read();
      kg = weight.read();
      activity = $('activity').value;
      if (!(cm >= 50 && cm <= 300)) throw new Error('Check your height and selected unit. The range is 50 to 300 cm or equivalent.');
      if (!(kg >= 20 && kg <= 700)) throw new Error('Check your weight and selected unit. The range is 20 to 700 kg or equivalent.');
      estimate = Energy.estimate($('age').valueAsNumber,$('gender').value,cm,kg,activity);
      direct = false;
      review();
    } catch(error) {
      $('setupError').textContent = error.message;
      $('setupError').scrollIntoView({block:'center'});
    }
  };
  $('delta').oninput = preview;
  $('protein').oninput = () => { customProtein = true; preview(); };
  $('resetProtein').onclick = () => { customProtein = false; $('protein').value = suggested; preview(); };
  $('review').addEventListener('invalid', () => $('adjustments').open = true, true);
  $('review').onsubmit = event => {
    event.preventDefault();
    const result = preview();
    if (!result) return;
    const delta = result.target - estimate.tdee;
    const goal = mode === 'maintain' ? 'Maintain' : (mode === 'cut' ? 'Cut (' : 'Bulk (+') + delta + ' kcal)';
    const next = {...estimate, targetCalories:result.target, goal, energyVersion:2};
    if (!direct) {
      next.activity = activity;
      next.weight = kg;
      next.weightUnit = $('weightUnit').value;
      next.heightUnit = $('heightUnit').value;
    }
    if (!BB.planned() || !get('goalSince') || Number(get('targetCalories')) !== result.target ||
        Number(get('tdee')) !== estimate.tdee) next.goalSince = BB.date();
    const grams = $('protein').valueAsNumber;
    try {
      if (customProtein || grams !== suggested) next.proteinOverride = grams;
      else localStorage.removeItem('proteinOverride');
      for (const [key,value] of Object.entries(next)) localStorage.setItem(key,value);
    } catch {
      $('setupError').textContent = 'Couldn’t save your full plan. Check your browser storage and try again.';
      $('setupError').scrollIntoView({block:'center'});
      return;
    }
    current(true,logWeight());
  };
  if (BB.planned()) current();
  else show('choose',false);
  const params = new URLSearchParams(location.search);
  const requested = params.get('goal');
  if (Object.prototype.hasOwnProperty.call(titles, requested)) {
    choose(requested);
    // Reloading a saved or cancelled plan should not reopen this one-time preview.
    params.delete('goal');
    const url = location.pathname + (params.toString() ? '?' + params : '') + location.hash;
    if (location.protocol !== 'file:') history.replaceState(history.state,'',url);
  }
})();
