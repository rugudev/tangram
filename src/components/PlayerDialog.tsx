import { useEffect, useMemo, useRef, useState } from 'react';
import { PUZZLE_CATALOG } from '../core';
import { useI18n } from '../i18n';
import { playerLabels, type createPlayerStore, type PlayerChange, type Players } from '../storage/players';
import type { PersistedUserData } from '../storage/userDataStore';

interface Props {
  players: Players;
  store: ReturnType<typeof createPlayerStore>;
  current: PersistedUserData;
  onChange: (players: Players) => void;
  onClose: () => void;
}

export function PlayerDialog({ players, store, current, onChange, onClose }: Props) {
  const { t: { players: labels }, format } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const rows = useMemo(() => {
    const names = playerLabels(players.list, labels.first);
    return players.list.map(player => {
      const active = player.id === players.active;
      const data = active ? current : store.dataFor(player.id).load();
      return {
        ...player, active, name: names.get(player.id)!,
        count: Object.keys(data.completions).length,
      };
    });
  }, [players, current, store, labels.first]);

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, []);

  function apply(action: PlayerChange) {
    const result = store.change(players.active, current, action, labels.first);
    if (typeof result === 'string') {
      setError(labels[result]);
      return;
    }
    onChange(result);
    onClose();
  }

  return (
    <dialog className="player-dialog" ref={dialog} aria-labelledby="players-title" onCancel={onClose}>
      <div className="player-heading">
        <h2 id="players-title">{labels.title}</h2>
        <button type="button" className="btn" onClick={onClose}>{labels.done}</button>
      </div>
      <p>{labels.local}</p>
      <div className="player-list">
        {rows.map(player => (
          <button type="button" key={player.id}
            className="player-row" aria-current={player.active || undefined}
            onClick={() => {
              if (!player.active) return apply({ type: 'switch', id: player.id });
              setRenaming(true);
              setName(player.name);
              setError('');
              dialog.current?.querySelector('input')?.focus();
            }}>
            <span className="player-avatar" aria-hidden="true">{Array.from(player.name)[0]}</span>
            <span className="player-detail">
              <strong>{player.name}</strong>
              <span>{format(labels.progress, { count: player.count, total: PUZZLE_CATALOG.length })}</span>
            </span>
            <span>{player.active ? labels.rename : labels.switch}</span>
          </button>
        ))}
      </div>
      <form onSubmit={e => {
        e.preventDefault();
        apply({ type: renaming ? 'rename' : 'add', name });
      }}>
        <label htmlFor="player-name">{renaming ? labels.rename : labels.add}</label>
        <div className="player-form-row">
          <input id="player-name" maxLength={32} autoComplete="off" placeholder={labels.name}
            value={name} onChange={e => { setName(e.target.value); setError(''); }} />
          <button className="btn btn-primary" disabled={!name.trim()}>
            {renaming ? labels.save : labels.play}
          </button>
          {renaming && (
            <button type="button" className="btn" onClick={() => {
              setRenaming(false);
              setName('');
              setError('');
            }}>{labels.cancel}</button>
          )}
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
    </dialog>
  );
}
