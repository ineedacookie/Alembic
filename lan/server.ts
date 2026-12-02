import {randomBytes, randomInt} from 'node:crypto';
import {readdir, readFile} from 'node:fs/promises';
import {createServer, IncomingMessage, ServerResponse} from 'node:http';
import {isIPv4} from 'node:net';
import {networkInterfaces} from 'node:os';
import {extname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {WebSocket, WebSocketServer} from 'ws';
import QRCode from 'qrcode';
import {DEFAULT_POTION_SWATCHES} from '../constants';
import {CODE_ALPHABET, CODE_PATTERN, Command, DisplayState, parseCommand, ServerMessage} from './protocol';
import {Room, Seat} from './room';

export {Room} from './room';

const MAX_ROOMS = 8;
const MAX_RETAINED_RESULTS = 32;
const DISPLAY_IDLE = 120_000;
const MAX_CONNECTIONS = 256;
const MAX_PER_IP = 40;
const MAX_BODY = 2048;
const BODY_ERROR = 'Invalid request.';
const ROOM_UNAVAILABLE = 'That room is unavailable or your seat has expired.';
const COOKIE = 'alembic_session';
const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2',
};
type Display = {room: Room; seenAt: number};
type Bucket = {remaining: number; updated: number};
type Peer = {socket: WebSocket; ip: string; alive: boolean; snapshot: string; rate: Bucket};

function take(bucket: Bucket, now: number, limit: number, perSecond: number): boolean {
  bucket.remaining = Math.min(limit, bucket.remaining + (now - bucket.updated) * perSecond / 1000);
  bucket.updated = now;
  if (bucket.remaining < 1) return false;
  bucket.remaining--;
  return true;
}

export function allocateCode(rooms: ReadonlyMap<string, unknown>, pick = randomInt): string {
  const base = CODE_ALPHABET.length;
  const space = base ** 4;
  if (rooms.size >= space) throw new Error('Room codes exhausted.');
  const start = pick(space);
  for (let step = -16; step < space; step++) {
    let value = (step < 0 ? pick(space) : start + step) % space;
    let code = '';
    for (let position = 0; position < 4; position++) {
      code += CODE_ALPHABET[value % base];
      value = Math.floor(value / base);
    }
    if (!rooms.has(code)) return code;
  }
  throw new Error('Room codes exhausted.');
}

function allocateDisplayCode(rooms: ReadonlyMap<string, Room>): string {
  const first = randomInt(9000);
  for (let offset = 0; offset < 9000; offset++) {
    const code = String(1000 + (first + offset) % 9000);
    if (!rooms.has(code)) return code;
  }
  throw new Error('Display room codes exhausted.');
}

function readSession(request: IncomingMessage): string | undefined {
  const match = request.headers.cookie?.match(/(?:^|; *)alembic_session=([a-f0-9]{64})(?=;|$)/);
  return match?.[1];
}

function setSession(response: ServerResponse, session: string): void {
  response.setHeader('Set-Cookie', COOKIE + '=' + session + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400');
}

function getCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const code = input.trim().toUpperCase();
  return CODE_PATTERN.test(code) ? code : null;
}

function getName(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const name = input.normalize('NFC').trim().replace(/ +/g, ' ');
  return /^[\p{L}\p{M}\p{N} ._'’-]{1,24}$/u.test(name) && /[\p{L}\p{N}]/u.test(name) ? name : null;
}

function json(response: ServerResponse, status: number, data: object): void {
  response.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
  response.end(JSON.stringify(data));
}

async function body(request: IncomingMessage): Promise<Record<string, unknown>> {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json' ||
      Number(request.headers['content-length']) > MAX_BODY) throw new Error(BODY_ERROR);
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of request.iterator({destroyOnReturn: false})) {
    length += chunk.length;
    if (length > MAX_BODY) throw new Error(BODY_ERROR);
    chunks.push(chunk);
  }
  const value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(BODY_ERROR);
  return value;
}

async function loadStatic(directory: string) {
  const files = new Map<string, {data: Buffer; type: string}>();
  for (const file of await readdir(directory, {recursive: true, withFileTypes: true})) {
    if (!file.isFile()) continue;
    const type = CONTENT_TYPES[extname(file.name)];
    if (!type) continue;
    const path = join(file.parentPath, file.name);
    files.set(path.slice(directory.length).replaceAll('\\', '/'), {data: await readFile(path), type});
  }
  return files;
}

export function detectLanHost(interfaces = networkInterfaces()): string {
  const candidates = Object.entries(interfaces).flatMap(([name, addresses]) => {
    if (/^(?:utun|tun|tap|wg|tailscale|docker|veth|virbr|br-|bridge|vmnet|vbox|hyper-v)/i.test(name)) {
      return [];
    }
    const wifi = /^(?:en0$|wl|wi[- ]?fi|wireless)/i.test(name);
    return (addresses ?? []).filter(({address, family, internal}) =>
      !internal && family === 'IPv4' && /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2[0-9]|3[01])\.)/.test(address),
    ).map(({address}) => ({address, wifi}));
  });
  return (candidates.find(({wifi}) => wifi) ?? candidates[0])?.address ?? '127.0.0.1';
}

export async function startServer({
  host = '127.0.0.1', port = 8080, now = () => performance.timeOrigin + performance.now(),
}: {host?: string; port?: number; now?: () => number} = {}) {
  if (!isIPv4(host) || host === '0.0.0.0') throw new Error('Set ALEMBIC_HOST to a specific IPv4 address.');
  const files = await loadStatic(fileURLToPath(new URL('./public', import.meta.url)));
  const rooms = new Map<string, Room>();
  const displays = new Map<string, Display>();
  const displayRates = new Map<string, Bucket>();
  const qrImages = new WeakMap<Room, Promise<Buffer>>();
  const peers = new Map<Seat, Peer>();
  const ips = new Map<string, Bucket>();
  const socketsByIp = new Map<string, number>();
  const ws = new WebSocketServer({noServer: true, maxPayload: MAX_BODY, perMessageDeflate: false});
  let allowedHosts: Set<string>;

  function sameOrigin(request: IncomingMessage): boolean {
    return allowedHosts.has(request.headers.host ?? '') &&
      request.headers.origin === 'http://' + request.headers.host;
  }

  function requestAllowed(ip: string, buckets = ips, limit = 96, perSecond = 0.5): boolean {
    const time = now();
    let rate = buckets.get(ip);
    if (!rate) {
      if (buckets.size >= 2048) return false;
      rate = {remaining: limit, updated: time};
      buckets.set(ip, rate);
    }
    return take(rate, time, limit, perSecond);
  }

  function send(peer: Peer, message: ServerMessage & {serverNow?: number}): void {
    if (peer.socket.readyState !== WebSocket.OPEN) return;
    if (peer.socket.bufferedAmount > 128 * 1024) {
      peer.socket.terminate();
      return;
    }
    peer.socket.send(JSON.stringify(message));
  }

  function exit(seat: Seat, message: string): void {
    const peer = peers.get(seat);
    if (!peer) return;
    peers.delete(seat);
    send(peer, {type: 'exit', message});
    peer.socket.close(1000);
  }

  function broadcast(room: Room, previous: Seat[] = []): void {
    for (const seat of previous) {
      if (!room.seatFor(seat.session)) exit(seat, 'You left this room or the host removed your seat.');
    }
    for (const seat of room.seats.values()) {
      const peer = peers.get(seat);
      if (!peer) continue;
      const snapshot = room.snapshot(seat);
      const serialized = JSON.stringify(snapshot);
      if (serialized === peer.snapshot) continue;
      peer.snapshot = serialized;
      send(peer, {...snapshot, serverNow: now()});
    }
  }

  function removeRoom(room: Room): void {
    rooms.delete(room.code);
    for (const seat of room.seats.values()) exit(seat, 'This room has expired.');
  }

  function activeRoom(code: string | null): Room | undefined {
    const room = code ? rooms.get(code) : undefined;
    if (!room) return;
    const time = now();
    const hasDisplay = room.phase === 'lobby' && [...displays.values()].some(
      (display) => display.room === room && time - display.seenAt < DISPLAY_IDLE,
    );
    if (room.expired(time, hasDisplay)) {
      removeRoom(room);
      return;
    }
    return room;
  }

  function hasRoomCapacity(): boolean {
    return [...rooms.values()].filter((room) => room.phase !== 'finished').length < MAX_ROOMS;
  }

  function inviteUrl(code: string): string {
    return 'http://' + authority + '/?lan=1&code=' + code;
  }

  function displayState(response: ServerResponse, existing: string | undefined): void {
    const time = now();
    const session = existing ?? randomBytes(32).toString('hex');
    let display = displays.get(session);
    if (display && time - display.seenAt < DISPLAY_IDLE) display.seenAt = time;
    const previous = display && activeRoom(display.room.code) === display.room ? display.room : undefined;
    const nextLobbyAt = previous?.nextLobbyAt ?? null;
    if (!previous || (nextLobbyAt !== null && time >= nextLobbyAt)) {
      if (!hasRoomCapacity()) {
        json(response, 409, {error: 'Waiting for a room to become available.'});
        return;
      }
      const room = new Room(allocateDisplayCode(rooms), time);
      rooms.set(room.code, room);
      display = {room, seenAt: time};
      displays.set(session, display);
    }
    const room = display!.room;
    display!.seenAt = time;
    setSession(response, session);
    const state: DisplayState = {
      ...room.publicSnapshot(),
      serverNow: time,
      joinUrl: inviteUrl(room.code),
      nextLobbyAt: room.nextLobbyAt,
      qrUrl: '/join-qr?code=' + room.code,
    };
    json(response, 200, state);
  }

  async function joinQr(response: ServerResponse, code: string | null): Promise<void> {
    const room = activeRoom(code);
    if (!room || room.phase !== 'lobby' || ![...displays.values()].some((display) => display.room === room)) {
      response.writeHead(404).end();
      return;
    }
    let image = qrImages.get(room);
    if (!image) {
      image = QRCode.toBuffer(inviteUrl(room.code), {scale: 8, margin: 4});
      qrImages.set(room, image);
    }
    const png = await image;
    response.writeHead(200, {'Content-Type': 'image/png', 'Content-Length': png.length, 'Cache-Control': 'no-store'});
    response.end(png);
  }

  async function api(request: IncomingMessage, response: ServerResponse, path: string): Promise<void> {
    if (request.method !== 'POST' || !sameOrigin(request)) {
      json(response, 403, {error: 'Request denied.'});
      return;
    }
    const ip = request.socket.remoteAddress ?? 'unknown';
    const allowed = path === '/api/display' ? requestAllowed(ip, displayRates, 24, 12) : requestAllowed(ip);
    if (!allowed) {
      json(response, 429, {error: 'Too many requests. Try again shortly.'});
      return;
    }
    let input: Record<string, unknown>;
    try {
      input = await body(request);
    } catch {
      response.setHeader('Connection', 'close');
      request.resume();
      json(response, 400, {error: BODY_ERROR});
      return;
    }
    const existing = readSession(request);
    if (path === '/api/display') {
      displayState(response, existing);
      return;
    }
    const code = getCode(input.code);
    const name = getName(input.name);
    if (path === '/api/resume') {
      const room = activeRoom(code);
      if (room && existing && room.seatFor(existing)) {
        setSession(response, existing);
        json(response, 200, {code: room.code});
      } else {
        json(response, 404, {error: ROOM_UNAVAILABLE});
      }
      return;
    }
    if (!name) {
      json(response, 400, {error: 'Enter a name with 1–24 letters, numbers, or common name punctuation.'});
      return;
    }
    const color = DEFAULT_POTION_SWATCHES.find((swatch) => swatch.id === input.color)?.hex;
    if (!color) {
      json(response, 400, {error: 'Choose a potion color.'});
      return;
    }
    const session = existing ?? randomBytes(32).toString('hex');
    const time = now();
    let room: Room | undefined;
    if (path === '/api/create') {
      if (!hasRoomCapacity() || [...rooms.values()].filter((entry) => entry.phase !== 'finished' && entry.seatFor(session)).length >= 3) {
        json(response, 409, {error: 'The server has reached its room limit. Try again when a room closes.'});
        return;
      }
      room = new Room(allocateCode(rooms), time);
      rooms.set(room.code, room);
    } else {
      room = activeRoom(code);
    }
    if (!room) {
      json(response, 404, {error: 'No room matches that code.'});
      return;
    }
    const previous = [...room.seats.values()];
    room.tick(time);
    const error = room.join(session, name, color, time);
    broadcast(room, previous);
    if (error) {
      json(response, 409, {error});
      return;
    }
    setSession(response, session);
    json(response, 200, {code: room.code});
  }

  const server = createServer({requestTimeout: 10_000, headersTimeout: 5_000, maxHeaderSize: 8192}, (request, response) => {
    const hostname = request.headers.host ?? '';
    if (!allowedHosts.has(hostname)) {
      response.writeHead(421).end();
      return;
    }
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Content-Security-Policy', [
      "default-src 'self'", "img-src 'self' data: blob:", "style-src 'self' 'unsafe-inline'",
      "connect-src 'self' ws://" + hostname, "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'",
    ].join('; '));
    const path = request.url?.split('?')[0] ?? '';
    if (['/api/create', '/api/join', '/api/resume', '/api/display'].includes(path)) {
      void api(request, response, path).catch(() => {
        console.warn('LAN request failed.');
        if (!response.headersSent) json(response, 500, {error: 'The server could not complete the request.'});
        else response.end();
      });
      return;
    }
    if (request.method === 'GET' && path === '/join-qr') {
      const query = new URLSearchParams(request.url!.slice(path.length));
      void joinQr(response, getCode(query.get('code'))).catch(() => response.writeHead(500).end());
      return;
    }
    const file = files.get(path === '/' ? '/index.html' : path === '/tv' || path === '/tv/' ? '/tv.html' : path);
    if (!file || !['GET', 'HEAD'].includes(request.method ?? '')) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': file.type, 'Content-Length': file.data.length,
      'Cache-Control': path.startsWith('/bundle/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    response.end(request.method === 'HEAD' ? undefined : file.data);
  });
  server.maxConnections = 512;

  server.on('upgrade', (request, socket, head) => {
    const ip = request.socket.remoteAddress ?? 'unknown';
    const deny = (status: string) => socket.end('HTTP/1.1 ' + status + '\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    if (!request.url?.startsWith('/game?') || !sameOrigin(request)) {
      deny('403 Forbidden');
      return;
    }
    if (ws.clients.size >= MAX_CONNECTIONS || (socketsByIp.get(ip) ?? 0) >= MAX_PER_IP || !requestAllowed(ip)) {
      deny('429 Too Many Requests');
      return;
    }
    const session = readSession(request);
    const room = activeRoom(getCode(new URLSearchParams(request.url.slice(6)).get('code')));
    if (!room || !session) {
      deny('401 Unauthorized');
      return;
    }
    const previous = [...room.seats.values()];
    room.tick(now());
    const seat = room.seatFor(session);
    if (!seat) {
      broadcast(room, previous);
      deny('401 Unauthorized');
      return;
    }
    ws.handleUpgrade(request, socket, head, (connection) => {
      const peer: Peer = {
        socket: connection, ip, alive: true, snapshot: '',
        rate: {remaining: 24, updated: now()},
      };
      const earlier = peers.get(seat);
      peers.set(seat, peer);
      socketsByIp.set(ip, (socketsByIp.get(ip) ?? 0) + 1);
      if (earlier) {
        send(earlier, {type: 'exit', message: 'This seat moved to another tab or device.'});
        earlier.socket.close(1000);
      }
      room.presence(seat, true, now());
      broadcast(room, previous);
      connection.on('pong', () => { peer.alive = true; });
      connection.on('error', () => console.warn('LAN socket error.'));
      connection.on('close', () => {
        const count = (socketsByIp.get(peer.ip) ?? 1) - 1;
        if (count) socketsByIp.set(peer.ip, count);
        else socketsByIp.delete(peer.ip);
        if (peers.get(seat) !== peer) return;
        peers.delete(seat);
        room.presence(seat, false, now());
        broadcast(room);
      });
      connection.on('message', (data, binary) => {
        if (peers.get(seat) !== peer) return;
        if (!take(peer.rate, now(), 24, 8)) {
          connection.close(1008, 'Too many messages.');
          return;
        }
        let command: Command | null = null;
        try {
          if (!binary) command = parseCommand(JSON.parse(data.toString()));
        } catch {
          // Invalid JSON uses the same response as any invalid command.
        }
        if (!command) {
          send(peer, {type: 'error', message: 'Invalid command.'});
          return;
        }
        const previous = [...room.seats.values()];
        const error = room.command(seat, command, now());
        if (error) {
          peer.snapshot = '';
          send(peer, {type: 'error', message: error});
        }
        broadcast(room, previous);
      });
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Server address unavailable.');
  const authority = host + ':' + address.port;
  allowedHosts = new Set([authority]);
  if (host === '127.0.0.1') allowedHosts.add('localhost:' + address.port);

  const sweep = setInterval(() => {
    const time = now();
    for (const [session, display] of displays) {
      if (time - display.seenAt >= DISPLAY_IDLE) displays.delete(session);
    }
    for (const code of rooms.keys()) {
      const room = activeRoom(code);
      if (!room) continue;
      const previous = [...room.seats.values()];
      const phase = room.phase;
      room.tick(time);
      if (phase !== room.phase || previous.length !== room.seats.size) broadcast(room, previous);
    }
    const retained = [...rooms.values()].filter((room) => room.phase === 'finished');
    retained.sort((a, b) => a.nextLobbyAt! - b.nextLobbyAt!);
    for (const room of retained.slice(0, Math.max(0, retained.length - MAX_RETAINED_RESULTS))) {
      if (room.nextLobbyAt! <= time) removeRoom(room);
    }
  }, 250);
  const heartbeat = setInterval(() => {
    for (const peer of peers.values()) {
      if (!peer.alive) peer.socket.terminate();
      else if (peer.socket.readyState === WebSocket.OPEN) {
        peer.alive = false;
        peer.socket.ping();
        send(peer, {type: 'heartbeat'});
      }
    }
    for (const buckets of [ips, displayRates]) {
      for (const [ip, rate] of buckets) if (now() - rate.updated > 15 * 60_000) buckets.delete(ip);
    }
  }, 15_000);

  return {
    url: 'http://' + authority,
    close: () => new Promise<void>((resolve, reject) => {
      clearInterval(sweep);
      clearInterval(heartbeat);
      for (const socket of ws.clients) socket.terminate();
      ws.close();
      server.close((error) => error ? reject(error) : resolve());
    }),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.ALEMBIC_PORT ?? '8080');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Choose a port from 1024 to 65535.');
  const game = await startServer({host: process.env.ALEMBIC_HOST ?? detectLanHost(), port});
  console.log('Play on LAN: ' + game.url + '/?lan=1');
  console.log('TV display: ' + game.url + '/tv');
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => void game.close());
}
