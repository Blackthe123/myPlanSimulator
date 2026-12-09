// Courses, teaching periods, challenges and scoring.
// Shared by the game in the browser and the Edge Functions that score it, so both use
// exactly the same rules. The build copies this file into the site.
// SAMPLE DATA: course names, offerings and load limits are made up for the game and
// should be checked with the EET school. Thesis rules follow the EET transition draft:
//   start thesis T1/T2 2027 -> ELEC4951, ELEC4952, ELEC4953 (4 UoC each)
//   start thesis T3 2027 or later -> ELEC4120, ELEC4121 (6 UoC each)

// prereqs: a list of groups; every group must be met, and a group is met by any one course in it.
export const COURSES = {
  SCIF0000: { name: 'Introduction to University', uoc: 0 },
  ENGG4999: { name: 'Industrial Training', uoc: 0 },
  MATH1131: { name: 'Mathematics 1A', uoc: 6 },
  MATH1141: { name: 'Higher Mathematics 1A', uoc: 6 },
  MATH1231: { name: 'Mathematics 1B', uoc: 6, prereqs: [['MATH1131', 'MATH1141']] },
  MATH1241: { name: 'Higher Mathematics 1B', uoc: 6, prereqs: [['MATH1141']] },
  MATH1081: { name: 'Discrete Mathematics', uoc: 6 },
  MATH2069: { name: 'Mathematics 2A', uoc: 6, prereqs: [['MATH1231', 'MATH1241']] },
  PHYS1121: { name: 'Physics 1A', uoc: 6 },
  PHYS1131: { name: 'Higher Physics 1A', uoc: 6 },
  PHYS1231: { name: 'Physics 1B', uoc: 6, prereqs: [['PHYS1121', 'PHYS1131']] },
  DESN1000: { name: 'Introduction to Engineering Design and Innovation', uoc: 6 },
  COMP1511: { name: 'Programming Fundamentals', uoc: 6 },
  ELEC1111: { name: 'Electrical Circuit Fundamentals', uoc: 6 },
  ELEC1112: { name: 'Electrical Circuits', uoc: 6, prereqs: [['ELEC1111']] },
  ELEC2133: { name: 'Analogue Electronics', uoc: 6, prereqs: [['ELEC1112']] },
  ELEC2134: { name: 'Circuits and Signals', uoc: 6, prereqs: [['ELEC1112']] },
  ELEC3104: { name: 'Digital Signal Processing', uoc: 6, prereqs: [['ELEC2134']] },
  ELEC3106: { name: 'Electronics', uoc: 6, prereqs: [['ELEC2133']] },
  ELEC3114: { name: 'Control Systems', uoc: 6, prereqs: [['ELEC2134']] },
  ELEC3115: { name: 'Electromagnetic Engineering', uoc: 6, prereqs: [['ELEC2134']] },
  ELEC3117: { name: 'Electrical Engineering Design', uoc: 6, prereqs: [['ELEC2133']] },
  ELEC4614: { name: 'Power Electronics', uoc: 6, prereqs: [['ELEC3106']] },
  ELEC4621: { name: 'Advanced Digital Signal Processing', uoc: 6, prereqs: [['ELEC3104']] },
  ZEIT3224: { name: 'Electric Machines and Power Electronics', uoc: 6 },
  ELEC4951: { name: 'Research Thesis A', uoc: 4 },
  ELEC4952: { name: 'Research Thesis B', uoc: 4, prereqs: [['ELEC4951']] },
  ELEC4953: { name: 'Research Thesis C', uoc: 4, prereqs: [['ELEC4952']] },
  ELEC4120: { name: 'Thesis Part A (Electrical Engineering)', uoc: 6 },
  ELEC4121: { name: 'Thesis Part B (Electrical Engineering)', uoc: 6, prereqs: [['ELEC4120']] },
};

// Teaching periods. past: the term is over (green tick, courses can't move out).
// closed: a 2027-style term in 2028 that no longer runs, so nothing is offered in it.
export const PERIODS = {
  'T3-2026': { label: 'Term 3 2026', past: true },
  'T1-2027': { label: 'Term 1 2027' },
  'T2-2027': { label: 'Term 2 2027' },
  'T3-2027': { label: 'Term 3 2027' },
  'T1-2028': { label: 'Term 1 2028', closed: true },
  'T2-2028': { label: 'Term 2 2028', closed: true },
  'S1-2028': { label: 'Semester 1 2028' },
  'S2-2028': { label: 'Semester 2 2028' },
};

// Each challenge:
//   periods:   [periodId, UoC limit] in order
//   start:     courses already in the plan
//   completed: courses passed before the plan starts (count for prerequisites)
//   required:  courses that must be in the plan, with no red tags, for full marks
//   offered:   course -> periods it runs in, for this challenge. A course not listed runs in
//              every open period. Closed periods never run anything.
//   startYear: the calendar year that shows as "Year 1" in the plan.
//   placeholders: periodId -> [label, count]. Dashed "Recommended" cards, like myPlan's
//              requirement slots. One disappears for each course in that period; tapping one
//              opens the course search.
export const CHALLENGES = [
  {
    id: 'first-year',
    title: 'Build your first year',
    story: 'You have just started a Bachelor of Engineering (Electrical). Your plan for 2027 is empty.',
    goal: 'Add all nine first-year courses across Terms 1 to 3 2027, at most 18 UoC a term, with no red tags.',
    periods: [['T3-2026', 0], ['T1-2027', 18], ['T2-2027', 18], ['T3-2027', 18]],
    startYear: 2026,
    placeholders: {
      'T1-2027': ['Electrical Engineering Level 1 Core Courses', 3],
      'T2-2027': ['Electrical Engineering Level 1 Core Courses', 3],
      'T3-2027': ['Electrical Engineering Level 1 Core Courses', 3],
    },
    start: { 'T3-2026': ['SCIF0000'] },
    completed: ['SCIF0000'],
    required: ['MATH1131', 'MATH1231', 'MATH1081', 'PHYS1121', 'PHYS1231', 'DESN1000', 'COMP1511', 'ELEC1111', 'ELEC1112'],
    offered: {
      ELEC1111: ['T1-2027', 'T2-2027'],
      ELEC1112: ['T3-2027'],
      DESN1000: ['T1-2027', 'T2-2027'],
      PHYS1231: ['T2-2027', 'T3-2027'],
    },
  },
  {
    id: 'debug',
    title: 'Fix the missing prerequisite',
    story: "A friend's plan is covered in red tags. They skipped a course that everything else depends on.",
    goal: 'Clear every red tag. Keep all their courses, add what is missing, and stay within the UoC limits.',
    periods: [['T3-2026', 0], ['T1-2027', 18], ['T2-2027', 18], ['T3-2027', 18], ['S1-2028', 24]],
    startYear: 2026,
    start: {
      'T3-2026': ['MATH1131', 'PHYS1121', 'DESN1000', 'SCIF0000'],
      'T1-2027': ['MATH1231', 'ELEC1112', 'COMP1511'],
      'T2-2027': ['ELEC2134', 'PHYS1231', 'ENGG4999'],
      'T3-2027': ['MATH2069', 'ELEC2133'],
    },
    completed: ['MATH1131', 'PHYS1121', 'DESN1000', 'SCIF0000'],
    required: ['MATH1231', 'ELEC1111', 'ELEC1112', 'COMP1511', 'ELEC2134', 'PHYS1231', 'ENGG4999', 'MATH2069', 'ELEC2133'],
    offered: {
      ELEC1111: ['T1-2027', 'T2-2027'],
      ELEC1112: ['T3-2027'],
      ELEC2134: ['T3-2027', 'S1-2028'],
      ELEC2133: ['T3-2027', 'S1-2028'],
    },
  },
  {
    id: 'transition',
    title: 'Move to semesters',
    story:
      'You start your thesis in Term 3 2027. Your plan was made before UNSW moved to semesters: it still has 2028 terms that will not run, and the old thesis courses.',
    goal: 'Move every course into a period it runs in, switch to the new thesis courses, and stay within the UoC limits.',
    periods: [['T3-2027', 18], ['T1-2028', 18], ['T2-2028', 18], ['S1-2028', 24], ['S2-2028', 24]],
    startYear: 2025,
    start: {
      'T3-2027': ['ELEC4951', 'ELEC3115', 'ELEC3106'],
      'T1-2028': ['ELEC4952', 'ELEC3114', 'ELEC3104'],
      'T2-2028': ['ELEC4953', 'ELEC3117'],
    },
    completed: ['ELEC2133', 'ELEC2134'],
    required: ['ELEC4120', 'ELEC4121', 'ELEC3115', 'ELEC3106', 'ELEC3114', 'ELEC3104', 'ELEC3117'],
    offered: {
      ELEC4951: ['T1-2027', 'T2-2027'],
      ELEC4952: ['T2-2027', 'T3-2027'],
      ELEC4953: ['T3-2027', 'S1-2028'],
      ELEC4120: ['T3-2027', 'S1-2028'],
      ELEC4121: ['S1-2028', 'S2-2028'],
      ELEC3115: ['T3-2027', 'S1-2028'],
      ELEC3106: ['T3-2027', 'S2-2028'],
      ELEC3114: ['S1-2028'],
      ELEC3104: ['S1-2028', 'S2-2028'],
      ELEC3117: ['S2-2028'],
    },
  },
  {
    id: 'one-order',
    title: 'Finish on time',
    story:
      'You work part time, so you can take at most 2 courses (12 UoC) a period. You need six more courses to graduate at the end of 2028.',
    goal: 'Find the only order that fits all six courses into Term 3 2027, Semester 1 and Semester 2 2028. Tap a course to see when it runs.',
    periods: [['T3-2027', 12], ['S1-2028', 12], ['S2-2028', 12]],
    startYear: 2025,
    placeholders: {
      'T3-2027': ['Electrical Engineering Core Courses', 2],
      'S1-2028': ['Electrical Engineering Core Courses', 2],
      'S2-2028': ['Electrical Engineering Core Courses', 2],
    },
    start: {},
    completed: ['ELEC1112'],
    required: ['ELEC2134', 'ELEC3104', 'ELEC4621', 'ELEC2133', 'ELEC3106', 'ELEC4614'],
    offered: {
      ELEC2134: ['T3-2027', 'S2-2028'],
      ELEC3104: ['S1-2028'],
      ELEC4621: ['S2-2028'],
      ELEC2133: ['T3-2027', 'S1-2028', 'S2-2028'],
      ELEC3106: ['S1-2028', 'S2-2028'],
      ELEC4614: ['S2-2028'],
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
