// roleAtEpisode decides whether a round table vote hit a Traitor at the time it was cast.
const test = require('node:test');
const assert = require('node:assert');
const { roleAtEpisode } = require('../server.js');

test('recruited players count as Traitors only after the night they were recruited', () => {
  const recruited = { starting_role: 'faithful', final_role: 'traitor', recruited_episode: 8 };
  assert.strictEqual(roleAtEpisode(recruited, 8), 'faithful');
  assert.strictEqual(roleAtEpisode(recruited, 9), 'traitor');
});

test('original Traitors, Faithfuls and unknowns', () => {
  assert.strictEqual(roleAtEpisode({ starting_role: 'traitor', final_role: 'traitor' }, 1), 'traitor');
  assert.strictEqual(roleAtEpisode({ starting_role: 'faithful', final_role: 'faithful' }, 5), 'faithful');
  assert.strictEqual(roleAtEpisode({ starting_role: 'faithful', final_role: 'traitor', recruited_episode: null }, 5), null);
  assert.strictEqual(roleAtEpisode({ starting_role: null, final_role: null }, 3), null);
});
