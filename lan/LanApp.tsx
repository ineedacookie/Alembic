import React, {FormEvent, useEffect, useRef, useState} from 'react';
import App from '../App';
import {DEFAULT_POTION_SWATCHES} from '../constants';
import {CAPACITY, CODE_INPUT_PATTERN, CODE_PATTERN} from './protocol';
import type {Action, Snapshot} from './protocol';
import {roomRequest, useRoomConnection} from './useRoomConnection';
import './lan.css';

const params = new URLSearchParams(location.search);
const invitedCode = (params.get('code') ?? '').toUpperCase();
const validInvite = CODE_PATTERN.test(invitedCode);
export default function LanApp() {
  const [room, setRoom] = useState('');
  const [code, setCode] = useState(validInvite ? invitedCode : '');
  const [name, setName] = useState('');
  const [color, setColor] = useState('');
  const [mode, setMode] = useState<'create' | 'join'>(validInvite ? 'join' : 'create');
  const [busy, setBusy] = useState(validInvite);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!validInvite) return;
    const controller = new AbortController();
    void roomRequest('resume', {code: invitedCode}, controller.signal)
      .then((result) => {if (result.code) setRoom(result.code);})
      .catch(() => {if (!controller.signal.aborted) setError('Could not reach the LAN server.');})
      .finally(() => {if (!controller.signal.aborted) setBusy(false);});
    return () => controller.abort();
  }, []);

  function reset() {
    setRoom('');
    setCode('');
    setError('');
    history.replaceState(null, '', '/?lan=1');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await roomRequest(mode, {name, color, ...(mode === 'join' ? {code} : {})});
      if (result.code) {
        history.replaceState(null, '', '/?lan=1&code=' + result.code);
        setRoom(result.code);
      } else {
        setError(result.error ?? 'Could not open the room.');
      }
    } catch {
      setError('Could not reach the LAN server.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="lan-page">
      {room ? <RoomView key={room} code={room} onExit={reset} /> : (
        <section className="lan-card lan-entry" aria-labelledby="lan-heading">
          <img className="lan-crest" src="/assets/images/title_apothecary_crest.png" alt="" />
          <h1 id="lan-heading">Play on LAN</h1>
          <p>Play Alembic together on the same Wi-Fi.</p>
          <div className="lan-actions" aria-label="Room options">
            <button type="button" aria-pressed={mode === 'create'} onClick={() => setMode('create')}>Create a room</button>
            <button type="button" aria-pressed={mode === 'join'} onClick={() => setMode('join')}>Join a room</button>
          </div>
          <form onSubmit={submit} className="lan-form">
            <label>Display name
              <input required maxLength={24} autoComplete="nickname" value={name} onChange={(event) => setName(event.target.value)} />
            </label>
            {mode === 'join' && <label>Room code
              <input required minLength={4} maxLength={4} pattern={CODE_INPUT_PATTERN} inputMode={validInvite && /^\d{4}$/.test(invitedCode) ? 'numeric' : 'text'} value={code}
                autoComplete="off" autoCapitalize="characters" spellCheck={false}
                onChange={(event) => setCode(event.target.value.toUpperCase())} />
            </label>}
            <fieldset className="lan-colors">
              <legend>Potion color</legend>
              {DEFAULT_POTION_SWATCHES.map((swatch) => <label key={swatch.id}>
                <input type="radio" name="potionColor" required value={swatch.id} checked={color === swatch.id}
                  onChange={(event) => setColor(event.target.value)} />
                <span className="lan-swatch" aria-hidden="true" style={{backgroundColor: swatch.hex}} />
                <span>{swatch.name}</span>
              </label>)}
            </fieldset>
            {error && <p className="lan-error" role="alert">{error}</p>}
            <button className="lan-primary" disabled={busy}>{busy ? 'Connecting…' : mode === 'create' ? 'Create Room' : 'Join Game'}</button>
          </form>
          <div className="lan-actions"><a href="/">Back to title</a><a href="/tv">Open TV Display</a></div>
        </section>
      )}
    </main>
  );
}

function RoomView({code, onExit}: {code: string; onExit: () => void}) {
  const {state, snapshot, deadline, error, busy, send} = useRoomConnection(code);
  if (state === 'closed') return <section className="lan-card lan-entry" role="status">
    <h1>Room closed</h1><p>{error}</p><button onClick={onExit}>Back to LAN</button>
  </section>;
  if (!snapshot) return <section className="lan-card lan-entry" role="status">
    <h1>Connecting to {code}</h1><button onClick={onExit}>Back to LAN</button>
  </section>;

  const disabled = busy || state !== 'connected';
  if (snapshot.phase !== 'lobby') {
    return <App lan={{snapshot, deadline, disabled, reconnecting: state !== 'connected', error, send, onExit}} />;
  }
  return (
    <div className="lan-room lan-room-lobby">
      {state === 'connecting' && <p className="lan-notice" role="status">Reconnecting…</p>}
      {error && <p className="lan-error lan-notice" role="alert">{error}</p>}
      <Lobby game={snapshot} disabled={disabled} send={send} />
    </div>
  );
}

function Lobby({game, disabled, send}: {game: Snapshot; disabled: boolean; send: (action: Action) => void}) {
  const [copyNotice, setCopyNotice] = useState('');
  const inviteRef = useRef<HTMLInputElement>(null);
  const host = game.host === game.me;
  const connected = game.members.filter((player) => player.connected).length;
  const invite = location.origin + '/?lan=1&code=' + game.code;

  async function copy() {
    try {
      if (!navigator.clipboard) throw new Error();
      await navigator.clipboard.writeText(invite);
      setCopyNotice('Invite copied');
    } catch {
      inviteRef.current?.focus();
      inviteRef.current?.select();
      let copied = false;
      try {copied = document.execCommand('copy');} catch { /* The selected input remains available. */ }
      setCopyNotice(copied ? 'Invite copied' : 'Link selected. Copy it to share.');
    }
  }

  return <section className="lan-card">
    <h1>Guild Lobby</h1>
    <p className="lan-code" aria-label={'Room code ' + game.code}>{game.code}</p>
    <div className="lan-invite">
      <input ref={inviteRef} aria-label="Invite link" value={invite} readOnly onFocus={(event) => event.currentTarget.select()} />
      <button onClick={() => void copy()}>Copy invite</button>
    </div>
    <p role="status">{copyNotice}</p>
    <h2>{connected} / {CAPACITY} connected</h2>
    <ul className="lan-roster">
      {game.members.map((player) => <li key={player.id}>
        <span><span className="lan-swatch" style={{backgroundColor: player.color}} aria-hidden="true" />{player.name}{player.id === game.me ? ' (you)' : ''}
          {player.id === game.host && <small>Host</small>}
          {!player.connected && <small>Offline</small>}
        </span>
        {host && player.id !== game.me && <button disabled={disabled} onClick={() => send({action: 'kick', playerId: player.id})}
          aria-label={'Remove ' + player.name}>Remove</button>}
      </li>)}
    </ul>
    {host ? (
      <label>Recipe set
        <select className="ml-2 rounded border border-[#8f673e] bg-[#fff9eb] p-2" value={game.recipeSet} disabled={disabled}
          onChange={(event) => send({action: 'recipe', recipeSet: event.target.value === 'grandmaster' ? 'grandmaster' : 'apprentice'})}>
          <option value="apprentice">Apprentice</option>
          <option value="grandmaster">Grandmaster</option>
        </select>
      </label>
    ) : <p>Recipe set · {game.recipeSet === 'grandmaster' ? 'Grandmaster' : 'Apprentice'}</p>}
    <div className="lan-actions">
      <button disabled={disabled} onClick={() => send({action: 'leave'})}>Leave Lobby</button>
      {host && <button className="lan-primary" disabled={disabled || connected < 2} onClick={() => send({action: 'start'})}>Start Game</button>}
    </div>
    <p>{host ? 'Starting locks the lobby. At least two connected players are needed.' : 'Waiting for the host to start.'}</p>
  </section>;
}
