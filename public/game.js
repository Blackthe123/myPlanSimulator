// Game logic: a mock of myPlan's "Plan your Path" screen, checks, scoring and screens.
(function () {
  const COURSES = window.COURSES;
  const PERIODS = window.PERIODS;
  const CHALLENGES = window.CHALLENGES;

  const PROGRESS_POINTS = 700;
  const SPEED_POINTS = 300;
  const SPEED_WINDOW_S = 180;
  const TRAP_PENALTY = 50;
  const PREREQ_DELAY_MS = 600;

  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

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
  let ch = null;
  let plan = {};          // periodId -> [codes]
  let limits = {};        // periodId -> UoC limit
  let pending = new Set(); // courses whose prerequisite check has not "run" yet
  let addingTo = null;    // periodId with the search box open
  let menuFor = null;     // periodId with the add menu open
  let startedAt = 0;
  let startValid = 0;
  let penalties = 0;
  let timerId = null;
  const results = [];

  // ---------- rules ----------
  const order = () => ch.periods.map(([id]) => id);
  const periodOf = (code) => Object.keys(plan).find((p) => plan[p].includes(code)) || null;
  const uocIn = (pid) => plan[pid].reduce((sum, c) => sum + COURSES[c].uoc, 0);

  function isOffered(code, pid) {
    if (PERIODS[pid].closed) return false;
    const list = ch.offered && ch.offered[code];
    return !list || list.includes(pid);
  }

  function prereqMet(code, pid) {
    const ord = order();
    return (COURSES[code].prereqs || []).every((group) =>
      group.some((pre) => {
        if ((ch.completed || []).includes(pre) && (!periodOf(pre) || PERIODS[periodOf(pre)].past)) return true;
        const at = periodOf(pre);
        return at && ord.indexOf(at) < ord.indexOf(pid);
      })
    );
  }

  // Red tags for a course in the plan.
  function tagsFor(code, pid) {
    if (PERIODS[pid].past) return [];
    const tags = [];
    if (!pending.has(code) && !prereqMet(code, pid)) tags.push('Prereqs or coreqs missing');
    if (!isOffered(code, pid)) tags.push('Not offered');
    return tags;
  }

  function evaluate() {
    const over = ch.periods.filter(([id, max]) => !PERIODS[id].past && uocIn(id) > max).map(([id]) => id);
    let valid = 0;
    let redTags = 0;
    Object.keys(plan).forEach((pid) =>
      plan[pid].forEach((code) => {
        // Score on the real state, even while a tag is still "loading".
        const bad = PERIODS[pid].past ? false : !prereqMet(code, pid) || !isOffered(code, pid);
        if (bad) redTags += 1;
        if (ch.required.includes(code) && !bad && !over.includes(pid)) valid += 1;
      })
    );
    const extras = Object.values(plan).flat().filter((c) => !ch.required.includes(c) && !(ch.completed || []).includes(c)).length;
    const room = ch.required.length - startValid;
    const progress = room <= 0 ? 1 : Math.max(0, Math.min(1, (valid - extras - startValid) / room));
    return { over, valid, extras, redTags, progress, done: progress === 1 && redTags === 0 && over.length === 0 };
  }

  // ---------- rendering ----------
  function render() {
    const ev = evaluate();
    $('#ch-count').textContent = `Challenge ${index + 1} of ${CHALLENGES.length}`;
    $('#ch-title').textContent = ch.title;
    $('#ch-story').textContent = ch.story;
    $('#ch-goal').textContent = ch.goal;
    renderSummary(ev);

    const wrap = $('#terms');
    wrap.innerHTML = '';
    ch.periods.forEach(([pid, max]) => wrap.appendChild(termCard(pid, max, ev)));
  }

  function renderSummary(ev) {
    const all = Object.values(plan).flat();
    const done = all.filter((c) => (ch.completed || []).includes(c)).length;
    const planned = all.length - done;
    const remaining = ch.required.filter((c) => !all.includes(c)).length;
    const total = done + planned + remaining || 1;
    $('#bar-done').style.width = (done / total) * 100 + '%';
    $('#bar-planned').style.width = (planned / total) * 100 + '%';
    $('#count-done').textContent = done;
    $('#count-planned').textContent = planned;
    $('#count-remaining').textContent = remaining;
    $('#goal-progress').textContent = `Goal ${Math.round(ev.progress * 100)}%`;
  }

  function termCard(pid, max, ev) {
    const P = PERIODS[pid];
    const card = document.createElement('section');
    card.className = 'term' + (P.past ? ' past' : '') + (P.closed ? ' closed' : '') + (ev.over.includes(pid) ? ' over' : '');
    card.dataset.pid = pid;
    const limit = P.past ? '' : `<span class="limit">max ${max}</span>`;
    card.innerHTML =
      `<header><span class="tname">${P.label}${P.past ? ' <span class="tick">✓</span>' : ''}</span>` +
      `<span class="tuoc">${uocIn(pid)} Units Of Credit ${limit}</span></header>` +
      (P.closed ? '<p class="closed-note">This term will not run after the move to semesters.</p>' : '');

    const list = document.createElement('div');
    list.className = 'courses';
    if (!plan[pid].length) list.innerHTML = '<p class="none">NO COURSES</p>';
    plan[pid].forEach((code) => list.appendChild(courseCard(code, pid)));
    card.appendChild(list);

    if (!P.past) {
      if (addingTo === pid) card.appendChild(searchBox(pid));
      else {
        const addBtn = document.createElement('button');
        addBtn.className = 'add';
        addBtn.type = 'button';
        addBtn.textContent = `+ Add to ${P.label}`;
        addBtn.onclick = () => {
          menuFor = menuFor === pid ? null : pid;
          addingTo = null;
          render();
        };
        card.appendChild(addBtn);
        if (menuFor === pid) {
          const menu = document.createElement('div');
          menu.className = 'add-menu';
          menu.innerHTML =
            '<button type="button" data-k="course">Specific Course</button>' +
            '<button type="button" disabled>Requirement</button><button type="button" disabled>Activity</button>';
          menu.querySelector('[data-k=course]').onclick = () => {
            menuFor = null;
            addingTo = pid;
            render();
            const input = document.querySelector('.search input');
            if (input) input.focus();
          };
          card.appendChild(menu);
        }
      }
    }
    return card;
  }

  function courseCard(code, pid) {
    const c = COURSES[code];
    const P = PERIODS[pid];
    const el = document.createElement('div');
    el.className = 'course';
    el.dataset.code = code;
    const status = P.past ? '<span class="tag grey">Course Enrolled</span>' : '';
    const red = tagsFor(code, pid).map((t) => `<span class="tag red">${t}</span>`).join('');
    const section = P.past ? 'CR01 [Teaching Period One] - UGRD' : 'UNSPECIFIED SECTION';
    el.innerHTML =
      `<div class="grip" aria-label="Drag to move">⋮⋮</div>` +
      `<div class="body"><div class="cname"><b>${code}</b> ${esc(c.name)}</div>` +
      `<div class="section">${section} · ${c.uoc} UoC</div><div class="tags">${status}${red}</div></div>` +
      `<button class="x" type="button" aria-label="Remove ${code}">×</button>`;
    el.querySelector('.body').onclick = () => openDetail(code);
    el.querySelector('.x').onclick = () => askRemove(code, pid);
    enableDrag(el.querySelector('.grip'), code, pid);
    return el;
  }

  // ---------- search and add ----------
  function searchBox(pid) {
    const box = document.createElement('div');
    box.className = 'search';
    box.innerHTML =
      '<input type="search" placeholder="search for course to add" autocomplete="off">' +
      '<button type="button" class="cancel">Cancel</button><div class="results"></div>';
    const input = box.querySelector('input');
    const results = box.querySelector('.results');
    input.oninput = () => {
      const q = input.value.trim().toLowerCase();
      results.innerHTML = '';
      if (q.length < 2) return;
      Object.keys(COURSES)
        .filter((code) => (code + ' ' + COURSES[code].name).toLowerCase().includes(q))
        .filter((code) => !periodOf(code))
        .slice(0, 8)
        .forEach((code) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.innerHTML = highlight(`${code} ${COURSES[code].name}`, q);
          b.onclick = () => tryAdd(code, pid);
          results.appendChild(b);
        });
      if (!results.children.length) results.innerHTML = '<p class="none">No matches</p>';
    };
    box.querySelector('.cancel').onclick = () => {
      addingTo = null;
      render();
    };
    return box;
  }

  function highlight(text, q) {
    const i = text.toLowerCase().indexOf(q);
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<b>' + esc(text.slice(i, i + q.length)) + '</b>' + esc(text.slice(i + q.length));
  }

  function tryAdd(code, pid) {
    const doAdd = () => {
      plan[pid].push(code);
      addingTo = null;
      landed(code);
      toast(`${code} added to ${PERIODS[pid].label}`);
    };
    if (!isOffered(code, pid)) {
      confirmBox(
        `Course not offered at Sydney campus this ${PERIODS[pid].label.toLowerCase()}. Are you sure you want to add this course?`,
        () => {
          trap();
          doAdd();
        }
      );
    } else doAdd();
  }

  // The prerequisite check "runs" a moment after a course lands, like in myPlan.
  function landed(code) {
    pending.add(code);
    render();
    setTimeout(() => {
      pending.delete(code);
      if (ch) render();
    }, PREREQ_DELAY_MS);
  }

  function askRemove(code, pid) {
    if (PERIODS[pid].past) return restricted('Course cannot be removed from a past term.');
    confirmBox(`Are you sure you want to remove ${code}?`, () => {
      plan[pid] = plan[pid].filter((c) => c !== code);
      render();
      toast(`${code} removed from ${PERIODS[pid].label}`);
    });
  }

  function moveTo(code, from, to) {
    if (from === to) return;
    if (PERIODS[from].past) return restricted('Course cannot be moved out of a past term.');
    if (PERIODS[to].past) return restricted('Course cannot be moved into a past term.');
    const go = () => {
      plan[from] = plan[from].filter((c) => c !== code);
      plan[to].push(code);
      landed(code);
      toast(`${code} moved to ${PERIODS[to].label}`);
    };
    if (!isOffered(code, to)) {
      confirmBox(
        `Course not offered at Sydney campus this ${PERIODS[to].label.toLowerCase()}. Are you sure you want to move this course?`,
        () => {
          trap();
          go();
        }
      );
    } else go();
  }

  // ---------- drag between terms ----------
  function enableDrag(handle, code, from) {
    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const card = handle.closest('.course');
      const ghost = card.cloneNode(true);
      ghost.classList.add('ghost');
      ghost.style.width = card.offsetWidth + 'px';
      document.body.appendChild(ghost);
      card.classList.add('dragging');
      let target = null;

      const place = (ev) => {
        ghost.style.left = ev.clientX - 30 + 'px';
        ghost.style.top = ev.clientY - 20 + 'px';
        ghost.style.display = 'none';
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        ghost.style.display = '';
        const term = under && under.closest('.term');
        if (target && target !== term) target.classList.remove('drop');
        target = term;
        if (target) target.classList.add('drop');
        // Scroll the page when dragging near the top or bottom edge.
        if (ev.clientY < 60) window.scrollBy(0, -12);
        else if (ev.clientY > window.innerHeight - 60) window.scrollBy(0, 12);
      };
      const end = () => {
        document.removeEventListener('pointermove', place);
        document.removeEventListener('pointerup', end);
        document.removeEventListener('pointercancel', end);
        ghost.remove();
        card.classList.remove('dragging');
        if (target) {
          target.classList.remove('drop');
          moveTo(code, from, target.dataset.pid);
        }
      };
      place(e);
      document.addEventListener('pointermove', place);
      document.addEventListener('pointerup', end);
      document.addEventListener('pointercancel', end);
    });
  }

  // ---------- popups, banners, detail panel ----------
  function confirmBox(text, onOk) {
    $('#confirm-text').textContent = text;
    $('#confirm').hidden = false;
    $('#confirm-ok').onclick = () => {
      $('#confirm').hidden = true;
      onOk();
    };
    $('#confirm-cancel').onclick = () => ($('#confirm').hidden = true);
  }

  function restricted(text) {
    trap();
    $('#restricted-text').textContent = text;
    $('#restricted').hidden = false;
    clearTimeout(restricted.t);
    restricted.t = setTimeout(() => ($('#restricted').hidden = true), 2500);
  }

  function trap() {
    penalties += TRAP_PENALTY;
    $('#penalty').textContent = `-${penalties} points`;
    $('#penalty').hidden = false;
  }

  function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => (t.hidden = true), 1800);
  }

  function openDetail(code) {
    const c = COURSES[code];
    const pid = periodOf(code);
    const runs = ch.periods.map(([id]) => id).filter((id) => !PERIODS[id].past && isOffered(code, id));
    const groups = c.prereqs || [];
    const prereqHtml = groups.length
      ? groups
          .map((g) => {
            const met = g.some((pre) => (ch.completed || []).includes(pre));
            const label = g.length > 1 ? `Satisfy any one of ${g.length} options: ` : '';
            return `<li>${label}${g.join(' or ')}${met ? ' <span class="ok">✓ Completed</span>' : ''}</li>`;
          })
          .join('')
      : '<li>None</li>';
    $('#detail-body').innerHTML =
      `<h3>${code}</h3><p class="dname">${esc(c.name)}</p>` +
      `<dl><dt>Units of credit</dt><dd>${c.uoc}</dd>` +
      `<dt>Status</dt><dd>${pid ? (PERIODS[pid].past ? 'Completed' : 'Planned for ' + PERIODS[pid].label) : 'Not in plan'}</dd>` +
      `<dt>Runs in this plan</dt><dd>${runs.length ? runs.map((id) => PERIODS[id].label).join(', ') : 'Not offered in these periods'}</dd>` +
      `<dt>Campus</dt><dd>Sydney · In person</dd></dl>` +
      `<h4>Prerequisites</h4><ul>${prereqHtml}</ul>`;
    $('#detail').hidden = false;
  }

  // ---------- flow ----------
  function startChallenge() {
    ch = CHALLENGES[index];
    plan = {};
    limits = {};
    ch.periods.forEach(([pid, max]) => {
      plan[pid] = [...((ch.start || {})[pid] || [])];
      limits[pid] = max;
    });
    pending = new Set();
    addingTo = null;
    menuFor = null;
    penalties = 0;
    $('#penalty').hidden = true;
    startValid = 0;
    startValid = evaluate().valid;
    startedAt = Date.now();
    clearInterval(timerId);
    timerId = setInterval(tick, 250);
    tick();
    render();
    show('play');
  }

  function speedBonus(seconds) {
    // Each second costs a little more than the one before: 30 s keeps ~292, 90 s ~225, 180 s 0.
    const share = Math.max(0, 1 - Math.pow(seconds / SPEED_WINDOW_S, 2));
    return Math.round(SPEED_POINTS * share);
  }

  function tick() {
    const s = Math.floor((Date.now() - startedAt) / 1000);
    $('#timer').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · speed bonus ${speedBonus(s)}`;
  }

  function submitChallenge() {
    clearInterval(timerId);
    const ev = evaluate();
    const seconds = Math.round((Date.now() - startedAt) / 1000);
    const progressPts = Math.round(PROGRESS_POINTS * ev.progress);
    const bonus = Math.round(speedBonus(seconds) * ev.progress);
    const points = Math.max(0, progressPts + bonus - penalties);
    results.push({ title: ch.title, progress: ev.progress, seconds, points });

    $('#res-title').textContent = ev.done ? 'Nailed it!' : ev.progress > 0 ? 'Partly there' : 'Not quite';
    $('#res-points').textContent = `+${points} points`;
    $('#res-detail').innerHTML =
      `Goal: ${Math.round(ev.progress * 100)}% → ${progressPts}<br>` +
      `Speed (${seconds} s): ${bonus}` +
      (penalties ? `<br>Traps: −${penalties}` : '');
    $('#res-total').textContent = `Total so far: ${total()} points`;
    $('#btn-next').textContent = index + 1 < CHALLENGES.length ? 'Next challenge' : 'See my score';
    ch = null;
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

    $('#detail-close').onclick = () => ($('#detail').hidden = true);
    $('#btn-submit').onclick = () => confirmBox('Submit this challenge? You cannot come back to it.', submitChallenge);
    $('#btn-next').onclick = () => {
      index += 1;
      if (index < CHALLENGES.length) startChallenge();
      else finish();
    };

    const saved = localStorage.getItem('mps-result');
    if (saved) {
      show('final');
      showFinal(JSON.parse(saved));
      return;
    }

    $('#start-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = $('#nickname').value.trim();
      if (!name) return;
      try {
        const r = await fetch('/api/nickname?name=' + encodeURIComponent(name));
        const d = await r.json();
        if (!d.ok) {
          $('#nick-error').textContent = d.error;
          return;
        }
      } catch {}
      nickname = name;
      index = 0;
      startChallenge();
    });
    show('start');
  }

  init();
})();
