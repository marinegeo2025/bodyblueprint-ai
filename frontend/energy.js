// Adult estimates. Activity covers the whole day, including exercise.
// https://www.niddk.nih.gov/bwp/
const Energy = (() => {
  const factors = { low: 1.4, moderate: 1.6, high: 1.8, veryHigh: 2 };
  function estimate(age, sex, height, weight, activity) {
    if (![age, height, weight].every(n => Number.isFinite(n) && n > 0) ||
        age < 18 || !Object.prototype.hasOwnProperty.call(factors, activity) || !['male', 'female'].includes(sex)) {
      throw new Error('Check your details and select your usual activity. For adults aged 18+ only.');
    }
    const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'male' ? 5 : -161);
    if (bmr <= 0) throw new Error('Check height in cm and weight in kg.');
    return { bmr: Math.round(bmr), tdee: Math.round(bmr * factors[activity]) };
  }

  function plan(tdee, type, amount) {
    if (!Number.isFinite(tdee) || tdee <= 0) throw new Error('Calculate your TDEE first.');
    if (!Number.isInteger(amount) || (type !== 'maintain' && amount <= 0)) {
      throw new Error('Enter a positive whole number of calories.');
    }
    const delta = type === 'cut' ? -amount : amount;
    const target = tdee + delta;
    if (target < 1000 || Math.abs(delta) > 1000) {
      throw new Error('This target is outside the calculator range. Check your entries or consult a dietitian.');
    }
    return { target, weekly: change(delta, 7) };
  }

  // Static, short-term energy equivalent only. Positive = gain.
  function change(delta, days) {
    return Number((delta * days / 7700).toFixed(2));
  }

  function trend(entries, tdee, target, since) {
    if (!Array.isArray(entries) || ![tdee, target].every(n => Number.isFinite(n) && n > 0)
        || !validDate(since)) return null;
    const daily = new Map();
    for (const row of entries) {
      if (!validDate(row?.date) || row.date < since || Date.parse(row.date) > Date.now() + 86400000 ||
          !Number.isFinite(row.weightKg) || row.weightKg <= 0) continue;
      const day = daily.get(row.date) || { sum: 0, count: 0 };
      day.sum += row.weightKg;
      day.count++;
      daily.set(row.date, day);
    }
    const dates = [...daily.keys()].sort();
    if (dates.length < 10) return null;
    const start = dates[dates.length - 10], end = dates[dates.length - 1];
    const days = (Date.parse(end) - Date.parse(start)) / 86400000;
    if (days > 28) return null;
    const mean = date => daily.get(date).sum / daily.get(date).count;
    return { start, end, days, observed: Number((mean(end) - mean(start)).toFixed(2)),
      expected: change(target - tdee, days) };
  }

  function validDate(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
  }
  return { estimate, plan, trend, change };
})();
if (typeof module !== 'undefined') module.exports = Energy;
