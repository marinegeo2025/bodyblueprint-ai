(() => {
  const el = id => document.getElementById(id);
  const input = el('userQuestion'), ask = el('askButton');
  const prompts = document.querySelectorAll('#coach [data-prompt]');
  const reply = el('responseContainer'), answer = el('aiResponse');
  let busy = false;

  function refresh() {
    const unlocked = BB.unlocked(), left = BB.left();
    el('coachCost').textContent = unlocked ? 'Full access' :
      left ? '1 use per attempt · ' + left + ' of 50 left' : 'No free AI uses left';
    el('coachManual').hidden = unlocked || left > 0;
    el('coachAccess').hidden = unlocked;
    ask.disabled = busy || (!unlocked && !left);
    ask.textContent = busy ? 'Thinking…' : ask.disabled ? 'Free AI uses finished' : 'Ask AL';
    input.readOnly = busy;
    prompts.forEach(button => button.disabled = busy);
  }

  function status(message) {
    el('coachStatus').hidden = !message;
    el('coachStatus').textContent = message;
    el('coachStatus').classList.add('danger');
  }

  prompts.forEach(button => button.onclick = () => {
    if (input.value.trim() && !Array.from(prompts).some(item => item.dataset.prompt === input.value.trim()) &&
        !confirm('Replace your draft with this example?')) return;
    input.value = button.dataset.prompt;
    input.focus();
    status('');
  });

  el('coachForm').onsubmit = async event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question) return status('Type a question or pick an example first.');
    if (busy || (!BB.unlocked() && !BB.left())) return refresh();
    busy = true;
    reply.hidden = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);
    try {
      if (!BB.unlocked()) localStorage.setItem('apiUsage', (Number(localStorage.getItem('apiUsage')) || 0) + 1);
      BB.refresh();
      refresh();
      status('');
      const response = await fetch('https://bodyblueprint-ai.onrender.com/api/chat', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({question}), signal: controller.signal
      });
      if (!response.ok) throw new Error('Request failed');
      const result = await response.json();
      if (typeof result.answer !== 'string' || !result.answer.trim()) throw new Error('Missing reply');
      answer.textContent = result.answer;
      el('copyButton').textContent = 'Copy';
      reply.hidden = false;
      reply.focus({preventScroll:true});
      reply.scrollIntoView({block:'start'});
    } catch {
      status('AL couldn’t reply this time. Your question is still here. Check your connection before retrying.');
    } finally {
      clearTimeout(timeout);
      busy = false;
      refresh();
    }
  };

  el('copyButton').onclick = async () => {
    try {
      await navigator.clipboard.writeText(answer.textContent);
      el('copyButton').textContent = 'Copied';
    } catch {
      const select = window.getSelection();
      select.selectAllChildren(answer);
      el('copyButton').textContent = 'Select Copy';
    }
  };
  window.addEventListener('storage', refresh);
  window.addEventListener('pageshow', refresh);
  refresh();
})();
