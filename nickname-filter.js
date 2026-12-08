// Blocks rude nicknames for the public leaderboard. Catches common spellings and
// look-alike characters (e.g. "5h1t"). Add words to BLOCKED as needed.
const BLOCKED = [
  'fuck', 'fuk', 'fck', 'shit', 'cunt', 'bitch', 'bastard', 'dick', 'cock', 'pussy', 'penis', 'vagina',
  'wank', 'twat', 'slut', 'whore', 'arse', 'asshole', 'nigg', 'fag', 'retard', 'rape', 'nazi', 'hitler',
  'porn', 'boob', 'tits', 'jizz', 'dildo', 'bollock', 'bugger', 'prick', 'piss',
];

const LOOKALIKE = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };

function normalise(name) {
  return String(name)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .split('')
    .map((ch) => LOOKALIKE[ch] || ch)
    .join('')
    .replace(/[^a-z]/g, '')
    .replace(/(.)\1+/g, '$1'); // "fuuuck" -> "fuck"
}

function isRude(name) {
  const n = normalise(name);
  return BLOCKED.some((w) => n.includes(w.replace(/(.)\1+/g, '$1')));
}

module.exports = { isRude };
