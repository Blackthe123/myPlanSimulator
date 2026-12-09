// Game logic: a copy of myPlan's Plan your Path and Courses pages, checks, scoring and screens.
(function () {
  const COURSES = window.COURSES;
  const PERIODS = window.PERIODS;
  const CHALLENGES = window.CHALLENGES;

  const PROGRESS_POINTS = 700;
  const SPEED_POINTS = 300;
  const SPEED_WINDOW_S = 180;
  const TRAP_PENALTY = 50;
  const PREREQ_DELAY_MS = 600;
  const PROGRAM = 'Electrical Engineering (Honours) [3707]';

  const $ = (sel) => document.querySelector(sel);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ---------- icons (simple line icons, drawn to match myPlan's) ----------
  const P = {
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    chevLeft: '<path d="M14 6l-6 6 6 6"/>',
    chevRight: '<path d="M10 6l6 6-6 6"/>',
    chevDown: '<path d="M6 9l6 6 6-6"/>',
    home: '<circle cx="12" cy="12" r="9.5"/><path d="M8 12.5l4-3.5 4 3.5M9.5 11.3V16h5v-4.7"/>',
    checkCircle: '<circle cx="12" cy="12" r="9.5"/><path d="M8 12.3l2.8 2.8L16.5 9"/>',
    aCircle: '<circle cx="12" cy="12" r="9.5"/><path d="M9 16.5l3-9 3 9M10 13.6h4"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.6-4.6"/>',
    help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.7v.6"/><circle cx="12" cy="17" r=".7" fill="currentColor"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14.5" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    mail: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14"/>',
    print: '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 2"/>',
    panel: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M14 5v14"/>',
    book: '<path d="M3.5 6h6a2.5 2.5 0 0 1 2.5 2.5V19a2 2 0 0 0-2-2H3.5zM20.5 6h-6A2.5 2.5 0 0 0 12 8.5V19a2 2 0 0 1 2-2h6.5z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="8" r=".7" fill="currentColor"/>',
    tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    filter: '<path d="M4 5h16l-6.2 7.5V19l-3.6-1.8v-4.7z"/>',
    tag: '<path d="M3.5 12V4h8l9 9-8 8z"/><circle cx="7.6" cy="8.1" r="1.2"/>',
    tags: '<path d="M3 11V4h7l8 8-7 7z"/><path d="M13 4l8 8-7 7"/><circle cx="6.6" cy="7.6" r="1.1"/>',
    bookmark: '<path d="M7 4h10v16l-5-3.5L7 20z"/>',
    sort: '<path d="M5 7h14M5 12h10M5 17h6"/>',
    grid: '<rect x="5" y="5" width="5.5" height="5.5" rx="1"/><rect x="13.5" y="5" width="5.5" height="5.5" rx="1"/><rect x="5" y="13.5" width="5.5" height="5.5" rx="1"/><rect x="13.5" y="13.5" width="5.5" height="5.5" rx="1"/>',
    list: '<path d="M9 7h11M9 12h11M9 17h11"/><circle cx="5" cy="7" r=".8" fill="currentColor"/><circle cx="5" cy="12" r=".8" fill="currentColor"/><circle cx="5" cy="17" r=".8" fill="currentColor"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    expand: '<path d="M8 10l4-4 4 4M8 14l4 4 4-4"/>',
  };
  const I = (name) =>
    `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;

  const screens = ['start', 'play', 'result', 'final'];
  let screen = 'start';
  function show(name) {
    screen = name;
    screens.forEach((s) => ($('#screen-' + s).hidden = s !== name));
    $('#brief').hidden = name !== 'play';
    closeDetail();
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
  let plan = {};           // periodId -> [codes]
  let pending = new Set(); // courses whose prerequisite check has not "run" yet
  let addingTo = null;     // periodId with the search box open
  let menuFor = null;      // periodId with the add menu open
  let opened = new Set();  // empty semester slots the player has opened
  let collapsed = new Set(); // collapsed years
  let startedAt = 0;
  let startValid = 0;
  let penalties = 0;
  let timerId = null;
  const results = [];

  let page = 'plan';       // plan | courses | pathways | programs
  let cTerm = null;        // Courses page: selected term filter
  let cQuery = '';
  let cCleared = false;
  let bannerClosed = false;

  // ---------- rules ----------
  const order = () => ch.periods.map(([id]) => id);
  const periodOf = (code) => Object.keys(plan).find((p) => plan[p].includes(code)) || null;
  const uocIn = (pid) => plan[pid].reduce((sum, c) => sum + COURSES[c].uoc, 0);
  const maxOf = (pid) => (ch.periods.find(([id]) => id === pid) || [])[1];
  const openPeriods = () => order().filter((id) => !PERIODS[id].past && !PERIODS[id].closed);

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
    if (!pending.has(code) && !prereqMet(code, pid)) tags.push('Prereqs Or Coreqs Missing');
    if (!isOffered(code, pid)) tags.push('Not Offered');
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
  const TITLES = { plan: 'Plan your Path', courses: 'Courses', pathways: 'Pathways', programs: 'Programs' };

  function render() {
    if (!ch) return;
    const ev = evaluate();
    $('#ch-count').textContent = `Challenge ${index + 1} of ${CHALLENGES.length}`;
    $('#ch-title').textContent = ch.title;
    $('#ch-story').textContent = ch.story;
    $('#ch-goal').textContent = ch.goal;
    $('#goal-progress').textContent = `Goal ${Math.round(ev.progress * 100)}%`;
    setPage(page);
    // Keep an open course search (text and focus) when the page redraws.
    const act = document.activeElement;
    const keep = act && act.matches && act.matches('.search input') ? { pid: act.dataset.pid, v: act.value } : null;
    const el = $('#page');
    if (page === 'plan') {
      el.innerHTML = planPage(ev);
      const inp = keep && document.querySelector(`.search input[data-pid="${keep.pid}"]`);
      if (inp) {
        inp.value = keep.v;
        inp.focus();
        searchResults(inp);
      }
    }
    else if (page === 'courses') {
      el.innerHTML = coursesPage();
      renderCourseList();
    } else if (page === 'pathways') el.innerHTML = pathwaysPage();
    else el.innerHTML = programsPage();
  }

  function setPage(p) {
    page = p;
    $('#page-title').textContent = screen === 'play' ? TITLES[p] : 'myPlan Simulator';
    document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('on', screen === 'play' && a.dataset.nav === p));
  }

  // ----- Plan your Path -----
  function planPage(ev) {
    return primaryCard() + pathwayRow() + yearsHtml(ev);
  }

  function primaryCard() {
    const all = order();
    const firstOpen = all.find((id) => !PERIODS[id].past);
    let done = 0, next = 0, later = 0;
    all.forEach((pid) => {
      const u = uocIn(pid);
      if (PERIODS[pid].past) done += u;
      else if (pid === firstOpen) next += u;
      else later += u;
    });
    const placed = Object.values(plan).flat();
    const left = ch.required.filter((c) => !placed.includes(c)).reduce((s, c) => s + COURSES[c].uoc, 0);
    const seg = (cls, n) => `<i class="${cls}" style="flex-grow:${n}"></i>`;
    return `<section class="panel pcard">
      <div class="ptop">
        <h2>Primary Plan <span class="more">•••</span></h2>
        <div class="ptools">
          <button class="tool" type="button" data-deco="Downloads are turned off in the practice copy." aria-label="Download">${I('download')}</button>
          <button class="tool" type="button" data-deco="Printing is turned off in the practice copy." aria-label="Print">${I('print')}</button>
          <button class="tool wide" type="button" data-deco="Plan history is not part of this game." aria-label="History">${I('clock')}</button>
          <button class="tool blue" type="button" data-deco="Tap a course to open its details panel." aria-label="Details panel">${I('panel')}</button>
        </div>
      </div>
      <p class="prog">${I('book')}<span>${PROGRAM} (Specialisation [Bachelor Of Engineering (Honours)]: Electrical Engineering [ELECAH3707])</span></p>
      <button class="link addprog" type="button" data-deco="You only need one program for this game.">+ Add program to plan</button>
      <p class="uoc-label">units of credit</p>
      <div class="ubar">${seg('g', done)}${seg('o1', next)}${seg('o2', later)}${seg('gr', left || (done + next + later ? 0 : 1))}</div>
      <div class="ulegend">
        <span title="Completed"><i class="dot g"></i>${done}</span>
        <span title="Next term"><i class="dot o1"></i>${next}</span>
        <span title="Planned later"><i class="dot o2"></i>${later}</span>
        <span title="Still to plan"><i class="dot gr"></i>${left}</span>
      </div>
    </section>`;
  }

  function pathwayRow() {
    const start = `T1 ${ch.startYear || 2026} Start`;
    return `<div class="pathway">
      <div>
        <p class="ap">APPLIED PATHWAY: ${I('info')}</p>
        <button class="link" type="button" data-deco="The pathway is fixed for this game.">Electrical Engineering - 3707 - Electrical Engineering - ELECAH - ${start}</button>
        <button class="link" type="button" data-deco="You only need one pathway for this game.">add another pathway</button>
      </div>
      <div class="pw-tools"><span class="kebab">⋮</span><div class="pw-box"><span>${I('close')}</span><span>${I('expand')}</span></div></div>
    </div>`;
  }

  function yearsHtml(ev) {
    const years = [];
    ch.periods.forEach(([pid, max]) => {
      const y = Number(pid.split('-')[1]);
      let g = years.find((x) => x.y === y);
      if (!g) years.push((g = { y, items: [] }));
      g.items.push([pid, max]);
    });
    const activeYear = (years.find((g) => g.items.some(([pid]) => !PERIODS[pid].past)) || {}).y;
    return years
      .map((g) => {
        const codes = g.items.flatMap(([pid]) => plan[pid]);
        const uoc = codes.reduce((s, c) => s + COURSES[c].uoc, 0);
        const allPast = g.items.every(([pid]) => PERIODS[pid].past);
        const isCollapsed = collapsed.has(g.y);
        const n = g.y - (ch.startYear || 2026) + 1;
        const head = `<div class="yhead">
          <button class="ytoggle" type="button" data-act="year" data-year="${g.y}" aria-expanded="${!isCollapsed}">Year ${n} ${I(isCollapsed ? 'chevRight' : 'chevDown')}</button>
          ${allPast ? `<span class="ytick">${I('tick')}</span>` : ''}
          <span class="chip">${codes.length} Course${codes.length === 1 ? '' : 's'}</span>
          <span class="chip">${uoc} Units Of Credit</span>
          ${!codes.length && !allPast && !ch.placeholders ? '<button class="link" type="button" data-deco="Keep every year for this challenge.">remove year</button>' : ''}
        </div>`;
        const body = isCollapsed
          ? ''
          : `<div class="ybody${g.y === activeYear ? ' active' : ''}">
              <div class="terms">${g.items.map(([pid, max]) => termCard(pid, max, ev)).join('')}</div>
              ${allPast ? '' : '<button class="link" type="button" data-deco="You will not need extra terms for this challenge.">+ add additional terms</button>'}
            </div>`;
        return `<section class="year${allPast ? ' ydone' : ''}">${head}${body}</section>`;
      })
      .join('');
  }

  function termCard(pid, max, ev) {
    const T = PERIODS[pid];
    const n = plan[pid].length;
    const u = uocIn(pid);
    // Empty semesters show as a dashed slot, as in myPlan, until opened.
    if (!T.past && !T.closed && !n && pid.startsWith('S') && !opened.has(pid) && addingTo !== pid && menuFor !== pid)
      return `<button class="term slot" type="button" data-pid="${pid}" data-act="slot">+ ${T.label}</button>`;

    const cls = 'term' + (T.closed ? ' closed' : '') + (ev.over.includes(pid) ? ' over' : '');
    const sub = T.past
      ? `${u} Units Of Credit Attempted, ${u} Units Of Credit Earned`
      : `${u} Units Of Credit <span class="max">(max ${max})</span>`;
    const ph = ch.placeholders && ch.placeholders[pid];
    const phCount = ph ? Math.max(0, ph[1] - n) : 0;
    const placeholders = Array.from({ length: phCount })
      .map(() => `<button class="req" type="button" data-act="req" data-pid="${pid}">${esc(ph[0])}<br><span class="pill rec">Recommended</span></button>`)
      .join('');
    const courses = plan[pid].map((code) => courseCard(code, pid)).join('');

    let add = '';
    if (!T.past) {
      if (addingTo === pid)
        add = `<div class="search">
          <input type="search" placeholder="search for course to add" autocomplete="off" data-pid="${pid}" aria-label="Search for a course to add to ${T.label}">
          <button type="button" class="cancel" data-act="cancel">Cancel</button><div class="results"></div></div>`;
      else
        add = `<div class="addwrap"><button class="ofbtn" type="button" data-act="add" data-pid="${pid}">+ Add to ${T.label}</button>${
          menuFor === pid
            ? `<div class="add-menu"><button type="button" data-act="specific" data-pid="${pid}">Specific Course</button><button type="button" disabled>Requirement</button><button type="button" disabled>Activity</button></div>`
            : ''
        }</div>`;
    }

    return `<section class="${cls}" data-pid="${pid}">
      <h3>${T.label}${T.past ? I('tick') : ''}</h3>
      <p class="tsub">${sub}</p>
      ${T.past ? '' : `<div class="campus">Sydney ${I('chevDown')}</div>`}
      ${T.closed ? '<p class="closed-note">This term will not run after the move to semesters.</p>' : ''}
      <div class="clist">${courses}${placeholders}${!courses && !placeholders ? '<p class="none">NO COURSES</p>' : ''}</div>
      ${add}
    </section>`;
  }

  function courseCard(code, pid) {
    const c = COURSES[code];
    const T = PERIODS[pid];
    const red = tagsFor(code, pid).map((t) => `<span class="pill red">${t}</span>`).join('');
    const sect = T.past ? '' : `<div class="sect">${I('calendar')} UNSPECIFIED SECTION</div>`;
    return `<div class="course${T.past ? ' past' : ''}" data-code="${code}" data-pid="${pid}" tabindex="0" role="button" aria-label="${code} ${esc(c.name)}">
      <span class="grip" aria-hidden="true" title="Drag to move">⠿</span>
      <div class="ccode">${code}</div><div class="cname">${esc(c.name)}</div>${sect}${red ? `<div class="pills">${red}</div>` : ''}
    </div>`;
  }

  function searchResults(input) {
    const q = input.value.trim().toLowerCase();
    const pid = input.dataset.pid;
    const box = input.parentElement.querySelector('.results');
    if (q.length < 2) return (box.innerHTML = '');
    const hits = Object.keys(COURSES)
      .filter((code) => (code + ' ' + COURSES[code].name).toLowerCase().includes(q))
      .filter((code) => !periodOf(code))
      .slice(0, 8);
    box.innerHTML = hits.length
      ? hits.map((code) => `<button type="button" data-act="pick" data-code="${code}" data-pid="${pid}">${highlight(`${code} ${COURSES[code].name}`, q)}</button>`).join('')
      : '<p class="none">No matches</p>';
  }

  function highlight(text, q) {
    const i = text.toLowerCase().indexOf(q);
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<b>' + esc(text.slice(i, i + q.length)) + '</b>' + esc(text.slice(i + q.length));
  }

  // ----- Courses (works: add courses from here) -----
  function coursesPage() {
    const open = openPeriods();
    const tiles = open
      .map((pid) => `<button class="tile${pid === cTerm ? ' on' : ''}" type="button" data-act="tile" data-pid="${pid}">${PERIODS[pid].label}</button>`)
      .join('');
    const deco = (label, extra = '') => `<button class="fbtn${extra}" type="button" data-deco="Only the Terms filter works in this game.">${label}</button>`;
    return `<div class="xwrap">
      <section class="panel filters">
        <div class="frow">
          <div>
            <p class="flabel">Keywords</p>
            <label class="inbox">${I('search')}<input id="ckw" type="search" placeholder="Course code, title, keywords..." value="${esc(cQuery)}" autocomplete="off"></label>
            <label class="chk"><input id="ccleared" type="checkbox"${cCleared ? ' checked' : ''}> Only with cleared prerequisites</label>
          </div>
          <div>
            <p class="flabel">${I('filter')} Filters</p>
            <div class="fbtns">
              <button class="fbtn${cTerm ? ' on' : ''}" type="button" data-act="${cTerm ? 'clear-term' : 'first-term'}">Terms${cTerm ? ' ✕' : ''}</button>
              <button class="fbtn on" type="button" data-deco="This game only shows Electrical Engineering courses.">Counts for ✕</button>
              ${deco('Availability')}${deco('Section', ' extra')}${deco('Instructor', ' extra')}${deco('School', ' extra')}
              ${deco('Attributes', ' extra')}<button class="fbtn on" type="button" data-deco="All courses in this game are at Sydney.">Campus</button>${deco('Delivery Mode', ' extra')}${deco('More Filters')}
            </div>
          </div>
        </div>
        <div class="fchips">
          ${cTerm ? `<button class="fchip" type="button" data-act="clear-term">${PERIODS[cTerm].label} ✕</button>` : ''}
          <span class="fchip">counts for ${PROGRAM} ✕</span>
          <span class="fchip">at Sydney</span>
          <span class="fchip">Career: Undergraduate ✕</span>
          <button class="fchip plain" type="button" data-act="reset">reset all filters</button>
        </div>
      </section>
      <button class="ofbtn sched" type="button" data-deco="Class times are not part of this game.">Available Schedules ${I('chevDown')}</button>
      <div class="tiles">${tiles}</div>
      <section class="panel listp">
        <div class="lhead"><h2 id="ccount"></h2><div class="views"><span>${I('sort')}</span><span class="on">${I('grid')}</span><span>${I('list')}</span></div></div>
        <div id="clist" class="cgrid"></div>
      </section>
    </div>`;
  }

  function renderCourseList() {
    const list = $('#clist');
    if (!list) return;
    const ref = cTerm || openPeriods()[0];
    const q = cQuery.trim().toLowerCase();
    const codes = Object.keys(COURSES)
      .filter((c) => COURSES[c].uoc > 0)
      .filter((c) => !cTerm || isOffered(c, cTerm))
      .filter((c) => !q || (c + ' ' + COURSES[c].name).toLowerCase().includes(q))
      .filter((c) => !cCleared || (ref && prereqMet(c, ref)));
    $('#ccount').textContent = `${codes.length} course${codes.length === 1 ? '' : 's'}${cTerm ? ' in ' + PERIODS[cTerm].label : ''}`;
    list.innerHTML = codes.length
      ? codes
          .map((code) => {
            const at = periodOf(code);
            const pill = at
              ? `<span class="pill blue">In plan · ${PERIODS[at].label}</span>`
              : ref && prereqMet(code, ref)
              ? `<span class="pill green">${I('tick')} Prerequisites cleared</span>`
              : '<span class="pill grey">Prerequisites not cleared</span>';
            return `<button class="ccard" type="button" data-act="ccard" data-code="${code}">
              <span class="cc">${code}</span><span class="ct">${esc(COURSES[code].name)}</span>
              <span class="cu">${String(COURSES[code].uoc).padStart(2, '0')} units of credit</span>${pill}</button>`;
          })
          .join('')
      : '<p class="none">No courses match these filters.</p>';
  }

  // ----- Pathways and Programs (look only) -----
  const PATHWAYS = [
    ['Electrical Engineering - 3707 - Electrical Engineering - ELECAH - T1 2025 Start', '9 terms · 8 courses · 16 choices'],
    ['Electrical Engineering - 3707 - Electrical Engineering - ELECAH - T2 2025 Start', '9 terms · 8 courses · 16 choices'],
    ['Electrical Engineering - 3707 - Electrical Engineering - ELECAH - T3 2025 Start', '8 terms · 7 courses · 15 choices'],
    ['Electrical Engineering - 3707 - Electrical Engineering - ELECAH - S1 2028 Start', '6 periods · 8 courses · 14 choices'],
    ['Electrical Engineering - 3707 - Photovoltaics and Solar Energy - SOLAAH - T1 2025 Start', '9 terms · 9 courses · 15 choices'],
    ['Electrical Engineering - 3707 - Telecommunications - TELEAH - T1 2025 Start', '9 terms · 9 courses · 15 choices'],
    ['Electrical Engineering - 3707 - Electrical Engineering - ELECAH - Part Time', '15 terms · 9 courses · 15 choices'],
    ['Electrical Engineering - 3707 - Electrical Engineering - ELECAH - Co-op', '12 terms · 9 courses · 15 choices'],
  ];

  function pathwaysPage() {
    const cards = PATHWAYS.map(
      ([t, m]) => `<button class="pwcard" type="button" data-deco="Pathways are look-only in this game. Your plan already has one applied.">
        <span class="pwt">${esc(t)}</span><span class="pwm">by EET Student Centre<br>${m}</span>
        <span class="pwm">${PROGRAM} • EY2025</span><span class="pwtag">${I('tag')} Specialisation: Electrical Engineering</span></button>`
    ).join('');
    return `<div class="xwrap">
      <section class="panel filters">
        <div class="frow">
          <div><p class="flabel">Keywords</p><label class="inbox"><input type="search" placeholder="Pathway name, program, created by..." data-deco-input></label></div>
          <div><p class="flabel">${I('filter')} Filters</p><div class="fbtns">
            <button class="fbtn" type="button" data-deco="Pathways are look-only in this game.">Program</button>
            <button class="fbtn" type="button" data-deco="Pathways are look-only in this game.">Eligibility</button></div></div>
        </div>
      </section>
      <section class="panel psect" style="margin-top:30px">
        <div class="psect-head"><div><h2>${PROGRAM}</h2><p>Pathways that include ${PROGRAM}</p></div>
          <div class="right"><button class="link" type="button" data-deco="Pathways are look-only in this game.">12 pathways &gt;</button><span class="tagbox">${I('tags')}</span></div></div>
        <div class="pgrid">${cards}</div>
      </section>
      <section class="panel psect" style="margin-top:30px">
        <div class="psect-head"><div><h2>All Pathways</h2><p>Pathways you can view</p></div>
          <div class="right"><button class="link" type="button" data-deco="Pathways are look-only in this game.">84 pathways &gt;</button><span class="tagbox">${I('tags')}</span></div></div>
      </section>
    </div>`;
  }

  const PROGRAMS = [
    ['Bachelor Degree (Honours)', 'Engineering (Honours) [3707]', 'School of Elec Eng &amp; Telecom<br>Faculty of Engineering'],
    ['Bachelor Degree (Honours)', 'Engineering (Honours) / Commerce [3764]', 'Faculty of Engineering<br>UNSW Business School'],
    ['Bachelor Degree (Honours)', 'Engineering (Honours) / Science [3767]', 'Faculty of Engineering<br>Faculty of Science'],
    ['Bachelor Degree (Honours)', 'Engineering (Honours) / Arts [3762]', 'Faculty of Engineering<br>Faculty of Arts, Design &amp; Arch'],
    ['Bachelor Degree (Pass)', 'Computer Science [3778]', 'School of Computer Sci &amp; Eng<br>Faculty of Engineering'],
    ['Bachelor Degree (Pass)', 'Science [3970]', 'Faculty of Science'],
    ['Bachelor Degree (Honours)', 'Engineering (Honours) / Engineering Science [3768]', 'Faculty of Engineering'],
    ['Master by Coursework', 'Engineering Science [8338]', 'School of Elec Eng &amp; Telecom<br>Faculty of Engineering'],
  ];

  function programsPage() {
    const art = `<svg width="200" height="130" viewBox="0 0 200 130" aria-hidden="true"><path d="M8 14h40" stroke="#c9d3df" stroke-width="2"/><rect x="8" y="28" width="96" height="14" rx="7" fill="#3b82f6"/><circle cx="62" cy="62" r="7" fill="none" stroke="#2a2f36" stroke-width="2.5"/><path d="M67 67l6 6" stroke="#2a2f36" stroke-width="2.5"/><path d="M40 116h150" stroke="#c9d3df" stroke-width="2"/><rect x="130" y="40" width="44" height="70" rx="4" fill="#fff" stroke="#c9d3df" stroke-width="2"/><path d="M138 54h28M138 66h28M138 78h18" stroke="#9aa1ab" stroke-width="2"/></svg>`;
    const cards = PROGRAMS.map(
      ([t, n, s]) => `<button class="prgcard" type="button" data-deco="Programs are look-only in this game."><span class="pt">${t}</span><span class="pn">${n}</span><span class="ps">${s}</span></button>`
    ).join('');
    return `<div class="xwrap">
      ${bannerClosed ? '' : `<section class="banner">${art}<div><h2>Explore programs and plan your path</h2><p>Discover programs you're interested in. Start by searching for a specific program to see its requirements and get recommendations on the best paths to graduation based on the courses you want to take.</p></div><button class="x" type="button" data-act="close-banner" aria-label="Close">×</button></section>`}
      <section class="panel filters">
        <div class="frow">
          <div><p class="flabel">Keywords</p><label class="inbox">${I('search')}<input type="search" placeholder="Program name, school, created by..." data-deco-input></label></div>
          <div><p class="flabel">${I('filter')} Filters</p><div class="fbtns">
            <button class="fbtn" type="button" data-deco="Programs are look-only in this game.">Offered By</button>
            <button class="fbtn" type="button" data-deco="Programs are look-only in this game.">Type</button>
            <button class="fbtn" type="button" data-deco="Programs are look-only in this game.">Level</button></div></div>
        </div>
        <div class="fchips"><span class="none-sel">No Selected Filter</span></div>
      </section>
      <section class="panel listp">
        <div class="lhead"><h2>${PROGRAMS.length} programs</h2><div class="views single"><span>${I('sort')}</span></div></div>
        <div class="cgrid">${cards}</div>
      </section>
    </div>`;
  }

  // ---------- actions ----------
  function tryAdd(code, pid) {
    const doAdd = () => {
      plan[pid].push(code);
      addingTo = null;
      landed(code);
      toast(`${code} added to ${PERIODS[pid].label}`);
    };
    if (PERIODS[pid].past) return restricted('Course cannot be added to a past term.');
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
      if (ch && page === 'plan') render();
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
      opened.add(to);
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
  // Mouse: drag the whole card. Touch: drag the ⠿ handle, so the page still scrolls.
  function startDrag(e, card) {
    const code = card.dataset.code;
    const from = card.dataset.pid;
    const x0 = e.clientX;
    const y0 = e.clientY;
    let ghost = null;
    let target = null;

    const begin = () => {
      ghost = card.cloneNode(true);
      ghost.classList.add('ghost');
      ghost.style.width = card.offsetWidth + 'px';
      document.body.appendChild(ghost);
      card.classList.add('dragging');
    };
    const place = (ev) => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
        begin();
      }
      ev.preventDefault();
      ghost.style.left = ev.clientX - 30 + 'px';
      ghost.style.top = ev.clientY - 20 + 'px';
      ghost.style.display = 'none';
      const under = document.elementFromPoint(ev.clientX, ev.clientY);
      ghost.style.display = '';
      const term = under && under.closest('.term');
      if (target && target !== term) target.classList.remove('drop');
      target = term;
      if (target) target.classList.add('drop');
      if (ev.clientY < 130) window.scrollBy(0, -14);
      else if (ev.clientY > window.innerHeight - 70) window.scrollBy(0, 14);
    };
    const end = () => {
      document.removeEventListener('pointermove', place);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      if (!ghost) return openDetail(code); // a tap or click, not a drag
      ghost.remove();
      card.classList.remove('dragging');
      dragJustEnded = true;
      setTimeout(() => (dragJustEnded = false), 50);
      if (target) {
        target.classList.remove('drop');
        moveTo(code, from, target.dataset.pid);
      }
    };
    document.addEventListener('pointermove', place, { passive: false });
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  }
  let dragJustEnded = false;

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
    $('#penalty').textContent = `−${penalties} points`;
    $('#penalty').hidden = false;
  }

  function toast(text, info) {
    const t = $('#toast');
    t.textContent = text;
    t.style.background = info ? '#3d4450' : '';
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => (t.hidden = true), info ? 2200 : 1800);
  }

  function openDetail(code, suggest) {
    if (!ch) return;
    const c = COURSES[code];
    const pid = periodOf(code);
    const runs = order().filter((id) => !PERIODS[id].past && isOffered(code, id));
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
    const opt = (ids, sel) => ids.map((id) => `<option value="${id}"${id === sel ? ' selected' : ''}>${PERIODS[id].label}</option>`).join('');
    let actions;
    if (pid) {
      const others = order().filter((id) => id !== pid);
      actions = `<label for="d-move">Move to</label>
        <div class="row"><select id="d-move">${opt(others, others.find((id) => !PERIODS[id].past))}</select><button id="d-move-go" class="btn blue" type="button">Move</button></div>
        <button id="d-remove" class="btn danger" type="button">Remove from plan</button>`;
    } else {
      const targets = order().filter((id) => !PERIODS[id].past);
      const sel = suggest && targets.includes(suggest) ? suggest : runs[0] || targets[0];
      actions = `<label for="d-add">Add to</label>
        <div class="row"><select id="d-add">${opt(targets, sel)}</select><button id="d-add-go" class="btn blue" type="button">Add</button></div>`;
    }
    $('#detail-body').innerHTML =
      `<p class="dcode">${code}</p><h3>${esc(c.name)}</h3>` +
      `<dl><dt>Units of credit</dt><dd>${c.uoc}</dd>` +
      `<dt>Status</dt><dd>${pid ? (PERIODS[pid].past ? 'Completed in ' + PERIODS[pid].label : 'Planned for ' + PERIODS[pid].label) : 'Not in plan'}</dd>` +
      `<dt>Runs in this plan</dt><dd>${runs.length ? runs.map((id) => PERIODS[id].label).join(', ') : 'Not offered in these periods'}</dd>` +
      `<dt>Campus</dt><dd>Sydney · In person</dd></dl>` +
      `<h4>Prerequisites</h4><ul>${prereqHtml}</ul><div class="dact">${actions}</div>`;
    $('#detail').hidden = false;
    if (pid) {
      $('#d-move-go').onclick = () => {
        const to = $('#d-move').value;
        closeDetail();
        moveTo(code, pid, to);
      };
      $('#d-remove').onclick = () => {
        closeDetail();
        askRemove(code, pid);
      };
    } else {
      $('#d-add-go').onclick = () => {
        const to = $('#d-add').value;
        closeDetail();
        tryAdd(code, to);
      };
    }
  }
  function closeDetail() {
    $('#detail').hidden = true;
  }

  // ---------- one set of listeners for everything on the page ----------
  function wire() {
    const pg = $('#page');

    pg.addEventListener('pointerdown', (e) => {
      const card = e.target.closest('.course');
      if (!card || e.button > 0) return;
      if (e.pointerType !== 'mouse' && !e.target.closest('.grip')) return; // touch: tap opens details
      e.preventDefault();
      startDrag(e, card);
    });

    pg.addEventListener('click', (e) => {
      const card = e.target.closest('.course');
      if (card) {
        // Mouse clicks are handled by the drag code; this is for taps and keyboard.
        if (!dragJustEnded && (e.pointerType !== 'mouse' || e.detail === 0)) openDetail(card.dataset.code);
        return;
      }
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const pid = el.dataset.pid;
      switch (el.dataset.act) {
        case 'year':
          const y = Number(el.dataset.year);
          collapsed.has(y) ? collapsed.delete(y) : collapsed.add(y);
          return render();
        case 'add':
          menuFor = menuFor === pid ? null : pid;
          addingTo = null;
          return render();
        case 'slot':
          opened.add(pid);
          menuFor = pid;
          addingTo = null;
          return render();
        case 'specific':
        case 'req':
          menuFor = null;
          addingTo = pid;
          render();
          const input = document.querySelector('.search input');
          if (input) input.focus();
          return;
        case 'cancel':
          addingTo = null;
          return render();
        case 'pick':
          return tryAdd(el.dataset.code, pid);
        case 'tile':
          cTerm = pid;
          return render();
        case 'clear-term':
          cTerm = null;
          return render();
        case 'first-term':
          cTerm = openPeriods()[0] || null;
          return render();
        case 'reset':
          cTerm = null;
          cQuery = '';
          cCleared = false;
          $('#gsearch').value = '';
          return render();
        case 'ccard':
          return openDetail(el.dataset.code, cTerm);
        case 'close-banner':
          bannerClosed = true;
          return render();
      }
    });

    pg.addEventListener('keydown', (e) => {
      const card = e.target.closest('.course');
      if (card && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        openDetail(card.dataset.code);
      }
    });

    pg.addEventListener('input', (e) => {
      if (e.target.matches('.search input')) searchResults(e.target);
      else if (e.target.id === 'ckw') {
        cQuery = e.target.value;
        renderCourseList();
      }
    });
    pg.addEventListener('change', (e) => {
      if (e.target.id === 'ccleared') {
        cCleared = e.target.checked;
        renderCourseList();
      }
    });

    // Close the add menu when tapping elsewhere.
    document.addEventListener('click', (e) => {
      if (menuFor && e.target.isConnected && !e.target.closest('.addwrap') && !e.target.closest('[data-act=slot]')) {
        menuFor = null;
        if (ch && page === 'plan') render();
      }
    });

    // Decorative buttons and links say why they do nothing.
    document.addEventListener('click', (e) => {
      const d = e.target.closest('[data-deco]');
      if (!d) return;
      e.preventDefault();
      toast(d.dataset.deco, true);
    });
    document.addEventListener('focusin', (e) => {
      if (e.target.matches('[data-deco-input]')) {
        e.target.blur();
        toast('Search is look-only on this page. Try the Courses page.', true);
      }
    });

    // Sidebar navigation.
    document.querySelectorAll('[data-nav]').forEach((a) =>
      a.addEventListener('click', (e) => {
        e.preventDefault();
        const to = a.dataset.nav;
        if (screen !== 'play') return toast('Start the game first!', true);
        if (to === 'home' || to === 'progress') return toast('Not part of this game. Use Plan your Path or Courses.', true);
        closeMenu();
        addingTo = null;
        menuFor = null;
        page = to;
        render();
        window.scrollTo(0, 0);
      })
    );
    $('#explore').onclick = () => {
      const list = $('#explore-list');
      list.hidden = !list.hidden;
      $('#explore').setAttribute('aria-expanded', String(!list.hidden));
    };
    const openMenu = () => {
      $('#side').classList.add('open');
      $('#scrim').hidden = false;
    };
    const closeMenu = () => {
      $('#side').classList.remove('open');
      $('#scrim').hidden = true;
    };
    $('#hamb').onclick = openMenu;
    $('#scrim').onclick = closeMenu;
    $('#side-close').onclick = closeMenu;

    // Top search jumps to the Courses page.
    $('#gsearch').addEventListener('input', (e) => {
      if (screen !== 'play') return;
      cQuery = e.target.value;
      cTerm = null; // search every term, like myPlan's top search
      if (page !== 'courses') {
        page = 'courses';
        render();
      } else {
        const kw = $('#ckw');
        if (kw) kw.value = cQuery;
        renderCourseList();
      }
    });

    document.querySelectorAll('[data-close-detail]').forEach((b) => (b.onclick = closeDetail));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDetail();
    });

    $('#brief-toggle').onclick = () => {
      const more = $('#brief-more');
      more.hidden = !more.hidden;
      $('#brief-toggle').textContent = more.hidden ? 'Show goal ▾' : 'Hide goal ▴';
      $('#brief-toggle').setAttribute('aria-expanded', String(!more.hidden));
    };
  }

  // ---------- flow ----------
  function startChallenge() {
    ch = CHALLENGES[index];
    plan = {};
    ch.periods.forEach(([pid]) => (plan[pid] = [...((ch.start || {})[pid] || [])]));
    pending = new Set();
    opened = new Set();
    addingTo = null;
    menuFor = null;
    page = 'plan';
    cTerm = null;
    cQuery = '';
    cCleared = false;
    $('#gsearch').value = '';
    // Years that are fully in the past start folded, as in myPlan.
    collapsed = new Set();
    const years = [...new Set(ch.periods.map(([pid]) => Number(pid.split('-')[1])))];
    years.forEach((y) => {
      if (ch.periods.filter(([pid]) => Number(pid.split('-')[1]) === y).every(([pid]) => PERIODS[pid].past)) collapsed.add(y);
    });
    penalties = 0;
    $('#penalty').hidden = true;
    $('#brief-more').hidden = false;
    $('#brief-toggle').textContent = 'Hide goal ▴';
    startValid = 0;
    startValid = evaluate().valid;
    startedAt = Date.now();
    clearInterval(timerId);
    timerId = setInterval(tick, 250);
    show('play');
    tick();
    render();
  }

  function speedBonus(seconds) {
    // Each second costs a little more than the one before: 30 s keeps ~292, 90 s ~225, 180 s 0.
    const share = Math.max(0, 1 - Math.pow(seconds / SPEED_WINDOW_S, 2));
    return Math.round(SPEED_POINTS * share);
  }

  function tick() {
    const s = Math.floor((Date.now() - startedAt) / 1000);
    $('#timer').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · speed +${speedBonus(s)}`;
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
    setPage(page);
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
    document.querySelectorAll('[data-icon]').forEach((el) => (el.outerHTML = I(el.dataset.icon).replace('class="ic"', `class="ic ${el.className}"`)));
    const now = new Date();
    const fmt = (d) => d.toLocaleString('en-AU', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
    $('#refreshed').textContent = fmt(new Date(now - 10 * 3600e3));
    $('#indexed').textContent = fmt(new Date(now - 3600e3));
    wire();

    try {
      const cfg = await (await fetch('/api/config')).json();
      $('#prize-score').textContent = cfg.prizeScore;
    } catch {}

    $('#btn-submit').onclick = () => confirmBox('Submit this challenge? You cannot come back to it.', submitChallenge);
    $('#btn-next').onclick = () => {
      index += 1;
      if (index < CHALLENGES.length) startChallenge();
      else finish();
    };

    const saved = localStorage.getItem('mps-result');
    if (saved) {
      show('final');
      setPage('plan');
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
      $('#avatar').textContent = name.slice(0, 2).toUpperCase();
      index = 0;
      startChallenge();
    });
    show('start');
    setPage('plan');
  }

  init();
})();
