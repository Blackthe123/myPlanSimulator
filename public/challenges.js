// Course data and challenges for the game.
// SAMPLE DATA: course names, offerings and load limits are placeholders until the
// team shares how myPlan looks and the EET school checks the rules.
// Thesis rules (challenge 4) follow the EET transition draft:
//   start T1/T2 2027 -> ELEC4951, ELEC4952, ELEC4953 (4 UoC each)
//   start T3 2027 or later -> ELEC4120, ELEC4121 (6 UoC each)

window.COURSES = {
  MATH1131: { name: 'Mathematics 1A', uoc: 6 },
  MATH1231: { name: 'Mathematics 1B', uoc: 6, prereqs: ['MATH1131'] },
  PHYS1121: { name: 'Physics 1A', uoc: 6 },
  DESN1000: { name: 'Intro to Engineering Design and Innovation', uoc: 6 },
  ELEC1111: { name: 'Electrical Circuit Fundamentals', uoc: 6 },
  ELEC1112: { name: 'Electrical Circuits', uoc: 6, prereqs: ['ELEC1111'] },
  ELEC2134: { name: 'Circuits and Signals', uoc: 6, prereqs: ['ELEC1112'] },
  ELEC2133: { name: 'Analogue Electronics', uoc: 6 },
  ELEC2141: { name: 'Digital Circuit Design', uoc: 6 },
  ELEC2142: { name: 'Embedded Systems Design', uoc: 6 },
  ELEC2911: { name: 'Electrical Engineering Practice', uoc: 6 },
  MATH2069: { name: 'Mathematics 2A', uoc: 6 },
  MATH2099: { name: 'Mathematics 2B', uoc: 6 },
  COMP1511: { name: 'Programming Fundamentals', uoc: 6 },
  ELEC4951: { name: 'Research Thesis A', uoc: 4 },
  ELEC4952: { name: 'Research Thesis B', uoc: 4, prereqs: ['ELEC4951'] },
  ELEC4953: { name: 'Research Thesis C', uoc: 4, prereqs: ['ELEC4952'] },
  ELEC4120: { name: 'Thesis Part A (Electrical Engineering)', uoc: 6 },
  ELEC4121: { name: 'Thesis Part B (Electrical Engineering)', uoc: 6, prereqs: ['ELEC4120'] },
};

// Each challenge:
//   periods:  teaching periods shown, in order, with a UoC limit
//   start:    courses already in the plan when the challenge opens
//   pool:     courses the student can add
//   required: courses that must end up in the plan
//   mustBeIn: optional, course -> period it has to sit in
//   offered:  optional, course -> periods it runs in
window.CHALLENGES = [
  {
    id: 'adding',
    title: 'Adding courses',
    story: 'You have just started a Bachelor of Engineering (Electrical). Build your first term.',
    goal: 'Add MATH1131, PHYS1121 and DESN1000 to T1 2027. Leave everything else out.',
    periods: [
      { id: 'T1-2027', label: 'Term 1 2027', max: 18 },
      { id: 'T2-2027', label: 'Term 2 2027', max: 18 },
    ],
    start: {},
    pool: ['MATH1131', 'MATH1231', 'PHYS1121', 'DESN1000', 'ELEC2134'],
    required: ['MATH1131', 'PHYS1121', 'DESN1000'],
    mustBeIn: { MATH1131: 'T1-2027', PHYS1121: 'T1-2027', DESN1000: 'T1-2027' },
  },
  {
    id: 'prereqs',
    title: 'Prerequisites',
    story: "A friend's plan has red warnings. Some courses come before the courses they need.",
    goal: 'Move courses so there are no prerequisite warnings. Keep all six courses in the plan.',
    periods: [
      { id: 'T1-2027', label: 'Term 1 2027', max: 18 },
      { id: 'T2-2027', label: 'Term 2 2027', max: 18 },
      { id: 'T3-2027', label: 'Term 3 2027', max: 18 },
    ],
    start: {
      'T1-2027': ['MATH1231', 'ELEC1111', 'DESN1000'],
      'T2-2027': ['MATH1131', 'ELEC1112', 'ELEC2134'],
    },
    pool: [],
    required: ['MATH1131', 'MATH1231', 'ELEC1111', 'ELEC1112', 'ELEC2134', 'DESN1000'],
  },
  {
    id: 'overload',
    title: 'Overloading',
    story: 'It is 2028 and UNSW now runs semesters. You have nine courses left for the year.',
    goal: 'Fit all nine courses into 2028 without going over any UoC limit. Check when each course runs.',
    periods: [
      { id: 'S1-2028', label: 'Semester 1 2028', max: 24 },
      { id: 'W-2028', label: 'Winter term 2028', max: 6 },
      { id: 'S2-2028', label: 'Semester 2 2028', max: 24 },
    ],
    start: {},
    pool: ['ELEC2134', 'ELEC2133', 'ELEC2141', 'ELEC2142', 'ELEC2911', 'MATH2069', 'MATH2099', 'COMP1511', 'ELEC1112'],
    required: ['ELEC2134', 'ELEC2133', 'ELEC2141', 'ELEC2142', 'ELEC2911', 'MATH2069', 'MATH2099', 'COMP1511', 'ELEC1112'],
    offered: {
      ELEC2142: ['S2-2028'],
      MATH2069: ['S1-2028', 'W-2028'],
      MATH2099: ['S2-2028'],
      ELEC2911: ['S1-2028'],
      ELEC2133: ['S1-2028', 'S2-2028'],
      ELEC2141: ['S1-2028', 'S2-2028'],
    },
    // ELEC1112 is the prerequisite for ELEC2134 in this plan.
  },
  {
    id: 'thesis',
    title: 'Thesis',
    story: 'You start your thesis in Term 2 2027, just before the move to semesters.',
    goal: 'Put the right thesis courses in the right teaching periods.',
    periods: [
      { id: 'T2-2027', label: 'Term 2 2027', max: 18 },
      { id: 'T3-2027', label: 'Term 3 2027', max: 18 },
      { id: 'S1-2028', label: 'Semester 1 2028', max: 24 },
      { id: 'S2-2028', label: 'Semester 2 2028', max: 24 },
    ],
    start: {},
    pool: ['ELEC4951', 'ELEC4952', 'ELEC4953', 'ELEC4120', 'ELEC4121'],
    required: ['ELEC4951', 'ELEC4952', 'ELEC4953'],
    mustBeIn: { ELEC4951: 'T2-2027', ELEC4952: 'T3-2027', ELEC4953: 'S1-2028' },
  },
];
