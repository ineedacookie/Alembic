import {CAPACITY, PHASE_LABELS, TOTAL_ROUNDS} from './protocol';
import type {DisplayState, Member} from './protocol';
import './display.css';

const element = (id: string) => document.getElementById(id)!;
const lobby = element('lobby');
const game = element('game');
const connection = element('connection');
const qr = element('qr') as HTMLImageElement;
let state: DisplayState | null = null;
let serverOffset = 0;
let rendered = '';
let lastCode = '';
let retry = 1000;

function text(parent: HTMLElement, value: string) {
  if (parent.textContent !== value) parent.textContent = value;
}

function renderPlayers(list: HTMLElement, members: Member[], host?: string): void {
  const entries = document.createDocumentFragment();
  list.classList.toggle('tv-many', members.length > 18);
  for (const [index, member] of members.entries()) {
    const entry = document.createElement('li');
    const label = document.createElement('span');
    const dot = document.createElement('span');
    dot.className = 'tv-swatch';
    dot.style.backgroundColor = member.color;
    dot.setAttribute('aria-hidden', 'true');
    label.appendChild(dot);
    const status = host !== undefined
      ? (host === member.id ? ' · Host' : '') + (member.connected ? '' : ' · Offline') : '';
    const rank = host === undefined ? (member.rank || index + 1) + '. ' : '';
    label.appendChild(document.createTextNode(rank + member.name + status));
    entry.appendChild(label);
    if (host === undefined) {
      const points = document.createElement('strong');
      points.textContent = member.vp + ' VP';
      entry.appendChild(points);
    }
    entries.appendChild(entry);
  }
  list.textContent = '';
  list.appendChild(entries);
}

function render(snapshot: DisplayState): void {
  const inLobby = snapshot.phase === 'lobby';
  const finished = snapshot.phase === 'finished';
  lobby.hidden = !inLobby;
  game.hidden = inLobby;
  element('winner-panel').hidden = !finished;
  if (inLobby) {
    if (lastCode !== snapshot.code) {
      text(element('code'), snapshot.code);
      text(element('join-address'), location.host + '  ·  Same Wi-Fi');
      qr.src = snapshot.qrUrl;
      lastCode = snapshot.code;
    }
    const count = snapshot.members.filter((member) => member.connected).length;
    text(element('connected'), count + ' / ' + CAPACITY + ' players connected');
    text(element('lobby-status'), count < 2
      ? 'Waiting for at least two players.'
      : 'The host can start from their device.');
    renderPlayers(element('lobby-players'), snapshot.members, snapshot.host);
    return;
  }
  text(element('round'), 'Round ' + snapshot.round + ' / ' + TOTAL_ROUNDS);
  text(element('phase'), PHASE_LABELS[snapshot.phase]);
  text(element('progress'), finished ? '' : snapshot.completed + ' / ' + snapshot.members.length + ' finished this stage');
  renderPlayers(element('leaderboard'), snapshot.members);
  if (finished) {
    const winners = snapshot.members.filter((member) => member.rank === 1);
    const names = winners.slice(0, 3).map((member) => member.name).join(', ');
    text(element('winner-label'), winners.length > 1 ? 'Shared win' : 'Winner');
    text(element('winner'), names + (winners.length > 3 ? ' and ' + (winners.length - 3) + ' more' : ''));
  }
}

function tick(): void {
  if (!state) return;
  const current = performance.now() + serverOffset;
  const remaining = state.deadline === null ? 0 : Math.max(0, Math.ceil((state.deadline - current) / 1000));
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  text(element('clock'), state.deadline === null ? '' : minutes + ':' + (seconds < 10 ? '0' : '') + seconds);
  const next = state.nextLobbyAt === null ? 0 : Math.max(0, Math.ceil((state.nextLobbyAt - current) / 1000));
  if (state.nextLobbyAt !== null) text(element('next-lobby'), next ? 'New lobby in ' + next + 's' : 'Opening the next lobby…');
}

function poll(): void {
  const request = new XMLHttpRequest();
  request.open('POST', '/api/display');
  request.timeout = 5000;
  request.setRequestHeader('Content-Type', 'application/json');
  request.onloadend = () => {
    if (request.status === 200) {
      try {
        const incoming = JSON.parse(request.responseText) as DisplayState;
        const {serverNow, ...room} = incoming;
        serverOffset = serverNow - performance.now();
        state = incoming;
        const revision = JSON.stringify(room);
        if (rendered !== revision) {
          render(incoming);
          rendered = revision;
        }
        tick();
        text(connection, '');
        retry = 1000;
      } catch {
        text(connection, 'Could not update the display. Retrying…');
      }
    } else {
      text(connection, request.status === 409 ? 'Waiting for a lobby…' : 'Connecting to the LAN server…');
      retry = Math.min(retry * 2, 5000);
    }
    const untilLobby = state && state.nextLobbyAt !== null ? state.nextLobbyAt - (performance.now() + serverOffset) : retry;
    window.setTimeout(poll, request.status === 200 && untilLobby > 0 ? Math.min(retry, untilLobby + 30) : retry);
  };
  request.send('{}');
}

window.setInterval(tick, 200);
poll();
