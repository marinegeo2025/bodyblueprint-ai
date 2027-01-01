const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Exercise the actual page scripts with a mutable local day and a stubbed AI response.
function fixture(seed = {}) {
  let day = '2027-03-28', payload, respond;
  const data = {...seed}, elements = {}, listeners = {};
  const element = () => ({
    children: [], style: {}, value: '', hidden: false, dataset: {},
    set textContent(text) { this.children = []; this.text = text; },
    get textContent() { return this.text; },
    get valueAsNumber() { return this.value === '' ? NaN : Number(this.value); },
    append(...items) { this.children.push(...items); },
    classList: {toggle(){}, add(){}}, setAttribute(){}, focus(){}, scrollIntoView(){},
    reportValidity() { return Boolean(this.value); }
  });
  function on(key, f) { (listeners[key] ||= []).push(f); }
  function emit(key) { for (const f of listeners[key] || []) f({type:key}); }
  const env = vm.createContext({
    AbortController, Event, confirm: () => true, setTimeout(){}, clearTimeout(){},
    Option: function(label, value) { this.value = value; }, location: {hash:''},
    document: {addEventListener:on, createElement:element, querySelectorAll:() => [],
      getElementById(id) { return elements[id] ||= element(); }},
    addEventListener:on, dispatchEvent:e => emit(e.type),
    localStorage:{getItem:k => data[k] ?? null, setItem:(k,v) => data[k] = String(v), removeItem:k => delete data[k]},
    BB:{date:() => day, planned:() => true, protein:() => 155, unlocked:() => data.proUnlocked === 'true',
      left:() => Math.max(0, 50 - Number(data.apiUsage || 0)), refresh() {}},
    fetch(url, opts) {
      payload = JSON.parse(opts.body);
      return new Promise(resolve => {respond = value => resolve({ok:true,json:async () => value});});
    }
  });
  env.window = env;
  for (const script of ['log.js','meals.js','chat.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../frontend/',script),'utf8'), env);
  }
  return {data, el:elements, log:env.MealLog, meal:() => elements.mealForm.onsubmit({preventDefault(){}}),
    chat:() => elements.coachForm.onsubmit({preventDefault(){}}),
    respond:value => respond(value), payload:() => payload, move(date) {day = date; emit('focus');}};
}

test('undated records remain available and can be dated one at a time or together', async () => {
  const old = [{name:'Toast',calories:230,protein:5},{name:'Eggs',calories:120,protein:13}];
  const t = fixture({mealHistory:JSON.stringify(old),dailySummary:'Previous day'});
  assert.equal(t.log.today().length,0);
  assert.equal(t.log.undated().length,2);
  t.el.oldList.children[0].children[1].children[0].onclick();
  t.el.moveDate.value='2027-03-27';
  await t.meal();
  assert.equal(t.log.day('2027-03-27').meals[0].name,'Toast');
  t.el.oldDate.value='2027-03-28';
  t.el.assignOlder.onclick();
  assert.equal(t.log.undated().length,0);
  assert.equal(t.data.totalCalories,'120');
  assert.equal(t.data.dailySummary,undefined);
  t.move('2027-03-29');
  assert.equal(t.log.today().length,0);
  assert.equal(t.data.totalCalories,undefined);
  assert.equal(t.log.day('2027-03-28').meals.length,1);
  assert.equal(t.el.selectedDay.value,'2027-03-29');
});

test('manual add, editing, deletion and clear stay free at the AI limit', async () => {
  const t = fixture({apiUsage:'50'});
  t.el.mealInput.value='Salad'; t.el.manualCalories.value='235.5'; t.el.manualProtein.value='15';
  await t.meal();
  assert.equal(t.data.totalCalories,'235.5');
  assert.equal(t.el.proteinCaption.textContent,'of 155 g');
  t.el.mealList.children[0].children[1].children[0].onclick();
  t.el.manualCalories.value='333';
  await t.meal();
  assert.equal(t.data.totalCalories,'333');
  t.el.mealInput.value='Tea'; t.el.manualCalories.value='15'; t.el.manualProtein.value='0';
  await t.meal();
  t.el.mealList.children[0].children[1].children[1].onclick();
  assert.equal(t.log.today()[0].name,'Tea');
  t.el.resetDataButton.onclick();
  assert.equal(t.log.today().length,0);
  assert.equal(t.data.apiUsage,'50');
  assert.equal(t.payload(),undefined);
});

test('AI returning after midnight updates the original day and never sends notes', async () => {
  const t = fixture({apiUsage:'49',weightData:JSON.stringify([{date:'2027-03-28',weightKg:80,notes:'private'}])});
  t.el.mealInput.value = 'Banana';
  const pending = t.meal();
  assert.deepEqual(t.payload().weightData,[{date:'2027-03-28',weightKg:80}]);
  t.move('2027-03-29');
  t.respond({calories:90,protein:1,daily_summary:'Your food'});
  await pending;
  assert.equal(t.log.today().length,0);
  assert.equal(t.log.day('2027-03-28').summary,'Your food');
  assert.equal(t.data.apiUsage,'50');
  t.el.userQuestion.value='Question';
  await t.chat();
  assert.equal(t.el.askButton.disabled,true);
  assert.equal(t.payload().meal,'Banana');
});

test('paid access remains active and stale updates cannot discard a meal', async () => {
  const t = fixture({apiUsage:'50',proUnlocked:'true'});
  t.el.userQuestion.value='Example';
  const chat = t.chat();
  assert.deepEqual(t.payload(),{question:'Example'});
  t.respond({answer:'Example reply'});
  await chat;
  assert.equal(t.el.aiResponse.textContent,'Example reply');
  t.el.mealInput.value = 'Milk';
  const pending = t.meal();
  t.log.update('2027-03-28',[],{meals:[{name:'Soup',calories:140,protein:4}]});
  t.respond({calories:52,protein:4});
  await pending;
  assert.equal(t.log.today()[0].name,'Soup');
  assert.equal(t.log.today().length,1);
  assert.equal(t.data.apiUsage,'50');
  assert.match(t.el.mealStatus.textContent,/another tab/);
});
