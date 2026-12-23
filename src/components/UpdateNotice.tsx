import { useState } from 'react';
import { applyUpdate, useUpdateReady } from '../appUpdate';
import { useI18n } from '../i18n';

export function UpdateNotice() {
  const { t } = useI18n();
  const ready = useUpdateReady();
  const [later, setLater] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!ready || later) return null;
  return (
    <div className="update-notice" role="status">
      <span>{t.update.ready}</span>
      <button type="button" className="btn btn-primary" disabled={busy}
        onClick={() => { setBusy(true); void applyUpdate(); }}>{t.update.apply}</button>
      <button type="button" className="btn" onClick={() => setLater(true)}>{t.update.later}</button>
    </div>
  );
}
