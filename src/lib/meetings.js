// Google Calendar meetings as suggested entries: which ones still need logging, and a best
// guess at the client and action type for each (always confirmed in Log Action).
import { dateKey, minutesOfDay } from './time.js';

const domainOf = (email) => String(email || '').split('@')[1]?.toLowerCase() || '';
const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
const words = (text) => String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
// Shared email providers and our own company never identify a client.
const IGNORED_DOMAINS = new Set(['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'icloud.com', 'trimble.com', 'b2wsoftware.com', 'google.com']);

// Meetings not yet logged or dismissed.
export function pendingMeetings(events, data) {
  if (!events?.length) return [];
  const logged = new Set(data.entries.map((e) => e.calendarKey).filter(Boolean));
  const dismissed = data.calendarDismissed || {};
  return events.filter((m) => !logged.has(m.key) && !dismissed[m.key]);
}

// The client a meeting is most likely for: attendee email domains matching a contact's or the
// client's website, the customer code as a word in the title, or the client's name in the title.
export function guessClient(meeting, clients) {
  const title = ` ${words(`${meeting.title} ${meeting.location}`).join(' ')} `;
  const domains = new Set([...meeting.attendees, meeting.organizer].map(domainOf).filter((d) => d && !IGNORED_DOMAINS.has(d)));
  let best = null;
  let bestScore = 0;
  for (const c of clients) {
    if (!c.active) continue;
    let score = 0;
    const clientDomains = new Set([hostOf(c.website), ...(c.contacts || []).map((k) => domainOf(k.email))].filter((d) => d && !IGNORED_DOMAINS.has(d)));
    if ([...domains].some((d) => clientDomains.has(d))) score += 5;
    if (c.customerCode && title.includes(` ${c.customerCode.toLowerCase()} `)) score += 4;
    // "Blue Mesa" in a title counts for "Blue Mesa Excavation": all name words, or at least two.
    const nameWords = words(c.name).filter((w) => w.length > 2);
    const hits = nameWords.filter((w) => title.includes(` ${w} `)).length;
    if (nameWords.length && hits === nameWords.length) score += 3;
    else if (hits >= 2) score += 2;
    else if (hits === 1 && title.includes(` ${nameWords[0]} `)) score += 1;
    if (score > bestScore) { best = c; bestScore = score; }
  }
  return bestScore >= 2 ? best : null;
}

// Keyword hints from the meeting title to built-in action types (only offered if the type exists).
const TYPE_HINTS = [
  [/kick-?off/, 'kickoff'],
  [/train(ing)? hand-?off/, 'training-handoff'],
  [/sales hand-?off|hand-?off from sales/, 'sales-handoff'],
  [/train(ing)?/, 'training'],
  [/walk-?through|template/, 'template'],
  [/database|data load|populat/, 'dbpop'],
  [/go-?live|hypercare/, 'golive'],
  [/import/, 'import-review'],
  [/access|credentials|login/, 'access'],
  [/config/, 'config'],
  [/stand-?up|team sync|internal|1:1|one on one/, 'internal'],
];

export function guessType(meeting, actionTypes) {
  const title = String(meeting.title || '').toLowerCase();
  const available = new Set(actionTypes.filter((t) => !t.archived).map((t) => t.id));
  for (const [re, id] of TYPE_HINTS) if (re.test(title) && available.has(id)) return id;
  return available.has('call') ? 'call' : null;
}

// What Log Action needs to open pre-filled for a meeting.
export function meetingPrefill(meeting, data) {
  const start = new Date(meeting.start);
  const end = new Date(meeting.end);
  const day = dateKey(start);
  const endMin = dateKey(end) === day ? minutesOfDay(end) : 24 * 60 - 1;
  return {
    mode: 'range',
    dateKey: day,
    startMin: minutesOfDay(start),
    endMin: Math.max(minutesOfDay(start) + 15, endMin),
    clientId: guessClient(meeting, data.clients)?.id,
    typeId: guessType(meeting, data.actionTypes),
    notes: meeting.title,
    calendarKey: meeting.key,
  };
}
