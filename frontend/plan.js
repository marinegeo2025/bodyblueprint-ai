(() => {
  const $ = id => document.getElementById(id);
  const get = k => localStorage.getItem(k);
  const fmt = n => Number(n).toLocaleString('en-GB');
  const titles = { cut:'Lose weight', maintain:'Maintain weight', bulk:'Gain weight' };
  const activities = {
    low:'Mostly sitting with little exercise.',
    moderate:'Mostly seated work with regular walks or training.',
    high:'On your feet often with frequent training.',
    veryHigh:'Demanding physical work with strenuous training.'
  };
  const steps = ['choose','bmrForm','review'];
  let mode, estimate, step, direct = false;
  function forecast(weekly) {
    if (!weekly) return 'Estimated trend at this target is stable weight.';
    return 'At this target, the estimated ' + (weekly < 0 ? 'loss' : 'gain') +
      ' is about ' + Math.abs(weekly) + ' kg a week. Your actual trend may differ.';
  }
  function show(id, focus = true) {
    step = steps.indexOf(id);
    $('wizard').hidden = step < 0;
    $('current').hidden = step >= 0;
    $('prev').hidden = !step && !BB.planned();
    $('progress').textContent = 'Step ' + (step + 1) + ' of 3';
    $('setupError').textContent = '';
    steps.forEach(key => $(key).hidden = key !== id);
    document.querySelectorAll('.bar i').forEach((el,n) => el.classList.toggle('on', n <= step));
    if (focus) {
      $(id).querySelector('h1').focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  }
  function current(newPlan = false) {
    mode = /^Cut/.test(get('goal')) ? 'cut' : /^Bulk/.test(get('goal')) ? 'bulk' : 'maintain';
    estimate = { tdee:Number(get('tdee')), bmr:Number(get('bmr')) };
    $('currentHeading').textContent = newPlan ? 'Your plan is saved' : 'Your daily target';
    $('activeGoal').textContent = titles[mode];
    $('savedKcal').textContent = fmt(get('targetCalories'));
    $('savedTdee').textContent = fmt(estimate.tdee);
    $('savedBmr').textContent = fmt(estimate.bmr);
    $('savedTrend').textContent = forecast(Energy.change(Number(get('targetCalories'))-estimate.tdee,7));
    $('weight').value = get('weight') || '';
    $('activity').value = get('activity') || '';
    $('activity').onchange();
    show('current',newPlan);
  }
  function preview() {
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
  function review(amount) {
    show('review');
    $('rationale').textContent = 'Your estimated maintenance is ' + fmt(estimate.tdee) + ' kcal a day, including exercise.';
    $('modeTitle').textContent = titles[mode];
    $('deltaTitle').textContent = {cut:'Daily deficit', bulk:'Daily surplus',maintain:'Maintenance adjustment'}[mode] + ' (kcal)';
    $('delta').min = mode === 'maintain' ? -1000 : 1;
    $('delta').inputMode = mode === 'maintain' ? 'text' : 'numeric';
    $('delta').value = amount;
    $('deltaHelp').textContent = mode === 'maintain' ? 'Use zero to match estimated maintenance. Adjust only if you know your usual needs.' :
      'This is the amount to ' + (mode === 'cut' ? 'subtract from' : 'add to') + ' maintenance each day. You can edit it before saving.';
    preview();
  }
  $('activity').onchange = () => $('activityHelp').textContent = activities[$('activity').value] || 'Include your job, walking and training.';
  $('adjust').onclick = () => { direct = true; review((Number(get('targetCalories'))-estimate.tdee)*(mode==='cut'?-1:1)); };
  $('recalculate').onclick = () => { direct = false; show('bmrForm'); };
  $('editGoal').onclick = () => { direct = false; show('choose'); };
  $('prev').onclick = () => {
    if (direct || step === 0) { direct = false; current(); }
    else show(steps[step-1]);
  };
  document.querySelectorAll('[data-mode]').forEach(btn => btn.onclick = () => {
    mode = btn.dataset.mode;
    if (BB.planned()) {
      direct = true;
      estimate = {tdee:Number(get('tdee')), bmr:Number(get('bmr'))};
      review(mode === 'maintain' ? 0 : 250);
    } else show('bmrForm');
  });
  $('bmrForm').onsubmit = e => {
    e.preventDefault();
    try {
      estimate = Energy.estimate($('age').valueAsNumber,$('gender').value,$('height').valueAsNumber,
        $('weight').valueAsNumber,$('activity').value);
      direct = false;
      review(mode === 'maintain' ? 0 : 250);
    } catch(error) { $('setupError').textContent = error.message; }
  };
  $('delta').oninput = preview;
  $('review').onsubmit = e => {
    e.preventDefault();
    const result = preview();
    if (!result) return;
    const delta = result.target - estimate.tdee;
    const goal = mode === 'maintain' ? 'Maintain' : (mode === 'cut' ? 'Cut (' : 'Bulk (+') + delta + ' kcal)';
    const next = {...estimate, targetCalories:result.target,goal,energyVersion:2};
    if (!direct) {
      next.activity = $('activity').value;
      next.weight = $('weight').valueAsNumber;
    }
    if (!BB.planned() || !get('goalSince') || Number(get('targetCalories')) !== result.target ||
        Number(get('tdee')) !== estimate.tdee) next.goalSince = BB.date();
    for (const [key,value] of Object.entries(next)) localStorage.setItem(key,value);
    current(true);
  };
  if (BB.planned()) current();
  else show('choose',false);
})();
