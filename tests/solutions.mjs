// A correct answer for each challenge, as the list of actions a player would make.
export const SOLUTIONS = [
  [
    ['add', { code: 'MATH1131', to: 'T1-2027' }], ['add', { code: 'PHYS1121', to: 'T1-2027' }], ['add', { code: 'ELEC1111', to: 'T1-2027' }],
    ['add', { code: 'MATH1231', to: 'T2-2027' }], ['add', { code: 'PHYS1231', to: 'T2-2027' }], ['add', { code: 'DESN1000', to: 'T2-2027' }],
    ['add', { code: 'ELEC1112', to: 'T3-2027' }], ['add', { code: 'MATH1081', to: 'T3-2027' }], ['add', { code: 'COMP1511', to: 'T3-2027' }],
  ],
  [
    ['move', { code: 'ELEC1112', from: 'T1-2027', to: 'T3-2027' }], ['add', { code: 'ELEC1111', to: 'T1-2027' }],
    ['move', { code: 'ELEC2134', from: 'T2-2027', to: 'S1-2028' }], ['move', { code: 'ELEC2133', from: 'T3-2027', to: 'S1-2028' }],
  ],
  [
    ['remove', { code: 'ELEC4951', from: 'T3-2027' }], ['add', { code: 'ELEC4120', to: 'T3-2027' }],
    ['remove', { code: 'ELEC4952', from: 'T1-2028' }], ['move', { code: 'ELEC3114', from: 'T1-2028', to: 'S1-2028' }],
    ['move', { code: 'ELEC3104', from: 'T1-2028', to: 'S1-2028' }], ['remove', { code: 'ELEC4953', from: 'T2-2028' }],
    ['move', { code: 'ELEC3117', from: 'T2-2028', to: 'S2-2028' }], ['add', { code: 'ELEC4121', to: 'S1-2028' }],
  ],
  [
    ['add', { code: 'ELEC2134', to: 'T3-2027' }], ['add', { code: 'ELEC2133', to: 'T3-2027' }],
    ['add', { code: 'ELEC3104', to: 'S1-2028' }], ['add', { code: 'ELEC3106', to: 'S1-2028' }],
    ['add', { code: 'ELEC4621', to: 'S2-2028' }], ['add', { code: 'ELEC4614', to: 'S2-2028' }],
  ],
];

// Spreads the actions over `ms` milliseconds, like a person playing.
export const timed = (list, ms = 20000) => list.map(([type, f], i) => ({ t: Math.round(((i + 1) * ms) / (list.length + 1)), type, ...f }));
