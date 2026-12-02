import assert from 'node:assert/strict';
import {once} from 'node:events';
import test from 'node:test';
import {setTimeout as delay} from 'node:timers/promises';
import {WebSocket} from 'ws';
import {allocateCode, detectLanHost, startServer} from '../dist/server.mjs';

async function fixture(t, options) {
  const server = await startServer({port: 0, ...options});
  t.after(server.close);
  async function request(action, input, cookie, origin = server.url) {
    const response = await fetch(server.url + '/api/' + action, {
      method: 'POST',
      headers: {'content-type': 'application/json', origin, ...(cookie ? {cookie} : {})},
      body: JSON.stringify(action === 'join' || action === 'create' ? {color: 'emerald_teal', ...input} : input),
    });
    return {
      status: response.status,
      data: await response.json(),
      cookie: response.headers.get('set-cookie')?.split(';')[0] ?? cookie,
      cookieHeader: response.headers.get('set-cookie'),
    };
  }
  async function socket(code, cookie, origin = server.url) {
    const ws = new WebSocket(server.url.replace('http:', 'ws:') + '/game?code=' + code, {
      headers: {origin, ...(cookie ? {cookie} : {})},
    });
    ws.on('error', () => {});
    const client = {
      ws,
      game: null,
      error: null,
      exit: null,
      states: 0,
      send(action, params = {}) {
        const {sequence, phase, round} = client.game;
        ws.send(JSON.stringify({sequence: sequence + 1, phase, round, action, ...params}));
      },
      async wait(predicate) {
        const until = performance.now() + 5000;
        while (!predicate(client)) {
          assert.ok(performance.now() < until, 'Timed out waiting for ' + predicate);
          await delay(5);
        }
        return client.game;
      },
      async act(action, params = {}) {
        const seq = client.game.sequence;
        client.error = null;
        client.send(action, params);
        await client.wait((peer) => peer.game.sequence > seq || peer.exit);
        return client.game;
      },
    };
    ws.on('message', (raw) => {
      const message = JSON.parse(raw);
      if (message.type === 'state') {
        client.game = message;
        client.states++;
      } else if (message.type === 'error') client.error = message.message;
      else if (message.type === 'exit') client.exit = message.message;
    });
    await once(ws, 'open');
    await client.wait(({game}) => game !== null);
    return client;
  }
  async function create(name) {
    const res = await request('create', {name});
    assert.equal(res.status, 200);
    return {code: res.data.code, cookie: res.cookie, host: await socket(res.data.code, res.cookie)};
  }
  async function join(code, name) {
    const res = await request('join', {code, name});
    assert.equal(res.status, 200, JSON.stringify(res.data));
    return {cookie: res.cookie, client: await socket(code, res.cookie)};
  }

  return {request, socket, create, join, url: server.url};
}

test('LAN detection prefers Wi-Fi, skips VPN and public addresses, and falls back to loopback', () => {
  const ipv4 = (address, internal = false) => [{address, family: 'IPv4', internal}];
  assert.equal(detectLanHost({
    utun4: ipv4('10.20.0.8'),
    en11: ipv4('192.168.2.4'),
    en0: ipv4('10.20.0.5'),
  }), '10.20.0.5');
  assert.equal(detectLanHost({eth0: ipv4('172.18.0.4')}), '172.18.0.4');
  assert.equal(detectLanHost({lo0: ipv4('127.0.0.1', true), eth0: ipv4('203.0.113.4')}), '127.0.0.1');
});

test('room codes skip live collisions and can be reused when released', () => {
  const existing = new Map([['AAAA', true]]);
  assert.equal(allocateCode(existing, () => 0), 'BAAA');
  existing.clear();
  assert.equal(allocateCode(existing, () => 0), 'AAAA');
});

test('restricts origins, roles, payloads, and private room views', async (t) => {
  const {request, create, join, socket, url} = await fixture(t);
  const {code, host} = await create('Host');
  assert.equal((await request('join', {code, name: 'CrossOrigin'}, null, 'http://example.invalid')).status, 403);
  const {client: guest, cookie} = await join(code.toLowerCase(), 'Guest');
  assert.equal((await request('resume', {code}, cookie)).status, 200);
  assert.equal((await request('resume', {code})).status, 404);
  const header = (await request('create', {name: 'Cookie'})).cookieHeader;
  assert.match(header, /HttpOnly; SameSite=Strict/);
  await assert.rejects(socket(code, cookie, 'http://example.invalid'), /403/);
  await assert.rejects(socket(code, undefined), /401/);
  assert.equal((await request('join', {code, name: '<script>'})).status, 400);
  assert.equal((await request('join', {code, name: 'host'})).status, 409);

  await guest.act('start');
  assert.match(guest.error, /Only the host/);
  await host.act('start');
  await guest.wait(({game}) => game.phase === 'brewing');
  assert.equal((await request('join', {code, name: 'Too late'})).status, 409);
  assert.equal((await request('join', {code, name: 'Guest'}, cookie)).status, 200);

  const oldBrewing = host.game;
  const updates = guest.states;
  await host.act('draw');
  assert.equal(host.game.self.drawn.length, 1);
  assert.equal(guest.states, updates);
  assert.deepEqual(guest.game.self.drawn, []);
  assert.deepEqual(guest.game.results, []);
  assert.deepEqual(Object.keys(guest.game.members[0]).sort(), ['color', 'connected', 'id', 'name', 'vp']);
  assert.equal('remainingPouch' in host.game.self, false);
  assert.equal('forecasts' in host.game, false);
  assert.equal('session' in host.game.members[0], false);

  host.send('draw', {sequence: oldBrewing.sequence + 1});
  await delay(20);
  assert.equal(host.game.self.drawn.length, 1);
  host.send('draw', {tokenId: 'forged'});
  await host.wait(({error}) => error === 'Invalid command.');
  assert.equal(host.game.self.drawn.length, 1);
  const close = once(guest.ws, 'close');
  guest.ws.send('x'.repeat(3000));
  assert.equal((await close)[0], 1009);

  const page = await fetch(url);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /bundle\/main-.*\.js/);
  assert.equal((await fetch(url + '/assets/images/emerald_crucible.png')).status, 200);
  assert.equal((await fetch(url + '/server.mjs')).status, 404);
  assert.equal((await fetch(url + '/%2E%2E/package.json')).status, 404);
});

test('lobby transfers a disconnected host and locks out removed players', async (t) => {
  let time = Date.now();
  const {request, socket, create, join} = await fixture(t, {now: () => time});
  const {code, host} = await create('Host');
  const {client: first} = await join(code, 'First');
  const {client: second, cookie} = await join(code, 'Second');
  host.ws.terminate();
  await first.wait(({game}) => game.members.find(({name}) => name === 'Host')?.connected === false);
  time += 61_000;
  await first.wait(({game}) => game.host === game.me);
  await first.act('kick', {playerId: second.game.me});
  await second.wait(({exit}) => !!exit);
  assert.equal((await request('join', {code, name: 'Second'}, cookie)).status, 409);
  await assert.rejects(socket(code, cookie), /401/);
  await first.act('start');
  assert.match(first.error, /At least two/);
});

test('resume restores the same seat and stale phase actions cannot score or draw', async (t) => {
  let time = Date.now();
  const {create, join, socket} = await fixture(t, {now: () => time});
  const {code, host} = await create('Host');
  const {client, cookie} = await join(code, 'Guest');
  await host.act('start');
  await client.wait(({game}) => game.phase === 'brewing');
  await client.act('draw');
  const before = client.game;
  client.ws.terminate();
  await host.wait(({game}) => game.members.find(({id}) => id === before.me)?.connected === false);
  const after = await socket(code, cookie);
  assert.equal(after.game.me, before.me);
  assert.equal(after.game.sequence, before.sequence);
  assert.deepEqual(after.game.self.drawn, before.self.drawn);

  time += 121_000;
  await after.act('draw', {phase: 'brewing'});
  assert.match(after.error, /phase has ended/);
  assert.equal(after.game.phase, 'reward');
  assert.equal(after.game.self.drawn.length, 1);
  assert.deepEqual(after.game.results.find(({id}) => id === before.me).board.drawnTokens, before.self.drawn);
  const scored = after.game.members;
  time += 61_000;
  await after.wait(({game}) => game.phase === 'market');
  assert.deepEqual(after.game.members, scored);
});

test('30 players complete nine rounds while a second room remains isolated', async (t) => {
  const {request, socket, create} = await fixture(t);
  const {code, host} = await create('Host');
  const results = await Promise.all(Array.from({length: 30}, (_, i) =>
    request('join', {code, name: 'Player ' + (i + 1)})));
  assert.equal(results.filter(({status}) => status === 200).length, 29);
  assert.equal(results.filter(({status}) => status === 409).length, 1);
  const guests = await Promise.all(results.filter(({status}) => status === 200).map(({cookie}) => socket(code, cookie)));
  const players = [host, ...guests];
  await host.wait(({game}) => game.members.every(({connected}) => connected));
  const other = await create('Other table');
  assert.notEqual(other.code, code);
  await host.act('start');
  for (let round = 1; round <= 9; round++) {
    await Promise.all(players.map((player) => player.wait(({game}) => game.round === round && game.phase === 'brewing')));
    await Promise.all(players.map((player) => player.act('stop')));
    await Promise.all(players.map((player) => player.wait(({game}) => game.phase === 'reward')));
    await Promise.all(players.map((player) => player.act('done')));
    if (round < 9) {
      await Promise.all(players.map((player) => player.wait(({game}) => game.phase === 'market')));
      await Promise.all(players.map((player) => player.act('lockCart')));
      await Promise.all(players.map((player) => player.wait(({game}) => game.phase === 'upgrades')));
      await Promise.all(players.map((player) => player.act('done')));
    }
  }
  await Promise.all(players.map((player) => player.wait(({game}) => game.phase === 'finished')));
  assert.equal(host.game.members.length, 30);
  assert.ok(host.game.members[0].rank === 1);
  assert.ok(players.every(({game}) => JSON.stringify(game.members) === JSON.stringify(host.game.members)));
  assert.equal(other.host.game.phase, 'lobby');
  assert.equal(other.host.game.members.length, 1);
});

test('starting and joining concurrently never creates a new active seat', async (t) => {
  const {request, create, join, socket} = await fixture(t);
  const {code, host} = await create('Host');
  await join(code, 'Guest');
  const [late] = await Promise.all([
    request('join', {code, name: 'Racing guest'}),
    host.act('start'),
  ]);
  assert.ok(late.status === 200 || late.status === 409);
  assert.equal(host.game.members.length, 2);
  if (late.cookie) await assert.rejects(socket(code, late.cookie), /401/);
});

test('TV display opens a numeric lobby, shows public results and rotates after ten seconds', async (t) => {
  let time = Date.now();
  const {request, socket, url} = await fixture(t, {now: () => time});
  const page = await fetch(url + '/tv');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /display-.*\.js/);
  assert.equal((await request('display', {}, null, 'http://example.invalid')).status, 403);

  const first = await request('display', {});
  const {code, host, members, joinUrl, qrUrl} = first.data;
  assert.match(code, /^\d{4}$/);
  assert.equal(host, '');
  assert.deepEqual(members, []);
  assert.equal(joinUrl, url + '/?lan=1&code=' + code);
  const qr = await fetch(url + qrUrl);
  assert.equal(qr.headers.get('content-type'), 'image/png');
  assert.deepEqual(new Uint8Array(await qr.arrayBuffer()).slice(0, 8), Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10));
  assert.equal((await request('display', {}, first.cookie)).data.code, code);
  assert.equal((await request('join', {code, name: 'No Color', color: null})).status, 400);
  assert.equal((await request('join', {code, name: 'Unknown Color', color: 'arbitrary'})).status, 400);
  const hostJoin = await request('join', {code, name: 'First player', color: 'azure_sky'});
  const guestJoin = await request('join', {code, name: 'Second player', color: 'solar_amber'});
  const a = await socket(code, hostJoin.cookie);
  const b = await socket(code, guestJoin.cookie);
  assert.equal(a.game.host, a.game.me);
  assert.notEqual(b.game.host, b.game.me);
  await b.act('recipe', {recipeSet: 'grandmaster'});
  assert.match(b.error, /Only the host/);
  await a.act('recipe', {recipeSet: 'grandmaster'});
  await a.act('start');
  await b.wait(({game}) => game.phase === 'brewing');
  assert.equal(b.game.recipeSet, 'grandmaster');
  let screen = (await request('display', {}, first.cookie)).data;
  assert.equal(screen.phase, 'brewing');
  assert.equal(screen.round, 1);
  assert.equal(screen.members.find(({id}) => id === a.game.me).color, '#0EA5E9');
  assert.deepEqual(Object.keys(screen).sort(), [
    'code', 'completed', 'deadline', 'host', 'joinUrl', 'members', 'nextLobbyAt', 'phase', 'qrUrl', 'round', 'serverNow',
  ]);

  const players = [a, b];
  for (let round = 1; round <= 9; round++) {
    for (const [phase, action] of [['brewing', 'stop'], ['reward', 'done'], ['market', 'lockCart'], ['upgrades', 'done']]) {
      if (round === 9 && phase === 'market') break;
      await Promise.all(players.map((player) => player.wait(({game}) => game.phase === phase && game.round === round)));
      time += 150;
      await Promise.all(players.map((player) => player.act(action)));
    }
  }
  await a.wait(({game}) => game.phase === 'finished');
  screen = (await request('display', {}, first.cookie)).data;
  assert.equal(screen.phase, 'finished');
  assert.equal(screen.members[0].rank, 1);
  assert.equal(screen.nextLobbyAt, time + 10_000);
  time += 9999;
  assert.equal((await request('display', {}, first.cookie)).data.code, code);
  time += 1;
  const next = (await request('display', {}, first.cookie)).data;
  assert.notEqual(next.code, code);
  assert.equal(next.phase, 'lobby');
  assert.equal(next.host, '');
  assert.equal((await request('resume', {code}, hostJoin.cookie)).status, 200);
});

test('an active display keeps an empty lobby available beyond the normal idle timeout', async (t) => {
  let time = Date.now();
  const {request} = await fixture(t, {now: () => time});
  const first = await request('display', {});
  for (let minute = 0; minute < 12; minute++) {
    time += 60_000;
    assert.equal((await request('display', {}, first.cookie)).data.code, first.data.code);
  }
  assert.equal((await request('join', {code: first.data.code, name: 'Player'})).status, 200);
});
