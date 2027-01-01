(() => {
  const $ = id => document.getElementById(id);
  const field = $('weightInput'), units = $('unitSelect'), date = $('dateInput');
  const stone = $('w-stone'), pounds = $('w-pounds');
  const day = 86400000, factor = { kg: 1, lb: 0.45359237, st: 0.45359237 };
  const imperial = () => units.value === 'st';
  const today = () => {
    const now = new Date();
    return new Date(+now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  };
  const format = (d, year = true) => new Date(d).toLocaleDateString('en-GB', {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: year ? 'numeric' : undefined
  });
  // For paired stone/pounds use total pounds internally and on the chart.
  // Round before splitting, so 13.999 lb carries into the next stone.
  const split = lb => {
    const hundredths = Math.round(lb * 100);
    return [Math.floor(hundredths / 1400), hundredths % 1400 / 100];
  };
  const display = value => {
    if (!imperial()) return +value.toFixed(2) + ' ' + units.value;
    const [st, lb] = split(value);
    return st + ' st ' + lb + ' lb';
  };
  const shown = kg => display(kg / factor[units.value]);
  const say = text => $('w-status').textContent = text;
  let entries, snapshot, editing = null, limit = 10, exact = null;

  function setFields() {
    const paired = imperial();
    $('w-single').hidden = field.disabled = paired;
    $('w-imperial').hidden = $('w-help').hidden = stone.disabled = pounds.disabled = !paired;
    field.value = stone.value = pounds.value = '';
    pounds.setCustomValidity('');
    if (!Number.isFinite(exact)) return;
    const value = exact / factor[units.value];
    if (paired) [stone.value, pounds.value] = split(value);
    else field.value = +value.toFixed(2);
  }

  function readFields() {
    if (!imperial()) return field.valueAsNumber * factor[units.value];
    const st = stone.valueAsNumber;
    const lb = pounds.value === '' ? 0 : pounds.valueAsNumber;
    const error = lb >= 14 ? 'Enter fewer than 14 extra pounds. Add each full 14 lb to the stone field.'
      : st === 0 && lb === 0 ? 'Enter a weight greater than zero.' : '';
    pounds.setCustomValidity(error);
    return error || !Number.isInteger(st) || st < 0 || lb < 0 ? NaN : (st * 14 + lb) * factor.lb;
  }

  function chart() {
    const groups = new Map();
    for (const { date, weightKg } of entries) {
      const t = Date.parse(date) / day;
      if (!Number.isFinite(t) || !Number.isFinite(weightKg) || weightKg <= 0) continue;
      const group = groups.get(t) || { sum: 0, n: 0 };
      group.sum += weightKg;
      group.n++;
      groups.set(t, group);
    }
    const points = [...groups].sort(([a], [b]) => a - b)
      .map(([t, g]) => ({ t, v: g.sum / g.n / factor[units.value] }));
    const count = points.length, first = points[0], last = points[count - 1];
    const summary = $('w-summary'), plot = $('w-chart'), unit = imperial() ? 'lb' : units.value;
    plot.textContent = '';
    $('w-latest').innerHTML = last ? `<strong>${display(last.v)}</strong>
      <div class="small muted">Daily average · ${format(last.t * day)}</div>` : '';
    if (count < 2) {
      summary.textContent = count ? 'Log another day to see your trend line.' :
        'Your first weigh-in sets the starting point. Your chart appears after two different days.';
      return;
    }

    // Least squares over calendar days. Equal weight per date, even with several logs.
    const meanT = points.reduce((sum, p) => sum + p.t, 0) / count;
    const meanV = points.reduce((sum, p) => sum + p.v, 0) / count;
    const slope = points.reduce((sum, p) => sum + (p.t - meanT) * (p.v - meanV), 0) /
      points.reduce((sum, p) => sum + (p.t - meanT) ** 2, 0);
    const fit = t => meanV + slope * (t - meanT);
    const end = new Date(last.t * day);
    const nextMonth = Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 1);
    const daysInMonth = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 2, 0)).getUTCDate();
    const future = nextMonth / day + Math.min(end.getUTCDate(), daysInMonth) - 1;
    const project = count >= 7 && last.t - first.t >= 14 && fit(future) > 0;
    const right = project ? future : last.t;
    const weekly = +(7 * slope).toFixed(2);
    summary.textContent = project
      ? `Your trend is ${weekly > 0 ? '+' : ''}${weekly} ${unit}/week across ${count} logged days. If it continues, about ${display(fit(future))} on ${format(future * day)}. This estimate can change.`
      : 'The dashed line fits your daily averages. A one-month estimate needs seven weigh-in days spanning at least two weeks.';

    const values = points.map(p => p.v).concat([fit(first.t), fit(right)]);
    const low = Math.min(...values), high = Math.max(...values);
    const pad = Math.max((high - low) * 0.14, 0.1 / factor[unit]);
    const width = Math.max(230, plot.clientWidth), left = 54, edge = width - 7;
    const x = t => left + (t - first.t) * (edge - left) / (right - first.t);
    const y = v => 12 + 145 * (high + pad - v) / (high - low + 2 * pad);
    const line = points.map(p => x(p.t) + ',' + y(p.v)).join(' ');
    const grid = [0, 1, 2, 3].map(i => {
      const v = high + pad - i * (high - low + 2 * pad) / 3;
      return `<path d="M${left} ${y(v)}H${edge}" stroke="var(--line)"/>
        <text x="0" y="${y(v) + 4}">${v.toFixed(high - low < 0.4 ? 2 : 1)}</text>`;
    }).join('');
    const dots = count > 45 ? [last] : points;
    plot.innerHTML = `<svg role="img" aria-labelledby="w-chart-title" aria-describedby="w-summary"
        viewBox="0 0 ${width} 187" fill="var(--muted)" font-size="13">
      <title id="w-chart-title">Daily averages from ${display(first.v)} on ${format(first.t * day)} to ${display(last.v)} on ${format(last.t * day)}</title>
      ${grid}
      <polygon points="${left},157 ${line} ${x(last.t)},157" fill="var(--pale)" opacity=".76"/>
      <polyline points="${line}" stroke="var(--blue)" fill="none" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M${left} ${y(fit(first.t))} L${edge} ${y(fit(right))}" fill="none" stroke="var(--iris,#6148b6)" stroke-dasharray="5 4" stroke-width="2"/>
      ${dots.map(p => `<circle cx="${x(p.t)}" cy="${y(p.v)}" r="3.5" stroke="white" fill="var(--blue)"><title>${format(p.t * day)} · ${display(p.v)}</title></circle>`).join('')}
      <text x="${left}" y="180">${format(first.t * day, false)}</text>
      <text x="${edge}" y="180" text-anchor="end">${format(right * day, false)}</text>
    </svg><div class="w-legend small"><span>Daily average (${unit})</span><span>Linear trend</span></div>`;
  }

  function reset() {
    editing = exact = null;
    setFields();
    $('notes').value = '';
    date.max = date.value = today();
    $('w-heading').textContent = 'Log a weigh-in';
    $('w-submit').textContent = 'Save weight';
    $('w-cancel').hidden = true;
    $('w-details').open = false;
    $('w-details-title').textContent = 'Today · Date and note';
    say('');
  }

  function save(next, message) {
    try {
      if (snapshot !== localStorage.getItem('weightData')) {
        say('Records changed in another tab. Reload before saving.');
        return;
      }
      const data = JSON.stringify(next);
      localStorage.setItem('weightData', data);
      snapshot = data;
      entries = next;
    } catch {
      say('Unable to save. Check your browser storage settings.');
      return;
    }
    reset();
    render();
    say(message);
  }

  function render() {
    chart();
    $('w-meals').hidden = entries.length !== 1 || !!editing || entries[0].date !== today();
    $('w-records').hidden = !entries.length;
    $('w-more').hidden = entries.length <= limit;
    $('w-list').textContent = '';
    const sorted = entries.slice().reverse().sort((a, b) => b.date.localeCompare(a.date));
    for (const entry of sorted.slice(0, limit)) {
      const row = document.createElement('li');
      row.innerHTML = '<div><strong></strong><div class="small muted"></div><div class="small"></div></div>' +
        '<div class="w-actions"><button type="button">Edit</button><button type="button">Delete</button></div>';
      const [value, when, note] = row.firstChild.children;
      value.textContent = shown(entry.weightKg);
      when.textContent = format(entry.date);
      note.textContent = entry.notes || '';
      const [edit, remove] = row.lastChild.children;
      for (const button of [edit, remove]) {
        button.setAttribute('aria-label', [button.textContent, value.textContent, when.textContent].join(' '));
      }
      edit.onclick = () => {
        reset();
        editing = entry;
        exact = entry.weightKg;
        setFields();
        $('w-meals').hidden = true;
        date.value = entry.date;
        $('notes').value = entry.notes || '';
        $('w-heading').textContent = 'Edit weigh-in';
        $('w-submit').textContent = 'Save changes';
        $('w-cancel').hidden = false;
        $('w-details').open = true;
        date.onchange();
        $('weightForm').scrollIntoView();
        (imperial() ? stone : field).focus();
      };
      remove.onclick = () => {
        if (confirm('Delete ' + value.textContent + ' on ' + when.textContent + '?')) {
          save(entries.filter(item => item !== entry), 'Weigh-in deleted.');
        }
      };
      $('w-list').appendChild(row);
    }
  }

  try {
    snapshot = localStorage.getItem('weightData');
    entries = JSON.parse(snapshot || '[]');
    if (!Array.isArray(entries) || entries.some(e => !e || typeof e.date !== 'string')) throw Error();
    const unit = localStorage.getItem('weightUnit');
    if (Object.prototype.hasOwnProperty.call(factor, unit)) units.value = unit;
  } catch {
    $('w-submit').disabled = true;
    say('Unable to read your saved records. Check browser storage permissions.');
    return;
  }
  reset();
  render();
  for (const input of [field, stone, pounds]) {
    input.oninput = () => { exact = readFields(); say(''); };
  }
  units.onchange = () => {
    setFields();
    try { localStorage.setItem('weightUnit', units.value); } catch { say('Unable to save unit.'); }
    render();
  };
  date.onchange = () => {
    $('w-details-title').textContent = (date.value ? format(date.value) : 'Choose a date') + ' · Date and note';
  };
  date.oninvalid = () => { $('w-details').open = true; };
  $('weightForm').onsubmit = event => {
    event.preventDefault();
    const current = readFields();
    if (!Number.isFinite(current) || current <= 0) {
      $('weightForm').reportValidity();
      return;
    }
    // Keep full precision when only the display unit, date or note changed.
    const weightKg = Number.isFinite(exact) ? exact : current;
    const entry = { ...editing, date: date.value, weightKg, notes: $('notes').value.trim() };
    save(editing ? entries.map(item => item === editing ? entry : item) : entries.concat(entry),
      (editing ? 'Updated ' : 'Saved ') + shown(weightKg) + ' for ' + format(entry.date) + '.');
  };
  $('w-cancel').onclick = () => { reset(); render(); };
  $('w-more').onclick = () => { limit += 10; render(); };
  $('w-reset').onclick = () => {
    if (confirm('Permanently delete all weigh-ins on this device?')) save([], 'Weigh-ins deleted.');
  };
  window.addEventListener('resize', chart);
  window.addEventListener('pageshow', () => {
    if (!editing && !field.value && !stone.value && !pounds.value) date.max = date.value = today();
    chart();
  });
})();
