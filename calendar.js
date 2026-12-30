// Google Calendar sync for the main process. Reads a calendar's "secret address in iCal
// format" (read-only, no sign-in) and turns it into meeting occurrences for a date window.
// Only titles, times, locations and attendee emails are used; descriptions are ignored.
// Loaded the first time a calendar is read, so launches without one skip it.
let ICAL = null;

// Google's secret addresses look like
// https://calendar.google.com/calendar/ical/<calendar id>/private-<key>/basic.ics
const GOOGLE_SECRET = /^https:\/\/calendar\.google\.com\/calendar\/ical\/([^/]+)\/private-[A-Za-z0-9]+\/basic\.ics$/;

function checkAddress(url) {
  const value = String(url || '').trim();
  const m = GOOGLE_SECRET.exec(value);
  if (!m) {
    if (/\/public\/basic\.ics$/.test(value)) throw new Error('That is the public address. Copy the "Secret address in iCal format" instead.');
    throw new Error('That doesn\'t look like a Google Calendar secret address. In Google Calendar, open Settings → your calendar → Integrate calendar and copy "Secret address in iCal format".');
  }
  return { url: value, owner: decodeURIComponent(m[1]).toLowerCase() };
}

async function fetchCalendar(url) {
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'follow' });
  } catch (err) {
    throw new Error(err.name === 'TimeoutError' ? 'Google Calendar took too long to answer.' : "Couldn't reach Google Calendar. Check your internet connection.");
  }
  if (res.status === 404 || res.status === 403) throw new Error('Google Calendar didn\'t accept that address. It may have been reset; copy the current secret address again.');
  if (!res.ok) throw new Error(`Google Calendar answered with an error (${res.status}).`);
  const text = await res.text();
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error('Google Calendar sent back something that isn\'t a calendar.');
  return text;
}

const emailOf = (value) => String(value || '').replace(/^mailto:/i, '').trim().toLowerCase();

// Meetings between `from` and `to` (Dates). Recurring meetings are expanded, moved or edited
// occurrences use their own details, and cancelled, declined and all-day items are skipped.
function occurrences(icsText, from, to, owner = '') {
  ICAL ||= require('ical.js');
  const root = new ICAL.Component(ICAL.parse(icsText));
  for (const tz of root.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(tz);
  const vevents = root.getAllSubcomponents('vevent');
  const overrides = vevents.filter((v) => v.hasProperty('recurrence-id'));
  const out = [];

  const add = (item, start, end, occurrenceId) => {
    if (start.isDate) return; // all-day: holidays, OOO, reminders
    const s = start.toJSDate();
    const e = end ? end.toJSDate() : new Date(s.getTime() + 30 * 60000);
    if (e < from || s > to) return;
    const comp = item.component;
    if (String(comp.getFirstPropertyValue('status') || '').toUpperCase() === 'CANCELLED') return;
    const attendees = comp.getAllProperties('attendee');
    const me = owner && attendees.find((a) => emailOf(a.getFirstValue()) === owner);
    if (me && String(me.getParameter('partstat') || '').toUpperCase() === 'DECLINED') return;
    out.push({
      key: `${item.uid}|${occurrenceId || s.toISOString()}`,
      uid: item.uid,
      title: String(item.summary || '').trim() || '(No title)',
      start: s.toISOString(),
      end: e.toISOString(),
      location: String(item.location || '').trim(),
      attendees: attendees.map((a) => emailOf(a.getFirstValue())).filter((x) => x && x !== owner),
      organizer: emailOf(comp.getFirstPropertyValue('organizer')),
    });
  };

  for (const v of vevents) {
    if (v.hasProperty('recurrence-id')) continue;
    const ev = new ICAL.Event(v, { strictExceptions: false });
    for (const o of overrides) if (o.getFirstPropertyValue('uid') === ev.uid) ev.relateException(o);
    if (!ev.isRecurring()) {
      add(ev, ev.startDate, ev.endDate);
      continue;
    }
    const it = ev.iterator();
    for (let next = it.next(), guard = 0; next && guard < 5000; next = it.next(), guard++) {
      if (next.toJSDate() > to) break;
      const d = ev.getOccurrenceDetails(next);
      add(d.item, d.startDate, d.endDate, next.toString());
    }
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

module.exports = { checkAddress, fetchCalendar, occurrences };
