// One-click client status update: a plain-text summary ready to paste into an email or chat.
import { implementationDef, implementationProgress, telematicsName, telematicsStatus, trainingType, workName } from './defaults.js';
import { entryMinutes } from './notes.js';
import { addDays, dateKey, fmtDateLong, fmtDateShort, fmtDuration, fmtHours, parseKey, startOfWeek } from './time.js';

const RECENT_LIMIT = 8;

export function buildStatusUpdate(client, data, now = new Date()) {
  const s = data.settings;
  const weekStart = startOfWeek(now, s.weekStart).getTime();
  const typeById = Object.fromEntries(data.actionTypes.map((t) => [t.id, t]));
  const entries = data.entries.filter((e) => e.clientId === client.id).sort((a, b) => new Date(b.start) - new Date(a.start));
  const lines = [];

  lines.push(`${client.name}${client.customerCode ? ` (${client.customerCode})` : ''}: status as of ${fmtDateLong(now)}`);
  const facts = [];
  if (client.goLiveDate) {
    const days = Math.round((parseKey(client.goLiveDate) - parseKey(dateKey(now))) / 86400000);
    facts.push(`Go-live ${fmtDateShort(parseKey(client.goLiveDate))}${days > 0 ? ` (in ${days} ${days === 1 ? 'day' : 'days'})` : days === 0 ? ' (today)' : ''}`);
  }
  if (client.erp) facts.push(`ERP: ${client.erp}`);
  const poc = (client.contacts || []).find((k) => k.poc);
  if (poc) facts.push(`POC: ${poc.name}${poc.role ? `, ${poc.role}` : ''}`);
  if (facts.length) lines.push(facts.join(' · '));

  const impls = client.implementations || [];
  if (impls.length) {
    lines.push('');
    for (const impl of impls) {
      const def = implementationDef(impl.product);
      const p = implementationProgress(impl);
      if (impl.complete) {
        lines.push(`${workName(impl)}: complete${impl.completedAt ? ` (${fmtDateShort(new Date(impl.completedAt))})` : ''}`);
        continue;
      }
      if (!p.total) {
        lines.push(`${workName(impl)}: in progress`);
        continue;
      }
      lines.push(`${workName(impl)}: ${p.done} of ${p.total} milestones done`);
      const thisWeek = def.milestones.filter((m) => impl.done?.[m.id] && new Date(impl.done[m.id]).getTime() >= weekStart);
      if (thisWeek.length) lines.push(`  - Done this week: ${thisWeek.map((m) => `${m.name} (${fmtDateShort(new Date(impl.done[m.id]))})`).join(', ')}`);
      const next = def.milestones.find((m) => !impl.done?.[m.id]);
      if (next) lines.push(`  - Next: ${next.name}`);
    }
  }

  const training = (client.training || []).map((t) => {
    const def = trainingType(t.type);
    return def.hours ? `${def.name}: ${fmtHours(Number(t.hours) || 0)}h purchased` : def.name;
  });
  if (training.length) {
    lines.push('');
    lines.push(`Training: ${training.join(' · ')}`);
  }

  const telematics = (client.telematics || []).map((t) => {
    const status = telematicsStatus(t);
    return `${telematicsName(t)}${status ? `: ${status.name.toLowerCase()}` : ''}`;
  });
  if (client.appXchange) telematics.push('App Xchange enabled');
  if (telematics.length) {
    if (!training.length) lines.push('');
    lines.push(`Telematics: ${telematics.join(' · ')}`);
  }

  const weekMinutes = entries.filter((e) => new Date(e.start).getTime() >= weekStart).reduce((n, e) => n + entryMinutes(e), 0);
  const totalMinutes = entries.reduce((n, e) => n + entryMinutes(e), 0);
  lines.push('');
  lines.push(`Hours: ${fmtHours(weekMinutes / 60)}h this week · ${fmtHours(totalMinutes / 60)}h total`);

  const recentFrom = addDays(now, -7).getTime();
  const recent = entries.filter((e) => new Date(e.start).getTime() >= recentFrom).slice(0, RECENT_LIMIT);
  if (recent.length) {
    lines.push('');
    lines.push('Recent activity:');
    for (const e of recent) {
      const mins = entryMinutes(e);
      const what = typeById[e.typeId]?.name || 'Action';
      lines.push(`- ${fmtDateShort(new Date(e.start))}: ${what}${e.notes ? ` - ${e.notes.replace(/\s*\n+\s*/g, '; ')}` : ''}${mins ? ` (${fmtDuration(mins)})` : ''}`);
    }
  }
  return lines.join('\n');
}
