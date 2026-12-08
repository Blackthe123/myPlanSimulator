// Game logic: plan state, checks, scoring and screens.
(function () {
  const COURSES = window.COURSES;
  const CHALLENGES = window.CHALLENGES;
  const PROGRESS_POINTS = 700;
  const SPEED_POINTS = 300;
  const SPEED_WINDOW_MS = 3 * 60 * 1000;

  const $ = (sel) => document.querySelector(sel);
  const screens = ['start', 'play', 'result', 'final'];
  function show(name) {
    screens.forEach((s) => ($('#screen-' + s).hidden = s !== name));
    window.scrollTo(0, 0);
  }

  // ---------- device id: one play per phone ----------
  let deviceId = localStorage.getItem('mps-device');
  if (!deviceId) {
    deviceId = (crypto.randomUUID && crypto.randomUUID()) || String(Math.random()).slice(2) + Date.now();
    localStorage.setItem('mps-device', deviceId);
  }

  // ---------- state ----------
  let nickname = '';
  let index = 0;
  let plan = {};        // periodId -> [codes]
  let pool = [];        // codes not in the plan
  let selected = null;  // code picked up by a tap
  let startedAt = 0;
  let startValid = 0;
  let timerId = null;
  const results = [];

  // ---------- checks ----------
  function periodOf(code) {
    return Object.keys(plan).find((p) => plan[p].includes(code)) || null;
  }

  function uocIn(periodId) {
    return plan[periodId].reduce((sum, c) => sum + COURSES[c].uoc, 0);
  }

  // Returns { problems: {code: [text]}, overPeriods: [periodId], valid, extras }
  function check(ch) {
    const order = ch.periods.map((p) => p.id);
    const problems = {};
    const add = (code, text) => (problems[code] = problems[code] || []).push(text);
    const overPeriods = ch.periods.filter((p) => uocIn(p.id) > p.max).map((p) => p.id);

    Object.keys(plan).forEach((pid) => {
      plan[pid].forEach((code) => {
        const c = COURSES[code];
        (c.prereqs || []).forEach((pre) => {
          const prePeriod = periodOf(pre);
          if (!prePeriod) {
            // Only a problem when the prerequisite is part of this challenge.
            if (ch.required.includes(pre) || ch.pool.includes(pre)) add(code, `Needs ${pre} first`);
          } else if (order.indexOf(prePeriod) >= order.indexOf(pid)) {
            add(code, `Needs ${pre} in an earlier period`);
          }
        });
        if (ch.offered && ch.offered[code] && !ch.offered[code].includes(pid)) {
          add(code, 'Not offered in this period');
        }
        if (overPeriods.includes(pid)) add(code, 'Period is over its UoC limit');
      });
    });

    let valid = 0;
    ch.required.forEach((code) => {
      const pid = periodOf(code);
      if (!pid || problems[code]) return;
      if (ch.mustBeIn && ch.mustBeIn[code] && ch.mustBeIn[code] !== pid) return;
      valid += 1;
    });
    const extras = Object.values(plan).flat().filter((c) => !ch.required.includes(c)).length;
    return { problems, overPeriods, valid, extras };
  }

  function progressOf(ch, result) {
    const room = ch.required.length - startValid;
    if (room <= 0) return 1;
    const raw = (result.valid - result.extras - startValid) / room;
    return Math.max(0, Math.min(1, raw));
  }

  // ---------- rendering ----------
  function render() {
    const ch = CHALLENGES[index];
    const result = check(ch);
    const progress = progressOf(ch, result);

    $('#ch-count').textContent = `Challenge ${index + 1} of ${CHALLENGES.length}`;
    $('#ch-title').textContent = ch.title;
    $('#ch-story').textContent = ch.story;
    $('#ch-goal').textContent = ch.goal;
    $('#progress-bar').style.width = Math.round(progress * 100) + '%';

    const periodsEl = $('#periods');
    periodsEl.innerHTML = '';
    ch.periods.forEach((p) => {
      const box = document.createElement('section');
      box.className = 'period' + (selected ? ' droppable' : '') + (result.overPeriods.includes(p.id) ? ' over' : '');
      box.innerHTML = `<header><span>${p.label}</span><span class="uoc">${uocIn(p.id)} / ${p.max} UoC</span></header>`;
      box.addEventListener('click', () => moveSelected(p.id));
      const list = document.createElement('div');
      list.className = 'course-list';
      plan[p.id].forEach((code) => list.appendChild(courseCard(code, result.problems[code])));
      if (!plan[p.id].length) list.innerHTML = '<p class="empty">No courses yet</p>';
      box.appendChild(list);
      periodsEl.appendChild(box);
    });

    const poolEl = $('#pool');
    poolEl.innerHTML = '';
    pool.forEach((code) => poolEl.appendChild(courseCard(code)));
    if (!pool.length) poolEl.innerHTML = '<p class="empty">No courses left to add</p>';
    $('#pool-wrap').classList.toggle('droppable', !!selected);
    $('#hint').textContent = selected
      ? `Tap a teaching period to move ${selected}, or tap "Course list" to take it out.`
      : 'Tap a course to pick it up.';
  }

  function courseCard(code, problems) {
    const c = COURSES[code];
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'course' + (problems ? ' warn' : '') + (selected === code ? ' selected' : '');
    el.innerHTML =
      `<span class="code">${code}</span><span class="name">${c.name}</span><span class="cu">${c.uoc} UoC</span>` +
      (problems ? `<span class="problem">${problems.join(' · ')}</span>` : '');
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      selected = selected === code ? null : code;
      render();
    });
    return el;
  }

  function moveSelected(periodId) {
    if (!selected) return;
    const from = periodOf(selected);
    if (from) plan[from] = plan[from].filter((c) => c !== selected);
    else pool = pool.filter((c) => c !== selected);
    if (periodId) plan[periodId].push(selected);
    else pool.push(selected);
    selected = null;
    render();
  }

  // ---------- flow ----------
  function startChallenge() {
    const ch = CHALLENGES[index];
    plan = {};
    ch.periods.forEach((p) => (plan[p.id] = [...(ch.start[p.id] || [])]));
    pool = [...ch.pool];
    selected = null;
    startValid = check(ch).valid;
    startedAt = Date.now();
    clearInterval(timerId);
    timerId = setInterval(tick, 250);
    tick();
    render();
    show('play');
  }

  function tick() {
    const left = Math.max(0, SPEED_WINDOW_MS - (Date.now() - startedAt));
    const s = Math.ceil(left / 1000);
    $('#timer').textContent = `Speed bonus ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }

  function submitChallenge() {
    clearInterval(timerId);
    const ch = CHALLENGES[index];
    const progress = progressOf(ch, check(ch));
    const elapsed = Date.now() - startedAt;
    const speedShare = Math.max(0, 1 - elapsed / SPEED_WINDOW_MS);
    const points = Math.round(PROGRESS_POINTS * progress + SPEED_POINTS * speedShare * progress);
    results.push({ title: ch.title, progress, seconds: Math.round(elapsed / 1000), points });

    $('#res-title').textContent = progress === 1 ? 'Nailed it!' : progress > 0 ? 'Partly there' : 'Not quite';
    $('#res-points').textContent = `+${points} points`;
    $('#res-detail').textContent = `${Math.round(progress * 100)}% done in ${Math.round(elapsed / 1000)} seconds.`;
    $('#res-total').textContent = `Total so far: ${total()} points`;
    $('#btn-next').textContent = index + 1 < CHALLENGES.length ? 'Next challenge' : 'See my score';
    show('result');
  }

  const total = () => results.reduce((s, r) => s + r.points, 0);

  async function finish() {
    show('final');
    $('#final-score').textContent = `${total()} points`;
    $('#final-status').textContent = 'Saving your score...';
    try {
      const res = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname, score: total(), deviceId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save');
      localStorage.setItem('mps-result', JSON.stringify(data));
      showFinal(data);
    } catch (err) {
      $('#final-status').textContent = 'Could not save your score. Show this screen to an ambassador.';
    }
  }

  function showFinal(data) {
    $('#final-score').textContent = `${data.score} points`;
    $('#final-status').textContent = data.alreadyPlayed
      ? `You have already played on this phone. Your score is ranked #${data.rank}.`
      : `You are ranked #${data.rank}. Check the leaderboard at the stall!`;
    $('#prize').hidden = !data.wonPrize;
    if (data.wonPrize) $('#prize-code').textContent = data.prizeCode;
  }

  // ---------- start screen ----------
  async function init() {
    try {
      const cfg = await (await fetch('/api/config')).json();
      $('#prize-score').textContent = cfg.prizeScore;
    } catch {}

    const saved = localStorage.getItem('mps-result');
    if (saved) {
      show('final');
      showFinal(JSON.parse(saved));
      return;
    }

    $('#start-form').addEventListener('submit', (e) => {
      e.preventDefault();
      nickname = $('#nickname').value.trim();
      if (!nickname) return;
      index = 0;
      startChallenge();
    });
    $('#btn-submit').addEventListener('click', submitChallenge);
    $('#pool-wrap').addEventListener('click', () => moveSelected(null));
    $('#btn-next').addEventListener('click', () => {
      index += 1;
      if (index < CHALLENGES.length) startChallenge();
      else finish();
    });
    show('start');
  }

  init();
})();
