// Courses, teaching periods, challenges and scoring.
// Shared by the game in the browser and the Edge Functions that score it, so both use
// exactly the same rules. The build copies this file into the site.
//
// THE STORY: the four challenges follow Adam, a made-up international student on a student
// visa doing the Bachelor of Engineering (Honours) in Electrical Engineering (3707), who
// starts in Term 1 2025 (see the Courses tab of the "myPlan Simulation Game" doc).
//
// DATA: course names, slots and UoC follow the Courses tab (UNSW's 3707 progression plan and
// the 2026 timetable). Prerequisites and offerings marked "to confirm" in that tab, and every
// 2028 offering (semesters, Summer and Winter terms), are MADE UP for the game and must be
// checked with the EET school. Thesis rules follow the EET transition draft:
//   start thesis T1/T2 2027 -> ELEC4951, ELEC4952, ELEC4953 (4 UoC each)
//   start thesis T3 2027 or later -> ELEC4120, ELEC4121 (6 UoC each)

// prereqs: done or planned in an EARLIER period. coreqs: the same period or earlier.
// Both are lists of groups; every group must be met, and a group is met by any one course in it.
export const COURSES = {
  // Year 1
  DESN1000: { name: 'Introduction to Engineering Design and Innovation', uoc: 6 },
  ELEC1111: { name: 'Electrical Circuit Fundamentals', uoc: 6 },
  MATH1131: { name: 'Mathematics 1A', uoc: 6 },
  MATH1141: { name: 'Higher Mathematics 1A', uoc: 6 },
  PHYS1121: { name: 'Physics 1A', uoc: 6 },
  MATH1231: { name: 'Mathematics 1B', uoc: 6, prereqs: [['MATH1131', 'MATH1141']] },
  COMP1511: { name: 'Programming Fundamentals', uoc: 6 },
  PHYS1231: { name: 'Higher Physics 1B', uoc: 6, prereqs: [['PHYS1121']] },
  COMP1521: { name: 'Computer Systems Fundamentals', uoc: 6, prereqs: [['COMP1511']] },
  // Year 2
  ELEC2141: { name: 'Digital Circuit Design', uoc: 6, coreqs: [['ELEC1111']] },
  ELEC2134: { name: 'Circuits and Signals', uoc: 6, coreqs: [['ELEC1111']] },
  MATH2099: { name: 'Mathematics 2B', uoc: 6, prereqs: [['MATH1231']] },
  DESN2000: { name: 'Engineering Design 2', uoc: 6, prereqs: [['DESN1000']] },
  ELEC2133: { name: 'Analogue Electronics', uoc: 6, prereqs: [['ELEC1111']] },
  MATH2069: { name: 'Mathematics 2A', uoc: 6, prereqs: [['MATH1231']] },
  // Year 3
  ELEC3104: { name: 'Digital Signal Processing', uoc: 6, prereqs: [['ELEC2134']] },
  ELEC3115: { name: 'Electromagnetic Engineering', uoc: 6, prereqs: [['ELEC2134']] },
  ELEC3106: { name: 'Electronics', uoc: 6, prereqs: [['ELEC2133']] },
  TELE3113: { name: 'Analogue and Digital Communications', uoc: 6, prereqs: [['ELEC2134']] },
  ELEC3117: { name: 'Electrical Engineering Design', uoc: 6, prereqs: [['ELEC2133']] },
  ELEC3114: { name: 'Control Systems', uoc: 6, prereqs: [['ELEC2134']] },
  ELEC3105: { name: 'Electrical Energy', uoc: 6, prereqs: [['ELEC2134']] },
  // Year 4 and electives
  ELEC4122: { name: 'Strategic Leadership and Ethics', uoc: 6 },
  ELEC4123: { name: 'Electrical Design Proficiency', uoc: 6, prereqs: [['ELEC3117']] },
  ELEC4614: { name: 'Power Electronics', uoc: 6, prereqs: [['ELEC3106']] },
  ELEC4621: { name: 'Advanced Digital Signal Processing', uoc: 6, prereqs: [['ELEC3104']] },
  // Thesis: old (terms) and new (semesters)
  ELEC4951: { name: 'Research Thesis A', uoc: 4, prereqs: [['ELEC3117']] },
  ELEC4952: { name: 'Research Thesis B', uoc: 4, prereqs: [['ELEC4951']] },
  ELEC4953: { name: 'Research Thesis C', uoc: 4, prereqs: [['ELEC4952']] },
  ELEC4120: { name: 'Thesis A', uoc: 6, prereqs: [['ELEC3117']] },
  ELEC4121: { name: 'Thesis B', uoc: 6, prereqs: [['ELEC4120']] },
};

// Teaching periods. Ids are "<kind>-<year>": T = term, S = semester, U = Summer, W = Winter.
// past: the period is over (green tick, courses can't move in or out).
// closed: a term in 2028 that no longer runs after the move to semesters.
export const PERIODS = {
  'T1-2025': { label: 'Term 1 2025' },
  'T2-2025': { label: 'Term 2 2025' },
  'T3-2025': { label: 'Term 3 2025' },
  'T1-2026': { label: 'Term 1 2026' },
  'T2-2026': { label: 'Term 2 2026' },
  'T2-2027': { label: 'Term 2 2027', past: true },
  'T3-2027': { label: 'Term 3 2027' },
  'T1-2028': { label: 'Term 1 2028', closed: true },
  'T2-2028': { label: 'Term 2 2028', closed: true },
  'U-2028': { label: 'Summer Term 2028' },
  'S1-2028': { label: 'Semester 1 2028' },
  'W-2028': { label: 'Winter Term 2028' },
  'S2-2028': { label: 'Semester 2 2028' },
};
// Challenge 2 happens after Term 1 2025, so it has its own copy of that term marked past.
PERIODS['T1-2025-done'] = { label: 'Term 1 2025', past: true };

// Each challenge:
//   periods:   [periodId, UoC limit] in order
//   start:     courses already in the plan
//   completed: courses passed before the plan starts (count for prerequisites)
//   required:  courses that must be in the plan, with no red tags, for full marks.
//              ['A', 'B'] means either one (taking both counts the second as an extra)
//   offered:   course -> periods it runs in, for this challenge. A course not listed runs in
//              every open period. Closed periods never run anything.
//   startYear: the calendar year that shows as "Year 1" in the plan.
//   placeholders: periodId -> [label, count]. Dashed "Recommended" cards, like myPlan's
//              requirement slots. One disappears for each course in that period; tapping one
//              opens the course search.
export const CHALLENGES = [
  {
    // Chapter 1: Term 1 2025, Year 1
    id: 'first-term',
    title: 'Adam builds his first term',
    story:
      "Meet Adam, an international student starting the Bachelor of Engineering (Honours) in Electrical Engineering. It's Term 1 2025 and his planner is empty.",
    goal: 'Add the three Year 1, Term 1 courses from the progression plan to Term 1 2025: design, circuits and maths. At most 18 UoC and no red tags.',
    periods: [['T1-2025', 18], ['T2-2025', 18]],
    startYear: 2025,
    placeholders: { 'T1-2025': ['Electrical Engineering Level 1 Core Courses', 3] },
    start: {},
    completed: [],
    required: ['DESN1000', 'ELEC1111', ['MATH1131', 'MATH1141']],
    offered: {
      DESN1000: ['T1-2025'],
      ELEC1111: ['T1-2025', 'T2-2025'],
      PHYS1231: ['T2-2025'],
      ELEC2141: ['T1-2025'],
    },
  },
  {
    // Chapter 2: Term 2 2025
    id: 'retake',
    title: 'Adam retakes ELEC1111',
    story:
      'Adam failed ELEC1111 in Term 1 and has to take it again. His plan has no room for it, and the courses that need ELEC1111 now have red tags.',
    goal: 'Fit ELEC1111 back in and clear every red tag. Keep all his other courses and stay within 18 UoC a term. Tap a course to see when it runs.',
    periods: [['T1-2025-done', 0], ['T2-2025', 18], ['T3-2025', 18], ['T1-2026', 18], ['T2-2026', 18]],
    startYear: 2025,
    start: {
      'T1-2025-done': ['DESN1000', 'MATH1131'],
      'T2-2025': ['PHYS1121', 'MATH1231', 'COMP1511'],
      'T3-2025': ['PHYS1231', 'COMP1521'],
      'T1-2026': ['ELEC2141', 'ELEC2134', 'MATH2099'],
      'T2-2026': ['ELEC2133', 'DESN2000'],
    },
    completed: ['DESN1000', 'MATH1131'],
    required: ['PHYS1121', 'MATH1231', 'COMP1511', 'PHYS1231', 'COMP1521', 'ELEC1111', 'ELEC2141', 'ELEC2134', 'MATH2099', 'ELEC2133', 'DESN2000'],
    offered: {
      ELEC1111: ['T2-2025', 'T1-2026'],
      ELEC2141: ['T1-2026'],
      ELEC2134: ['T3-2025', 'T1-2026'],
      ELEC2133: ['T2-2026'],
      DESN2000: ['T2-2026'],
    },
  },
  {
    // Chapter 3: late 2027, planning Year 4
    id: 'thesis',
    title: "Adam's thesis in the new calendar",
    story:
      'It is late 2027. Adam is a term behind, so he starts his thesis in Term 3 2027. UNSW moves from terms to semesters in 2028, but his plan still has the old thesis and 2028 terms that will not run.',
    goal: 'Switch to the right thesis courses for someone starting in Term 3 2027, move every course into a period it runs in, and stay within the UoC limits.',
    periods: [['T2-2027', 0], ['T3-2027', 18], ['T1-2028', 18], ['T2-2028', 18], ['S1-2028', 24], ['S2-2028', 24]],
    startYear: 2025,
    start: {
      'T2-2027': ['ELEC3117', 'ELEC3114', 'ELEC3105'],
      'T3-2027': ['ELEC4951', 'ELEC3104'],
      'T1-2028': ['ELEC4952', 'ELEC4122', 'ELEC4123'],
      'T2-2028': ['ELEC4953', 'TELE3113'],
    },
    completed: ['ELEC3117', 'ELEC3114', 'ELEC3105', 'ELEC2133', 'ELEC2134'],
    required: ['ELEC4120', 'ELEC4121', 'ELEC3104', 'ELEC4122', 'ELEC4123', 'TELE3113'],
    offered: {
      ELEC4951: ['T2-2027'],
      ELEC4952: ['T2-2027'],
      ELEC4953: ['T2-2027'],
      ELEC4120: ['T3-2027', 'S1-2028'],
      ELEC4121: ['S1-2028', 'S2-2028'],
      ELEC3104: ['T3-2027'],
      ELEC4122: ['S1-2028'],
      ELEC4123: ['S1-2028'],
      TELE3113: ['S1-2028', 'S2-2028'],
    },
  },
  {
    // Chapter 4: 2027 to 2028, the final stretch. Exactly one schedule works
    // (checked by tests/one-schedule.test.mjs).
    id: 'visa',
    title: 'Adam finishes before his visa ends',
    story:
      "Adam's student visa ends on 31 July 2028 and cannot be extended. He has ten courses left and only Term 3 2027, Summer 2028, Semester 1 2028 and Winter 2028 to do them in.",
    goal: 'Place all ten courses so he finishes by Winter 2028. Semester 1 allows an overload of 30 UoC. Only one schedule works: tap a course to see when it runs.',
    periods: [['T3-2027', 18], ['U-2028', 6], ['S1-2028', 30], ['W-2028', 6]],
    startYear: 2025,
    placeholders: {
      'T3-2027': ['Electrical Engineering Core Courses', 3],
      'U-2028': ['Electrical Engineering Core Courses', 1],
      'S1-2028': ['Electrical Engineering Core Courses', 5],
      'W-2028': ['Electrical Engineering Core Courses', 1],
    },
    start: {},
    completed: ['ELEC2133', 'ELEC2134', 'ELEC3117'],
    required: ['ELEC3104', 'ELEC3106', 'ELEC4120', 'ELEC3115', 'ELEC4121', 'ELEC4621', 'ELEC4614', 'ELEC4122', 'TELE3113', 'ELEC4123'],
    offered: {
      ELEC3104: ['T3-2027', 'S1-2028'],
      ELEC3106: ['T3-2027', 'S1-2028'],
      ELEC4120: ['T3-2027', 'S1-2028'],
      ELEC3115: ['U-2028', 'S1-2028'],
      ELEC4121: ['S1-2028'],
      ELEC4621: ['S1-2028'],
      ELEC4614: ['S1-2028'],
      ELEC4122: ['S1-2028'],
      TELE3113: ['S1-2028'],
      ELEC4123: ['S1-2028', 'W-2028'],
    },
  },
];

// Scoring. Each challenge is worth up to 1,000 points: progress plus a speed bonus.
export const SCORING = {
  PROGRESS_POINTS: 700,
  SPEED_POINTS: 300,
  SPEED_WINDOW_S: 180, // the speed bonus reaches 0 after 3 minutes
  TRAP_PENALTY: 50,
  PRIZE_SCORE: 2500,
  MAX_SCORE: 4000,
  // Anti-cheat: the fastest a person can make two changes to their plan in a row.
  MIN_ACTION_GAP_MS: 150,
  MAX_ACTIONS: 300,
};
