import assert from 'node:assert/strict';
import test from 'node:test';
import {Room} from '../dist/server.mjs';

function table() {
  const room = new Room('ABCD', 0);
  const a = 'host', b = 'guest';
  for (const id of [a, b]) {
    assert.equal(room.join(id, id, '#10B981', 0), null);
    room.presence(room.seatFor(id), true, 0);
  }
  const seats = [room.seatFor(a), room.seatFor(b)];
  function send(seat, action, extras = {}) {
    assert.equal(room.command(seat, {
      sequence: seat.sequence + 1, phase: room.phase, round: room.round, action, ...extras,
    }, 0), null);
  }
  send(seats[0], 'start');
  return {room, seats, send};
}

test('contested orders use rotating priority and a reversed second pass', () => {
  const {room, seats: [a, b], send} = table();
  room.priority = [a.id, b.id];
  function shop(submissionOrder) {
    send(a, 'stop');
    send(b, 'stop');
    send(a, 'done');
    send(b, 'done');
    assert.equal(room.phase, 'market');
    for (const seat of [a, b]) seat.player.coins = 30;
    room.stock.azure_dewbell[1] = 1;
    room.stock.silver_moonfern[1] = 1;
    for (const seat of submissionOrder) {
      send(seat, 'cart', {offers: ['azure_1', 'moonfern_1']});
      send(seat, 'lockCart');
    }
    assert.equal(room.phase, 'upgrades');
    const winners = [a, b].map((seat) => seat.marketResults.map(({fulfilled}) => fulfilled));
    for (const seat of [a, b]) {
      const paid = seat.marketResults.reduce((total, result) => total + result.cost, 0);
      assert.equal(seat.player.coins + paid, 30);
      assert.equal(seat.marketResults.filter(({fulfilled}) => fulfilled).length, 1);
    }
    return winners;
  }
  assert.deepEqual(shop([b, a]), [[true, false], [false, true]]);
  send(a, 'done');
  send(b, 'done');
  assert.deepEqual(shop([b, a]), [[false, true], [true, false]]);
});

test('a Dewbell choice cannot reroll a draw, and its timeout returns the peek and locks the brew', () => {
  const {room, seats: [a, b], send} = table();
  const dewbell = {uid: 'dewbell', family: 'azure_dewbell', value: 1};
  const soot = {uid: 'soot', family: 'volatile_soot', value: 1};
  a.player.remainingPouch = [dewbell];
  // Seed a known pending peek so the test can verify card accounting without a random draw.
  a.options = [soot];
  const before = a.player.remainingPouch;
  const error = room.command(a, {sequence: a.sequence + 1, phase: 'brewing', round: 1, action: 'draw'}, 0);
  assert.match(error, /unavailable/);
  assert.equal(a.player.remainingPouch, before);
  room.tick(120_000);
  assert.ok(a.player.stopped);
  assert.ok(b.player.stopped);
  assert.deepEqual(a.options, []);
  assert.deepEqual(a.player.remainingPouch.map(({uid}) => uid).sort(), ['dewbell', 'soot']);
  assert.equal(room.phase, 'reward');

  const next = table();
  const [c] = next.seats;
  c.player.remainingPouch = [dewbell];
  next.send(c, 'draw');
  assert.deepEqual(c.player.drawnTokens.map(({uid}) => uid), ['dewbell']);
});

test('reward timeout keeps VP and exact final ties share first place', () => {
  const {room, seats: [a, b]} = table();
  for (const seat of [a, b]) {
    seat.player.boiledOver = true;
    seat.player.stopped = true;
    seat.player.cursorPos = 12;
  }
  room.round = 9;
  room.tick(1);
  assert.equal(room.phase, 'reward');
  room.tick(60_001);
  assert.equal(room.phase, 'finished');
  assert.equal(a.player.boilOverChosenReward, 'vp');
  assert.ok(a.player.roundTrackVp > 0);
  assert.equal(a.player.roundVpGained, a.player.roundTrackVp);
  assert.deepEqual(room.snapshot(a).members.map(({rank}) => rank), [1, 1]);
  const scored = a.player.vp;
  room.tick(100_000);
  assert.equal(a.player.vp, scored);
});
