import {useEffect, useRef, useState} from 'react';
import type {Action, Command, ServerMessage, Snapshot} from './protocol';

type ConnectionState = 'connecting' | 'connected' | 'closed';

export async function roomRequest(action: 'create' | 'join' | 'resume', data: {code?: string; name?: string; color?: string}, signal?: AbortSignal) {
  const response = await fetch('/api/' + action, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(data),
    signal,
  });
  const result: {code?: string; error?: string} = await response.json();
  return {...result, status: response.status};
}

export function useRoomConnection(code: string) {
  const [state, setState] = useState<ConnectionState>('connecting');
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const current = useRef<Snapshot | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const pending = useRef<number | null>(null);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let retryTimer = 0;
    let openTimer = 0;
    let watchTimer = 0;
    let delay = 500;
    const controller = new AbortController();
    let closed = false;

    function retry() {
      if (closed || controller.signal.aborted) return;
      pending.current = null;
      setBusy(false);
      setState('connecting');
      retryTimer = window.setTimeout(async () => {
        try {
          const result = await roomRequest('resume', {code}, controller.signal);
          if (controller.signal.aborted) return;
          if (result.status === 404) {
            closed = true;
            setError(result.error ?? 'This room has expired.');
            setState('closed');
            return;
          }
          if (result.status === 200) {
            connect();
            return;
          }
        } catch {
          // The local server may be coming back or Wi-Fi may still be down.
        }
        retry();
      }, delay);
      delay = Math.min(delay * 2, 8000);
    }

    function connect() {
      const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const connection = new WebSocket(scheme + '//' + location.host + '/game?code=' + encodeURIComponent(code));
      socket = connection;
      socketRef.current = connection;
      let lastMessage = performance.now();
      let receivedSnapshot = false;
      function reconnect() {
        if (socket !== connection) return;
        socket = null;
        socketRef.current = null;
        window.clearTimeout(openTimer);
        window.clearInterval(watchTimer);
        connection.close();
        retry();
      }
      openTimer = window.setTimeout(reconnect, 10_000);
      watchTimer = window.setInterval(() => {
        if (performance.now() - lastMessage > 36_000) reconnect();
      }, 5000);
      connection.onmessage = (event) => {
        if (controller.signal.aborted || socket !== connection) return;
        lastMessage = performance.now();
        const message: ServerMessage & {serverNow?: number} = JSON.parse(event.data);
        if (message.type === 'exit') {
          closed = true;
          setError(message.message);
          setState('closed');
          setBusy(false);
          return;
        }
        if (message.type === 'error') {
          pending.current = null;
          setBusy(false);
          setError(message.message);
          return;
        }
        if (message.type !== 'state') return;
        window.clearTimeout(openTimer);
        delay = 500;
        setState('connected');
        if (message.deadline !== current.current?.deadline || !receivedSnapshot) {
          setDeadline(message.deadline === null ? null : performance.now() + message.deadline - (message.serverNow ?? Date.now()));
        }
        receivedSnapshot = true;
        current.current = message;
        if (pending.current !== null && message.sequence >= pending.current) {
          pending.current = null;
          setBusy(false);
        }
        setSnapshot(message);
      };
      connection.onclose = reconnect;
    }

    connect();
    return () => {
      controller.abort();
      window.clearTimeout(retryTimer);
      window.clearTimeout(openTimer);
      window.clearInterval(watchTimer);
      socket?.close();
    };
  }, [code]);

  function send(action: Action) {
    const socket = socketRef.current;
    const game = current.current;
    if (!game || socket?.readyState !== WebSocket.OPEN || pending.current !== null) return false;
    const command: Command = {...action, sequence: game.sequence + 1, round: game.round, phase: game.phase};
    pending.current = command.sequence;
    setBusy(true);
    setError('');
    socket.send(JSON.stringify(command));
    return true;
  }

  return {state, snapshot, deadline, error, busy, send};
}
