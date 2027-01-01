const test = require('node:test');
const assert = require('node:assert/strict');
const energy = require('../frontend/energy.js');

test('Mifflin-St Jeor and whole-day activity', () => {
  assert.deepEqual(energy.estimate(40,'male',180,84,'moderate'), { bmr:1770, tdee:2832 });
  assert.deepEqual(energy.estimate(40,'female',180,84,'low'), { bmr:1604, tdee:2246 });
  assert.equal(energy.estimate(40,'male',180,84,'high').tdee,3186);
  assert.equal(energy.estimate(40,'male',180,84,'veryHigh').tdee,3540);
  assert.throws(() => energy.estimate(17,'male',180,84,'low'));
});
test('daily goals and signed weekly projections', () => {
  assert.deepEqual(energy.plan(2500,'cut',600), {target:1900, weekly:-0.55});
  assert.deepEqual(energy.plan(2500,'bulk',250), {target:2750, weekly:0.23});
  assert.deepEqual(energy.plan(2500,'maintain',0), {target:2500, weekly:0});
  for (const n of [-1,0,NaN,1200]) assert.throws(() => energy.plan(2000,'cut',n));
  assert.throws(() => energy.plan(1600,'cut',700));
});
const rows = Array.from({length:10}, (_,i) => ({
  date: '2025-01-' + String(i+1).padStart(2,'0'), weightKg:84-i/10
}));
test('ten dates span nine days, duplicate weights averaged and sorted', () => {
  const data = [...rows, {date:rows[0].date,weightKg:86}, null].reverse();
  assert.deepEqual(energy.trend(data,2500,1900,rows[0].date), {
    start:rows[0].date, end:rows[9].date, days:9, observed:-1.9, expected:-0.7
  });
});
test('missing dates use elapsed time and pre-goal data is excluded', () => {
  const data = [...rows.slice(0,9), {date:'2025-01-15',weightKg:85}];
  assert.equal(energy.trend(data,2500,2750,rows[0].date).expected,0.45);
  assert.equal(energy.trend(data,2500,2500,rows[0].date).expected,0);
  assert.equal(energy.trend(data,2500,1900,rows[1].date),null);
  assert.equal(energy.trend(data,null,1900,rows[0].date),null);
  assert.equal(energy.trend(data,2500,1900,null),null);
});
