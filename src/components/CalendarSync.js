// Google Calendar connection: background sync while signed in, and the Settings section where
// the calendar's secret iCal address is pasted. The address itself stays in the main process.
import { html, useEffect, useState } from '../lib/h.js';
import { isElectron } from '../lib/bridge.js';
import { useUi, useSession, syncCalendar, loadCalendarStatus, connectCalendar, disconnectCalendar, confirmDialog, toast } from '../lib/store.js';
import { relativeTime } from '../lib/time.js';
import { Button, Icon, cx } from './ui.js';

const SYNC_EVERY_MS = 10 * 60 * 1000;
const cleanError = (err) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

// Syncs when a profile signs in and every 10 minutes after, if a calendar is connected.
export function useCalendarSync() {
  const { profile } = useSession();
  useEffect(() => {
    if (!isElectron || !profile) return undefined;
    let timer = null;
    loadCalendarStatus().then((status) => {
      if (!status?.connected) return;
      syncCalendar();
      timer = setInterval(syncCalendar, SYNC_EVERY_MS);
    });
    return () => clearInterval(timer);
  }, [profile?.id]);
}

export function CalendarSyncSettings() {
  const { calendar } = useUi();
  const status = calendar?.status;
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (isElectron && !status) loadCalendarStatus(); }, []);

  if (!isElectron) return html`<p class="set-hint">Google Calendar is connected in the desktop app.</p>`;

  const connect = async () => {
    setBusy(true);
    setError('');
    try {
      await connectCalendar(address);
      setAddress('');
      toast('Google Calendar connected', { icon: 'calendar-check' });
    } catch (err) {
      setError(cleanError(err));
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    const ok = await confirmDialog({
      title: 'Disconnect Google Calendar?',
      message: 'Meeting suggestions stop and the saved address is deleted from this computer. Entries you already logged stay.',
      confirmLabel: 'Disconnect',
    });
    if (ok) await disconnectCalendar();
  };

  if (status?.connected) {
    const count = calendar?.events?.length || 0;
    return html`<div class="calsync">
      <div class=${cx('update-status', status.lastError ? 'is-warn' : 'is-ok')}>
        <${Icon} name=${status.lastError ? 'triangle-alert' : 'calendar-check'} size=${15} />
        <span>
          Connected to <b>${status.owner}</b>.
          ${status.lastError
            ? html` Last sync failed: ${status.lastError}`
            : status.lastSync ? html` <span class="muted">Synced ${relativeTime(status.lastSync)} · ${count} ${count === 1 ? 'meeting' : 'meetings'} from the last 30 days and next 45</span>` : ''}
        </span>
        <div class="toolbar-spacer"></div>
        <${Button} size="sm" icon="refresh-cw" disabled=${calendar?.syncing} onClick=${syncCalendar}>${calendar?.syncing ? 'Syncing…' : 'Sync now'}<//>
        <${Button} size="sm" variant="ghost" onClick=${disconnect}>Disconnect<//>
      </div>
      <p class="set-hint">Meetings you haven't logged show as dashed suggestions on the calendar and under "To log from your calendar". Click one to log it with the time filled in, or × to skip it. Declined, cancelled and all-day items are left out. FieldLogger only reads titles, times, locations and attendee emails, and doesn't keep the meetings; only what you log is saved.</p>
    </div>`;
  }

  return html`<div class="calsync">
    <ol class="calsync-steps">
      <li>In Google Calendar, open <b>Settings</b>, pick your calendar under <b>Settings for my calendars</b>, then <b>Integrate calendar</b>.</li>
      <li>Copy <b>Secret address in iCal format</b> (the eye icon shows it) and paste it below.</li>
    </ol>
    <div class="calsync-row">
      <input class="input" type="password" value=${address} placeholder="https://calendar.google.com/calendar/ical/…/private-…/basic.ics" spellcheck=${false} autocomplete="off"
        onInput=${(e) => { setAddress(e.currentTarget.value); setError(''); }} onKeyDown=${(e) => e.key === 'Enter' && address && connect()} />
      <${Button} variant="primary" icon="link" disabled=${!address.trim() || busy} onClick=${connect}>${busy ? 'Connecting…' : 'Connect'}<//>
    </div>
    ${error && html`<div class="field-error">${error}</div>`}
    <p class="set-hint"><${Icon} name="lock" size=${12} /> The secret address works like a password: anyone with it can see your calendar. FieldLogger stores it encrypted for your Windows account only, and you can reset it in Google Calendar at any time.</p>
  </div>`;
}
