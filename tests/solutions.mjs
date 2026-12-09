// A correct answer for each challenge, as the list of actions a player would make.
export const SOLUTIONS = [
  [['add', { code: 'DESN1000', to: 'T1-2025' }], ['add', { code: 'ELEC1111', to: 'T1-2025' }], ['add', { code: 'MATH1131', to: 'T1-2025' }]],
  [['move', { code: 'MATH1231', from: 'T2-2025', to: 'T3-2025' }], ['add', { code: 'ELEC1111', to: 'T2-2025' }]],
  [
    ['remove', { code: 'ELEC4951', from: 'T3-2027' }], ['add', { code: 'ELEC4120', to: 'T3-2027' }],
    ['remove', { code: 'ELEC4952', from: 'T1-2028' }], ['move', { code: 'ELEC4122', from: 'T1-2028', to: 'S1-2028' }],
    ['move', { code: 'ELEC4123', from: 'T1-2028', to: 'S1-2028' }], ['remove', { code: 'ELEC4953', from: 'T2-2028' }],
    ['move', { code: 'TELE3113', from: 'T2-2028', to: 'S2-2028' }], ['add', { code: 'ELEC4121', to: 'S1-2028' }],
  ],
  [
    ['add', { code: 'ELEC3104', to: 'T3-2027' }], ['add', { code: 'ELEC3106', to: 'T3-2027' }], ['add', { code: 'ELEC4120', to: 'T3-2027' }],
    ['add', { code: 'ELEC3115', to: 'U-2028' }],
    ['add', { code: 'ELEC4121', to: 'S1-2028' }], ['add', { code: 'ELEC4621', to: 'S1-2028' }], ['add', { code: 'ELEC4614', to: 'S1-2028' }],
    ['add', { code: 'ELEC4122', to: 'S1-2028' }], ['add', { code: 'TELE3113', to: 'S1-2028' }],
    ['add', { code: 'ELEC4123', to: 'W-2028' }],
  ],
];

// Spreads the actions over `ms` milliseconds, like a person playing.
export const timed = (list, ms = 20000) => list.map(([type, f], i) => ({ t: Math.round(((i + 1) * ms) / (list.length + 1)), type, ...f }));
