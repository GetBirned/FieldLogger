// Clients & projects: list, detail page, client form and contact form.
import { html, useEffect, useMemo, useRef, useState } from '../lib/h.js';
import {
  useSession, useUi, setUi, addClient, updateClient, deleteClient, saveContact, deleteContact, openLog, openEdit, confirmDialog, toast, copyText,
  addImplementation, removeImplementation, toggleMilestone, setMilestoneDate, setImplementationComplete, newImplementation, setTelematicsStatus, setTransformationScope, addArrCheck, removeArrCheck,
} from '../lib/store.js';
import { ERP_LOGOS, ERP_SYSTEMS, IMPLEMENTATIONS, TRANSFORMATIONS, TRANSFORMATION_SCOPES, TRAINING_TYPES, TELEMATICS_SYSTEMS, TELEMATICS_STATUSES, APPXCHANGE_LOGO, PALETTE, implementationDef, implementationProgress, telematicsName, telematicsStatus, trainingType, workName, uid } from '../lib/defaults.js';
import { dateKey, todayKey, parseKey, addDays, startOfWeek, combine, fmtHours, fmtDateLong, fmtDateShort, fmtTime, relativeTime } from '../lib/time.js';
import { entryImplementation, entryMinutes, entryTimeText, renderLine, totalMinutes } from '../lib/notes.js';
import { processLogo, chooseImage } from '../lib/image.js';
import { buildStatusUpdate } from '../lib/status.js';
import { bridge } from '../lib/bridge.js';
import {
  Avatar, Button, ClientAvatar, ColorPicker, CopyButton, EmptyState, ErpLogo, Field, Icon, IconButton, ImageDrop, Menu, Modal, Segmented, Switch, TypeBadge, cx, usePasteImage,
} from './ui.js';

export function ClientsView() {
  const u = useUi();
  const { data } = useSession();
  const client = u.clientId && data.clients.find((c) => c.id === u.clientId);
  if (client) return html`<${ClientDetail} client=${client} data=${data} />`;
  return html`<${ClientList} data=${data} />`;
}

function useClientStats(data) {
  return useMemo(() => {
    const weekStart = startOfWeek(new Date(), data.settings.weekStart).getTime();
    const spark0 = addDays(parseKey(todayKey()), -13).getTime();
    const stats = {};
    for (const c of data.clients) stats[c.id] = { week: 0, total: 0, last: null, count: 0, spark: new Array(14).fill(0) };
    for (const e of data.entries) {
      const st = stats[e.clientId];
      if (!st) continue;
      const t = new Date(e.start).getTime();
      const m = entryMinutes(e);
      st.total += m;
      st.count += 1;
      if (t >= weekStart) st.week += m;
      if (!st.last || t > st.last) st.last = t;
      const idx = Math.floor((parseKey(dateKey(new Date(t))).getTime() - spark0) / 86400000);
      if (idx >= 0 && idx < 14) st.spark[idx] += m || 10;
    }
    return stats;
  }, [data.entries, data.clients, data.settings.weekStart]);
}

function ClientList({ data }) {
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('active');
  const [sort, setSort] = useState('recent');
  const [editing, setEditing] = useState(null);
  const stats = useClientStats(data);

  const counts = { active: data.clients.filter((c) => c.active).length, inactive: data.clients.filter((c) => !c.active).length };
  const list = data.clients
    .filter((c) => (filter === 'all' ? true : filter === 'active' ? c.active : !c.active))
    .filter((c) => {
      const ql = q.trim().toLowerCase();
      if (!ql) return true;
      return [c.name, c.customerCode, c.kantataProject, c.location, c.erp, ...(c.implementations || []).map((i) => workName(i)), ...(c.training || []).map((t) => trainingType(t.type).name), ...(c.contacts || []).map((k) => `${k.name} ${k.email}`)].join(' ').toLowerCase().includes(ql);
    })
    .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : (stats[b.id]?.last || 0) - (stats[a.id]?.last || 0) || a.name.localeCompare(b.name)));

  return html`<div class="clients">
    <div class="toolbar">
      <div class="search">
        <${Icon} name="search" size=${16} />
        <input value=${q} onInput=${(e) => setQ(e.currentTarget.value)} placeholder="Search clients, projects, contacts…" />
        ${q && html`<button type="button" class="search-x" onClick=${() => setQ('')}><${Icon} name="x" size=${14} /></button>`}
      </div>
      <${Segmented} value=${filter} onChange=${setFilter} options=${[
        { value: 'active', label: `Active ${counts.active}` },
        { value: 'inactive', label: `Inactive ${counts.inactive}` },
        { value: 'all', label: 'All' },
      ]} />
      <${Segmented} value=${sort} onChange=${setSort} options=${[
        { value: 'recent', icon: 'history', tip: 'Sort by recent activity' },
        { value: 'name', icon: 'type', tip: 'Sort by name' },
      ]} />
      <div class="toolbar-spacer"></div>
      <${Button} variant="primary" icon="plus" onClick=${() => setEditing({})}>New client<//>
    </div>

    ${list.length === 0
      ? html`<div class="card"><${EmptyState} icon="building-2" title=${data.clients.length ? 'No clients match' : 'Add your first client'}
          action=${!data.clients.length && html`<${Button} variant="primary" icon="plus" onClick=${() => setEditing({})}>New client<//>`}>
          ${data.clients.length ? 'Try a different search or filter.' : 'Clients hold your projects, contacts, POCs and notes. Every log ties back to one.'}
        <//></div>`
      : html`<div class="client-grid">
          ${list.map((c, i) => html`<${ClientCard} key=${c.id} client=${c} stats=${stats[c.id]} index=${i} />`)}
        </div>`}

    ${editing && html`<${ClientForm} client=${editing.id ? editing : null} onClose=${() => setEditing(null)} count=${data.clients.length} />`}
  </div>`;
}

function Sparkline({ values, color }) {
  const max = Math.max(...values, 1);
  return html`<div class="spark" style=${{ '--sc': color }}>
    ${values.map((v) => html`<span style=${{ height: `${Math.max(v ? 18 : 6, (v / max) * 100)}%`, opacity: v ? 1 : 0.35 }}></span>`)}
  </div>`;
}

function ProgressBar({ done, total }) {
  return html`<span class="mini-bar"><span style=${{ width: `${total ? (done / total) * 100 : 0}%` }}></span></span>`;
}

// One line per implementation or transformation on the client card: name, progress, or a
// Complete tick. Work without milestones (transformations for now) just says "In progress".
function CardImplementations({ list }) {
  if (!list.length) return html`<div class="cc-impls"><span class="cc-impls-empty">No implementations yet</span></div>`;
  return html`<div class="cc-impls">
    ${list.map((i) => {
      const def = implementationDef(i.product);
      const p = implementationProgress(i);
      return html`<div class=${cx('cc-impl', i.complete && 'is-complete')}>
        <span class="cc-impl-name"><${Icon} name=${def.icon} size=${13} />${workName(i, true)}</span>
        ${i.complete
          ? html`<span class="cc-impl-done"><${Icon} name="check" size=${12} stroke=${3} /> Complete</span>`
          : p.total
            ? html`<${ProgressBar} done=${p.done} total=${p.total} /><span class="cc-impl-count">${p.done}/${p.total}</span>`
            : html`<span class="cc-impl-open">In progress</span>`}
      </div>`;
    })}
  </div>`;
}

function ClientCard({ client: c, stats, index }) {
  const poc = (c.contacts || []).find((k) => k.poc) || (c.contacts || [])[0];
  return html`<button type="button" class=${cx('client-card', !c.active && 'is-inactive')} style=${{ '--cc': c.color, animationDelay: `${Math.min(index, 12) * 25}ms` }}
      onClick=${() => setUi({ clientId: c.id })}>
    <div class="cc-top">
      <${ClientAvatar} client=${c} size=${44} />
      <div class="cc-titles">
        <span class="cc-name">${c.name}</span>
        <span class="cc-project">${c.kantataProject || 'No project set'}</span>
      </div>
      ${c.erp && html`<span class="cc-erp" data-tip=${c.erp}><${ErpLogo} erp=${c.erp} logos=${ERP_LOGOS} size=${28} /></span>`}
      ${!c.active && html`<span class="badge badge-muted">Inactive</span>`}
    </div>
    <${CardImplementations} list=${c.implementations || []} />
    <div class="cc-poc">
      ${poc
        ? html`<${Icon} name="user-round" size=${14} /><span class="cc-poc-name">${poc.name}</span>${poc.role && html`<span class="muted">· ${poc.role}</span>`}`
        : html`<${Icon} name="user-plus" size=${14} /><span class="muted">No contacts yet</span>`}
    </div>
    <div class="cc-foot">
      <div class="cc-stats">
        <span><b>${fmtHours((stats?.week || 0) / 60)}h</b> this week</span>
        <span class="muted">${stats?.last ? `Last log ${relativeTime(stats.last)}` : 'No logs yet'}</span>
      </div>
      <${Sparkline} values=${stats?.spark || new Array(14).fill(0)} color=${c.color} />
    </div>
  </button>`;
}

function ClientDetail({ client: c, data }) {
  const [editing, setEditing] = useState(false);
  const [contact, setContact] = useState(null);
  const [statusText, setStatusText] = useState(null);
  const stats = useClientStats(data)[c.id];

  // One click copies the status update; the toast offers a preview to read or tweak it first.
  const copyStatus = async () => {
    const text = buildStatusUpdate(c, data);
    await bridge.clipboard.write(text);
    toast(`Status update for ${c.name} copied`, { icon: 'copy-check', action: { label: 'Preview', run: () => setStatusText(text) } });
  };
  const s = data.settings;
  const typeById = useMemo(() => Object.fromEntries(data.actionTypes.map((t) => [t.id, t])), [data.actionTypes]);

  const entries = useMemo(() => data.entries.filter((e) => e.clientId === c.id).sort((a, b) => new Date(b.start) - new Date(a.start)), [data.entries, c.id]);
  const monthMinutes = useMemo(() => {
    const now = new Date();
    return totalMinutes(entries.filter((e) => { const d = new Date(e.start); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }));
  }, [entries]);
  const groups = useMemo(() => {
    const out = [];
    for (const e of entries.slice(0, 120)) {
      const k = dateKey(new Date(e.start));
      let g = out[out.length - 1];
      if (!g || g.key !== k) out.push((g = { key: k, items: [] }));
      g.items.push(e);
    }
    return out;
  }, [entries]);

  const remove = async () => {
    const ok = await confirmDialog({
      title: `Delete ${c.name}?`,
      message: entries.length
        ? `Its ${entries.length} logged ${entries.length === 1 ? 'entry stays' : 'entries stay'} on your calendar as Internal. If you just want it out of the way, mark it inactive instead.`
        : 'This removes the client and its contacts.',
      confirmLabel: 'Delete client',
      danger: true,
    });
    if (!ok) return;
    deleteClient(c.id);
    setUi({ clientId: null });
    toast(`Deleted ${c.name}`, { tone: 'info', icon: 'trash-2' });
  };

  const changeLogo = async (file) => {
    try {
      updateClient(c.id, await processLogo(file));
      toast(`Logo updated for ${c.name}`, { icon: 'image' });
    } catch (err) {
      toast(err.message || String(err), { tone: 'error' });
    }
  };

  const toggleActive = () => {
    updateClient(c.id, { active: !c.active });
    toast(c.active ? `${c.name} marked inactive` : `${c.name} is active again`, { icon: c.active ? 'archive' : 'archive-restore' });
  };

  return html`<div class="client-detail" style=${{ '--cc': c.color }}>
    <div class="detail-hero card">
      <div class="hero-glow"></div>
      <button type="button" class="back-link" onClick=${() => setUi({ clientId: null })}><${Icon} name="arrow-left" size=${15} /> All clients</button>
      <div class="hero-row">
        <${ImageDrop} onFile=${changeLogo} tip=${c.logo ? 'Change logo (click or drop an image)' : 'Add a logo (click or drop an image)'}>
          <${ClientAvatar} client=${c} size=${72} />
        <//>
        <div class="hero-titles">
          <div class="hero-name-row">
            <h2>${c.name}</h2>
            ${c.customerCode && html`<button type="button" class="code-tag code-tag-lg" data-tip="Customer code · click to copy" onClick=${() => copyText(c.customerCode, 'Customer code copied')}>${c.customerCode}</button>`}
            <span class=${cx('badge', c.active ? 'badge-live' : 'badge-muted')}>${c.active ? 'Active' : 'Inactive'}</span>
          </div>
          <div class="hero-meta">
            ${c.kantataProject && html`<span><${Icon} name="clipboard-list" size=${14} /> ${c.kantataProject}</span>`}
            ${c.location && html`<span><${Icon} name="map-pin" size=${14} /> ${c.location}</span>`}
            ${c.erp && html`<span data-tip="Accounting / ERP"><${ErpLogo} erp=${c.erp} logos=${ERP_LOGOS} size=${18} /> ${c.erp}</span>`}
            ${c.startDate && html`<span><${Icon} name="calendar" size=${14} /> Started ${fmtDateShort(parseKey(c.startDate))}</span>`}
            ${c.goLiveDate && html`<span><${Icon} name="rocket" size=${14} /> Go-live ${fmtDateShort(parseKey(c.goLiveDate))}</span>`}
            ${c.website && html`<a href=${c.website} target="_blank" rel="noreferrer"><${Icon} name="globe" size=${14} /> Website</a>`}
          </div>
        </div>
        <div class="hero-actions">
          ${c.engagementUrl
            ? html`<a class="btn btn-secondary" href=${c.engagementUrl} target="_blank" rel="noreferrer" data-tip=${c.engagementUrl}>
                <${Icon} name="external-link" size=${16} /><span>Open engagement</span></a>`
            : html`<${Button} variant="ghost" icon="link" onClick=${() => setEditing(true)} data-tip="Paste the Salesforce DX engagement page">Add engagement link<//>`}
          <${Button} variant="primary" icon="plus" onClick=${() => openLog({ clientId: c.id })}>Log action<//>
          <${Button} icon="clipboard-list" onClick=${copyStatus} data-tip="Copy a status update for this client">Status update<//>
          <${Button} icon="pencil" onClick=${() => setEditing(true)}>Edit<//>
          <${Menu} trigger=${({ toggle }) => html`<${IconButton} icon="ellipsis" label="More" onClick=${toggle} />`} items=${[
            { label: c.active ? 'Mark inactive' : 'Mark active', icon: c.active ? 'archive' : 'archive-restore', run: toggleActive },
            { label: 'Copy project name', icon: 'copy', run: () => copyText(c.kantataProject || c.name) },
            c.customerCode && { label: 'Copy customer code', icon: 'copy', run: () => copyText(c.customerCode, 'Customer code copied') },
            c.engagementUrl && { label: 'Copy engagement link', icon: 'link', run: () => copyText(c.engagementUrl, 'Engagement link copied') },
            c.logo && { label: 'Remove logo', icon: 'image', run: () => updateClient(c.id, { logo: null }) },
            '-',
            { label: 'Delete client', icon: 'trash-2', danger: true, run: remove },
          ]} />
        </div>
      </div>
    </div>

    <div class="detail-grid">
      <div class="detail-main">
        <${ImplementationsCard} client=${c} entries=${entries} kind="implementation" />
        <${ImplementationsCard} client=${c} entries=${entries} kind="transformation" />
        <div class="stat-tiles">
          <div class="stat-tile"><span class="eyebrow">This week</span><b>${fmtHours((stats?.week || 0) / 60)}<small>h</small></b></div>
          <div class="stat-tile"><span class="eyebrow">This month</span><b>${fmtHours(monthMinutes / 60)}<small>h</small></b></div>
          <div class="stat-tile"><span class="eyebrow">All time</span><b>${fmtHours((stats?.total || 0) / 60)}<small>h</small></b></div>
          <div class="stat-tile"><span class="eyebrow">Entries</span><b>${entries.length}</b></div>
        </div>

        <div class="card">
          <div class="card-head"><h3><${Icon} name="history" size=${17} /> Activity</h3><span class="muted">${entries.length ? `Last ${relativeTime(entries[0].start)}` : ''}</span></div>
          ${groups.length === 0
            ? html`<${EmptyState} icon="calendar-plus" title="No activity yet" action=${html`<${Button} variant="accent-soft" icon="plus" onClick=${() => openLog({ clientId: c.id })}>Log the first action<//>`}>
                Everything you log for ${c.name} shows up here.
              <//>`
            : html`<div class="activity">
              ${groups.map((g) => html`<div class="act-day">
                <div class="act-day-head"><span>${fmtDateLong(parseKey(g.key))}</span><span class="muted">${fmtHours(totalMinutes(g.items) / 60)}h</span></div>
                ${g.items.map((e) => {
                  const t = typeById[e.typeId];
                  const line = renderLine(e, { type: t, client: c, settings: s });
                  const tag = entryImplementation(e, c);
                  return html`<div class="act-row" onClick=${() => openEdit(e.id)}>
                    <${TypeBadge} type=${t} size=${30} />
                    <div class="act-text">
                      <span class="act-title">${t?.name || 'Action'} <span class="muted">· ${entryTimeText(e, s.hour12)}</span>${tag && html` <span class="impl-tag">${tag.def.name}</span>`}</span>
                      ${e.notes && html`<span class="act-notes">${e.notes}</span>`}
                    </div>
                    ${e.entered && html`<span class="badge badge-ok"><${Icon} name="check" size=${11} stroke=${3} /> Entered</span>`}
                    <span class="act-hours">${entryMinutes(e) ? `${fmtHours(entryMinutes(e) / 60)}h` : ''}</span>
                    <${CopyButton} compact text=${line} onCopy=${(x) => copyText(x)} label="Copy note line" />
                  </div>`;
                })}
              </div>`)}
            </div>`}
        </div>
      </div>

      <div class="detail-side">
        <div class="card">
          <div class="card-head"><h3><${Icon} name="users" size=${17} /> Contacts</h3>
            <${Button} size="sm" variant="ghost" icon="plus" onClick=${() => setContact({})}>Add<//>
          </div>
          ${(c.contacts || []).length === 0
            ? html`<p class="card-empty">Add the client's POC and key people so their details are one click away.</p>`
            : html`<div class="contacts">
              ${c.contacts.slice().sort((a, b) => Number(b.poc) - Number(a.poc)).map((k) => html`<div class=${cx('contact', k.poc && 'is-poc')}>
                <${Avatar} name=${k.name} color=${c.color} size=${36} />
                <div class="contact-text">
                  <span class="contact-name">${k.name} ${k.poc && html`<span class="badge badge-accent"><${Icon} name="star" size=${10} /> POC</span>`}</span>
                  ${k.role && html`<span class="contact-role">${k.role}</span>`}
                  <div class="contact-links">
                    ${k.email && html`<a href=${`mailto:${k.email}`}><${Icon} name="mail" size=${13} />${k.email}</a>`}
                    ${k.phone && html`<a href=${`tel:${k.phone.replace(/[^\d+]/g, '')}`}><${Icon} name="phone" size=${13} />${k.phone}</a>`}
                  </div>
                  ${k.notes && html`<span class="contact-notes">${k.notes}</span>`}
                </div>
                <div class="contact-actions">
                  ${k.email && html`<${IconButton} icon="copy" label="Copy email" size=${15} onClick=${() => copyText(k.email, 'Email copied')} />`}
                  <${IconButton} icon="pencil" label="Edit contact" size=${15} onClick=${() => setContact(k)} />
                </div>
              </div>`)}
            </div>`}
        </div>

        <${TrainingCard} client=${c} />
        <${TelematicsCard} client=${c} />
        <${ClientNotes} client=${c} />
      </div>
    </div>

    ${editing && html`<${ClientForm} client=${c} onClose=${() => setEditing(false)} />`}
    ${statusText !== null && html`<${StatusPreview} client=${c} text=${statusText} onClose=${() => setStatusText(null)} />`}
    ${contact && html`<${ContactForm} client=${c} contact=${contact.id ? contact : null} onClose=${() => setContact(null)} />`}
  </div>`;
}

// The two kinds of tracked work on a client page. Both live in client.implementations.
const WORK_KINDS = {
  implementation: {
    title: 'Implementations', icon: 'list-checks', defs: IMPLEMENTATIONS,
    empty: (c) => `Add the products ${c.name} is implementing (Estimate, Track, Schedule, Maintain, Field Employee) to track their milestones.`,
  },
  transformation: {
    title: 'Transformations', icon: 'wand-sparkles', defs: TRANSFORMATIONS,
    empty: (c) => `Add a Tier 1, 2 or 3 transformation for ${c.name} to track it, then mark it complete when it's done.`,
  },
};

// "Estimate implementation" / "Tier 2 Transformation": how a piece of work is named in messages.
const workLabel = (def) => (def.kind === 'transformation' ? def.name : `${def.name} implementation`);

// The client's implementations (Estimate, Track, …) or transformations (Tier 1-3), each with its
// milestone checklist.
function ImplementationsCard({ client: c, entries, kind = 'implementation' }) {
  const cfg = WORK_KINDS[kind];
  const list = (c.implementations || []).filter((i) => implementationDef(i.product).kind === kind);
  // Logged time per implementation.
  const minutesBy = useMemo(() => {
    const m = {};
    for (const e of entries) if (e.implementationId) m[e.implementationId] = (m[e.implementationId] || 0) + entryMinutes(e);
    return m;
  }, [entries]);
  // One in-progress one per product or tier; a finished one can be started again.
  const inProgress = new Set(list.filter((i) => !i.complete).map((i) => i.product));
  const addable = cfg.defs.filter((p) => !inProgress.has(p.id));
  const add = (p) => {
    addImplementation(c.id, p.id);
    toast(`Added ${workLabel(p)}`, { icon: p.icon });
  };
  return html`<div class="card">
    <div class="card-head">
      <h3><${Icon} name=${cfg.icon} size=${17} /> ${cfg.title}</h3>
      ${addable.length > 0 && html`<${Menu} trigger=${({ toggle }) => html`<${Button} size="sm" variant="ghost" icon="plus" onClick=${toggle}>Add<//>`}
        items=${addable.map((p) => ({ label: p.name, icon: p.icon, run: () => add(p) }))} />`}
    </div>
    ${list.length === 0
      ? html`<p class="card-empty">${cfg.empty(c)}</p>`
      : html`<div class="impls">
          ${list.map((i) => html`<${ImplementationPanel} key=${i.id} client=${c} impl=${i} minutes=${minutesBy[i.id] || 0} />`)}
        </div>`}
  </div>`;
}

// Training the client purchased: University courses, and 1-on-1 training with hours bought.
function TrainingCard({ client: c }) {
  const [editing, setEditing] = useState(false);
  const list = c.training || [];
  const oneOnOneHours = list.reduce((n, t) => n + (trainingType(t.type).hours ? Number(t.hours) || 0 : 0), 0);
  return html`<div class="card">
    <div class="card-head"><h3><${Icon} name="graduation-cap" size=${17} /> Training</h3>
      <${Button} size="sm" variant="ghost" icon=${list.length ? 'pencil' : 'plus'} onClick=${() => setEditing(true)}>${list.length ? 'Edit' : 'Add'}<//>
    </div>
    ${list.length === 0
      ? html`<p class="card-empty">Add the training ${c.name} purchased: Estimate or Track University, or 1-on-1 hours.</p>`
      : html`<ul class="training-list">
          ${list.map((t) => {
            const def = trainingType(t.type);
            return html`<li>
              <span class="training-name">${def.name}</span>
              ${def.hours && html`<span class="training-hours">${fmtHours(Number(t.hours) || 0)}h purchased</span>`}
            </li>`;
          })}
          ${oneOnOneHours > 0 && list.filter((t) => trainingType(t.type).hours).length > 1
            && html`<li class="training-total"><span>1-on-1 total</span><span class="training-hours">${fmtHours(oneOnOneHours)}h</span></li>`}
        </ul>`}
    ${editing && html`<${TrainingEditor} client=${c} onClose=${() => setEditing(false)} />`}
  </div>`;
}

function TrainingEditor({ client: c, onClose }) {
  // { [typeId]: hours string } for every selected type ('' when no hours apply or none entered yet).
  const [picked, setPicked] = useState(() => Object.fromEntries((c.training || []).map((t) => [t.type, t.hours == null ? '' : String(t.hours)])));
  const [error, setError] = useState('');
  const toggle = (id) => setPicked((p) => {
    const next = { ...p };
    if (id in next) delete next[id];
    else next[id] = '';
    return next;
  });
  const save = () => {
    const missing = TRAINING_TYPES.filter((t) => t.hours && t.id in picked && !(Number(picked[t.id]) > 0));
    if (missing.length) return setError(`Enter the hours purchased for ${missing.map((t) => t.name).join(', ')}.`);
    const existing = Object.fromEntries((c.training || []).map((t) => [t.type, t]));
    const training = TRAINING_TYPES.filter((t) => t.id in picked).map((t) => ({
      id: existing[t.id]?.id || uid('t'),
      type: t.id,
      hours: t.hours ? Math.round(Number(picked[t.id]) * 4) / 4 : null,
    }));
    updateClient(c.id, { training });
    toast('Training saved', { icon: 'graduation-cap' });
    onClose();
  };
  return html`<${Modal} title="Training" subtitle=${c.name} icon="graduation-cap" onClose=${onClose} width=${520}
    footer=${html`<${Button} variant="ghost" onClick=${onClose}>Cancel<//><${Button} variant="primary" icon="check" onClick=${save}>Save training<//>`}>
    <div class="training-editor" onKeyDown=${(e) => e.key === 'Enter' && e.ctrlKey && save()}>
      ${TRAINING_TYPES.map((t) => {
        const on = t.id in picked;
        return html`<div class=${cx('training-row', on && 'is-on')}>
          <button type="button" class="training-toggle" onClick=${() => { toggle(t.id); setError(''); }} aria-pressed=${on}>
            <span class=${cx('check', on && 'is-on')}><${Icon} name="check" size=${13} stroke=${3} /></span>
            <span>${t.name}</span>
          </button>
          ${t.hours && on && html`<label class="training-hours-input">
            <input class="input" type="number" min="0" step="0.5" value=${picked[t.id]} placeholder="0" autofocus
              onInput=${(e) => { const v = e.currentTarget.value; setPicked((p) => ({ ...p, [t.id]: v })); setError(''); }} />
            <span>hours purchased</span>
          </label>`}
        </div>`;
      })}
      ${error && html`<div class="field-error">${error}</div>`}
    </div>
  <//>`;
}

// Telematics systems the client uses, and whether they're on App Xchange.
function TelematicsCard({ client: c }) {
  const [editing, setEditing] = useState(false);
  const list = c.telematics || [];
  return html`<div class="card">
    <div class="card-head"><h3><${Icon} name="truck" size=${17} /> Telematics</h3>
      <${Button} size="sm" variant="ghost" icon=${list.length ? 'pencil' : 'plus'} onClick=${() => setEditing(true)}>${list.length ? 'Edit' : 'Add'}<//>
    </div>
    ${list.length === 0
      ? html`<p class="card-empty">Add the telematics systems ${c.name} uses, like VisionLink or JDLink.</p>`
      : html`<ul class="training-list telematics-list">${list.map((t) => html`<li key=${t.id}><span class="training-name">${telematicsName(t)}</span><${TelematicsStatus} clientId=${c.id} system=${t} /></li>`)}</ul>`}
    <div class="appx-row">
      <${Switch} checked=${c.appXchange} onChange=${(on) => updateClient(c.id, { appXchange: on })}
        label=${c.appXchange ? html`<span class="appx-badge"><img src=${APPXCHANGE_LOGO} alt="App Xchange" draggable="false" /></span>` : 'App Xchange'}
        hint=${c.appXchange ? null : 'Not enabled'} />
    </div>
    ${editing && html`<${TelematicsEditor} client=${c} onClose=${() => setEditing(false)} />`}
  </div>`;
}

// A system's connection status: a pill that opens the list of statuses.
function TelematicsStatus({ clientId, system: t }) {
  const status = telematicsStatus(t);
  const tip = status && t.statusDate ? `Since ${fmtDateShort(parseKey(t.statusDate))}` : null;
  return html`<${Menu}
    trigger=${({ open, toggle }) => html`<button type="button" class=${cx('tele-status', status && `is-${status.id}`)} onClick=${toggle}
      aria-haspopup="true" aria-expanded=${open} aria-label=${`${telematicsName(t)} status: ${status ? status.name : 'not set'}`} data-tip=${open ? null : tip}>
      <span>${status ? status.name : 'Set status'}</span><${Icon} name="chevron-down" size=${13} />
    </button>`}
    items=${[
      ...TELEMATICS_STATUSES.map((s) => ({ label: s.name, icon: s.id === status?.id ? 'check' : 'circle', run: () => setTelematicsStatus(clientId, t.id, s.id) })),
      status && '-',
      status && { label: 'Clear status', icon: 'x', run: () => setTelematicsStatus(clientId, t.id, null) },
    ]} />`;
}

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

function TelematicsEditor({ client: c, onClose }) {
  const { data } = useSession();
  const keyOf = (t) => (t.type === 'custom' ? `custom:${t.name.toLowerCase()}` : t.type);
  const [picked, setPicked] = useState(() => new Set((c.telematics || []).map(keyOf)));
  // Systems typed in for any client are offered for all of them.
  const [custom, setCustom] = useState(() => {
    const names = [];
    for (const t of [c, ...data.clients].flatMap((x) => x.telematics || [])) {
      if (t.type === 'custom' && !names.some((n) => sameName(n, t.name))) names.push(t.name);
    }
    return names;
  });
  const [draft, setDraft] = useState('');
  const options = (names) => [...TELEMATICS_SYSTEMS.map((t) => ({ type: t.id, name: t.name })), ...names.map((name) => ({ type: 'custom', name }))];
  const toggle = (key) => setPicked((p) => {
    const next = new Set(p);
    if (!next.delete(key)) next.add(key);
    return next;
  });
  // Selects the typed name, adding it to the list unless it's already there.
  const withDraft = () => {
    const name = draft.trim();
    if (!name) return { names: custom, keys: picked };
    const match = options(custom).find((o) => sameName(o.name, name));
    return { names: match ? custom : [...custom, name], keys: new Set([...picked, keyOf(match || { type: 'custom', name })]) };
  };
  const addDraft = () => {
    const next = withDraft();
    setCustom(next.names);
    setPicked(next.keys);
    setDraft('');
  };
  const save = () => {
    const { names, keys } = withDraft(); // include a name typed but not added yet
    const existing = Object.fromEntries((c.telematics || []).map((t) => [keyOf(t), t]));
    const telematics = options(names).filter((o) => keys.has(keyOf(o))).map((o) => existing[keyOf(o)] || { id: uid('s'), ...o });
    updateClient(c.id, { telematics });
    toast('Telematics saved', { icon: 'truck' });
    onClose();
  };
  return html`<${Modal} title="Telematics" subtitle=${c.name} icon="truck" onClose=${onClose} width=${520}
    footer=${html`<${Button} variant="ghost" onClick=${onClose}>Cancel<//><${Button} variant="primary" icon="check" onClick=${save}>Save telematics<//>`}>
    <div class="training-editor" onKeyDown=${(e) => e.key === 'Enter' && e.ctrlKey && save()}>
      ${options(custom).map((o) => {
        const key = keyOf(o);
        const on = picked.has(key);
        return html`<div key=${key} class=${cx('training-row', on && 'is-on')}>
          <button type="button" class="training-toggle" onClick=${() => toggle(key)} aria-pressed=${on}>
            <span class=${cx('check', on && 'is-on')}><${Icon} name="check" size=${13} stroke=${3} /></span>
            <span>${o.name}</span>
          </button>
        </div>`;
      })}
      <div class="telematics-add">
        <input class="input" value=${draft} placeholder="Add another system" aria-label="Add another system" maxlength="60"
          onInput=${(e) => setDraft(e.currentTarget.value)}
          onKeyDown=${(e) => { if (e.key === 'Enter' && !e.ctrlKey) { e.preventDefault(); addDraft(); } }} />
        <${Button} icon="plus" onClick=${addDraft} disabled=${!draft.trim()}>Add<//>
      </div>
    </div>
  <//>`;
}

// The status update as editable text, for reading or tweaking before copying again.
function StatusPreview({ client, text, onClose }) {
  const [value, setValue] = useState(text);
  return html`<${Modal} title="Status update" subtitle=${client.name} icon="clipboard-list" onClose=${onClose} width=${640}
    footer=${html`<${Button} variant="ghost" onClick=${onClose}>Close<//>
      <${Button} variant="primary" icon="copy" onClick=${() => { copyText(value, 'Status update copied'); onClose(); }}>Copy<//>`}>
    <textarea class="input textarea status-text" rows="18" value=${value} onInput=${(e) => setValue(e.currentTarget.value)} spellcheck=${true}></textarea>
    <p class="set-hint">Edits here are just for this copy. The update is rebuilt from the latest data each time.</p>
  <//>`;
}

// A done milestone's date, shown as short text that opens a date picker when clicked.
function MilestoneDate({ value, onChange }) {
  const ref = useRef(null);
  const open = () => { try { ref.current?.showPicker(); } catch { ref.current?.focus(); } };
  return html`<span class="milestone-date" role="button" tabindex="0" data-tip="Change the date" onClick=${open} onKeyDown=${(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } }}>
    <span>${fmtDateShort(new Date(value))}</span>
    <${Icon} name="calendar" size=${12} />
    <input ref=${ref} type="date" class="milestone-date-input" value=${dateKey(new Date(value))} max=${todayKey()}
      onChange=${(e) => { if (e.currentTarget.value) onChange(combine(e.currentTarget.value, '12:00').toISOString()); }} />
  </span>`;
}

// Estimate, OPS or both: what a transformation covers.
function ScopePicker({ value, onChange }) {
  return html`<${Segmented} size="sm" value=${value || null} onChange=${onChange}
    options=${TRANSFORMATION_SCOPES.map((x) => ({ value: x.id, label: x.short || x.name }))} />`;
}

// "Dec 30, 2026 at 2:15 PM"
const fmtStamp = (iso, hour12) => `${new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} at ${fmtTime(iso, hour12)}`;

// "Installed for ARR" checks: one click records the current date and time. Newest first.
function ArrChecks({ clientId, impl }) {
  const { data } = useSession();
  const { hour12 } = data.settings;
  const checks = (impl.arrChecks || []).slice().sort((a, b) => new Date(b.at) - new Date(a.at));
  const add = () => {
    const check = addArrCheck(clientId, impl.id);
    toast(`Installed for ARR · ${fmtStamp(check.at, hour12)}`, { icon: 'circle-check', action: { label: 'Undo', run: () => removeArrCheck(clientId, impl.id, check.id) } });
  };
  const remove = async (check) => {
    const ok = await confirmDialog({ title: 'Remove this check?', message: `Installed for ARR, logged ${fmtStamp(check.at, hour12)}. The date and time can't be brought back.`, confirmLabel: 'Remove', danger: true });
    if (ok) removeArrCheck(clientId, impl.id, check.id);
  };
  return html`<div class="arr">
    <div class="arr-head">
      <span class="arr-title">Installed for ARR</span>
      <${Button} size="sm" icon="check" onClick=${add}>Log check<//>
    </div>
    ${checks.length === 0
      ? html`<p class="arr-empty">No checks yet. Log check records the current date and time.</p>`
      : html`<ul class="arr-list">${checks.map((x) => html`<li key=${x.id}>
          <${Icon} name="circle-check" size=${15} /><span>${fmtStamp(x.at, hour12)}</span>
          <${IconButton} icon="x" label="Remove check" size=${14} onClick=${() => remove(x)} />
        </li>`)}</ul>`}
  </div>`;
}

// What removing a piece of work would lose, e.g. "3 checked milestones and 1 Installed for ARR check".
const lostWork = (impl) => {
  const done = implementationProgress(impl).done;
  const arr = (impl.arrChecks || []).length;
  return [done && `${done} checked ${done === 1 ? 'milestone' : 'milestones'}`, arr && `${arr} Installed for ARR ${arr === 1 ? 'check' : 'checks'}`].filter(Boolean).join(' and ');
};

function ImplementationPanel({ client: c, impl, minutes }) {
  const def = implementationDef(impl.product);
  const p = implementationProgress(impl);
  const [open, setOpen] = useState(!impl.complete);
  useEffect(() => { setOpen(!impl.complete); }, [impl.complete]);
  const allDone = p.done === p.total;
  const label = workLabel(def);

  const complete = () => {
    setImplementationComplete(c.id, impl.id, true);
    toast(`${label} marked complete`, { icon: 'party-popper' });
  };
  const remove = async () => {
    const ok = await confirmDialog({
      title: `Remove the ${label}?`,
      message: lostWork(impl) ? `This also clears ${lostWork(impl)}. Your logged entries are not affected.` : 'Your logged entries are not affected.',
      confirmLabel: 'Remove',
      danger: true,
    });
    if (ok) removeImplementation(c.id, impl.id);
  };

  return html`<section class=${cx('impl', impl.complete && 'is-complete')}>
    <header class="impl-head">
      <button type="button" class="impl-toggle" onClick=${() => setOpen(!open)} aria-expanded=${open}>
        <span class="impl-icon"><${Icon} name=${def.icon} size=${16} /></span>
        <span class="impl-titles">
          <span class="impl-name">${workName(impl)}</span>
          <span class="impl-delivery">${[minutes ? `${fmtHours(minutes / 60)}h logged` : '', def.delivery].filter(Boolean).join(' · ') || 'No time logged yet'}</span>
        </span>
        <${Icon} name=${open ? 'chevron-up' : 'chevron-down'} size=${16} />
      </button>
      ${impl.complete
        ? html`<span class="badge badge-ok"><${Icon} name="check" size=${11} stroke=${3} /> Complete ${impl.completedAt ? fmtDateShort(new Date(impl.completedAt)) : ''}</span>`
        : html`${p.total > 0 && html`<span class="impl-count">${p.done}/${p.total}</span>`}
            <${Button} size="sm" variant=${allDone && p.total ? 'primary' : 'ghost'} icon="circle-check" onClick=${complete}>Mark complete<//>`}
      <${Menu} trigger=${({ toggle }) => html`<${IconButton} icon="ellipsis" label="More" size=${16} onClick=${toggle} />`} items=${[
        impl.complete && { label: 'Reopen', icon: 'rotate-ccw', run: () => setImplementationComplete(c.id, impl.id, false) },
        { label: def.kind === 'transformation' ? 'Remove transformation' : 'Remove implementation', icon: 'trash-2', danger: true, run: remove },
      ]} />
    </header>
    ${!impl.complete && p.total > 0 && html`<${ProgressBar} done=${p.done} total=${p.total} />`}
    ${open && def.kind === 'transformation' && html`<div class="scope-row"><span>For</span><${ScopePicker} value=${impl.scope} onChange=${(v) => setTransformationScope(c.id, impl.id, v)} /></div>`}
    ${open && def.kind === 'transformation' && html`<${ArrChecks} clientId=${c.id} impl=${impl} />`}
    ${open && !impl.complete && p.total === 0 && html`<p class="impl-no-milestones">Milestones for this ${def.kind === 'transformation' ? 'tier' : 'product'} aren't set up yet. Mark it complete when it's done.</p>`}
    ${open && p.total > 0 && html`<div class="milestones" style=${{ '--rows': Math.ceil(def.milestones.length / 2) }}>
      ${def.milestones.map((m) => {
        const at = impl.done?.[m.id];
        return html`<div class=${cx('milestone', at && 'is-done')}>
          <button type="button" class="milestone-toggle" onClick=${() => toggleMilestone(c.id, impl.id, m.id)}
              data-tip=${at ? 'Mark not done' : 'Mark done today (then pick another date if needed)'}>
            <span class=${cx('check', at && 'is-on')}><${Icon} name="check" size=${13} stroke=${3} /></span>
            <span class="milestone-name">${m.name}</span>
          </button>
          ${at && html`<${MilestoneDate} value=${at} onChange=${(iso) => setMilestoneDate(c.id, impl.id, m.id, iso)} />`}
        </div>`;
      })}
    </div>`}
  </section>`;
}

// Free-form notes that save as you type.
function ClientNotes({ client }) {
  const [text, setText] = useState(client.notes || '');
  const [state, setState] = useState('saved');
  const timer = useRef(null);
  useEffect(() => { setText(client.notes || ''); }, [client.id]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onInput = (e) => {
    const v = e.currentTarget.value;
    setText(v);
    setState('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      updateClient(client.id, { notes: v });
      setState('saved');
    }, 500);
  };
  return html`<div class="card notes-card">
    <div class="card-head"><h3><${Icon} name="notebook-pen" size=${17} /> Notes</h3>
      <span class=${cx('save-state', state === 'saving' && 'is-saving')}>${state === 'saving' ? 'Saving…' : html`<${Icon} name="check" size=${13} /> Saved`}</span>
    </div>
    <textarea class="input textarea notes-area" value=${text} onInput=${onInput}
      placeholder="Scope, decisions, quirks, login details to remember (no passwords), next steps…"></textarea>
  </div>`;
}

// '' stays empty, bare domains get https://, anything that isn't a web link is null.
function normalizeUrl(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(withScheme);
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null;
  } catch {
    return null;
  }
}

// The one the client form edits when a tier was done more than once: in progress, else the latest.
const currentWork = (list, product) => list.find((i) => i.product === product && !i.complete) || list.filter((i) => i.product === product).at(-1);

export function ClientForm({ client, onClose, count = 0 }) {
  const [f, setF] = useState(() => ({
    name: client?.name || '',
    kantataProject: client?.kantataProject || '',
    customerCode: client?.customerCode || '',
    color: client?.color || PALETTE[count % PALETTE.length],
    active: client ? client.active : true,
    products: [...new Set((client?.implementations || []).map((i) => i.product))],
    scopes: Object.fromEntries(TRANSFORMATIONS.map((p) => [p.id, currentWork(client?.implementations || [], p.id)?.scope || null])),
    startDate: client?.startDate || '',
    goLiveDate: client?.goLiveDate || '',
    location: client?.location || '',
    erp: client?.erp || '',
    website: client?.website || '',
    engagementUrl: client?.engagementUrl || '',
    logo: client?.logo || null,
    logoBg: client?.logoBg || 'light',
  }));
  const [error, setError] = useState('');
  const [urlError, setUrlError] = useState('');
  const [logoError, setLogoError] = useState('');
  // A saved system that isn't in the list opens with "Other" selected and the name in the text box.
  const [erpOther, setErpOther] = useState(() => Boolean(client?.erp) && !ERP_SYSTEMS.includes(client.erp));
  const erpOtherRef = useRef(null);
  const set =(k) => (e) => setF((prev) => ({ ...prev, [k]: e?.currentTarget ? e.currentTarget.value : e }));

  const pickLogo = async (file) => {
    try {
      const { logo, logoBg } = await processLogo(file);
      setF((prev) => ({ ...prev, logo, logoBg }));
      setLogoError('');
    } catch (err) {
      setLogoError(err.message || String(err));
    }
  };
  usePasteImage(pickLogo);

  const toggleProduct = (id) => setF((prev) => ({
    ...prev,
    products: prev.products.includes(id) ? prev.products.filter((x) => x !== id) : [...prev.products, id],
  }));

  const save = async () => {
    if (!f.name.trim()) return setError('Give the client a name.');
    const engagementUrl = normalizeUrl(f.engagementUrl);
    if (engagementUrl === null) return setUrlError('That doesn’t look like a web link. Paste the full address from your browser.');
    // Keep implementations whose product is still picked, add the newly picked ones.
    const existing = client?.implementations || [];
    const dropped = existing.filter((i) => !f.products.includes(i.product));
    const withProgress = dropped.filter((i) => lostWork(i));
    if (withProgress.length) {
      const names = [...new Set(withProgress.map((i) => implementationDef(i.product).name))].join(' and ');
      const ok = await confirmDialog({
        title: `Remove ${names}?`,
        message: `This also clears ${withProgress.map((i) => `${lostWork(i)} (${implementationDef(i.product).name})`).join(', ')}. Your logged entries are not affected.`,
        confirmLabel: 'Remove',
        danger: true,
      });
      if (!ok) return undefined;
    }
    const kept = existing.filter((i) => f.products.includes(i.product))
      .map((i) => (i === currentWork(existing, i.product) && f.scopes[i.product] ? { ...i, scope: f.scopes[i.product] } : i));
    const added = f.products.filter((p) => !kept.some((i) => i.product === p)).map((p) => newImplementation(p, f.scopes[p] || null));
    const { products, scopes, ...rest } = f;
    const fields = {
      ...rest, implementations: [...kept, ...added],
      name: f.name.trim(), kantataProject: f.kantataProject.trim(), erp: f.erp.trim(), website: normalizeUrl(f.website) || '', engagementUrl,
    };
    if (client) {
      updateClient(client.id, fields);
      toast('Client saved', { icon: 'circle-check' });
    } else {
      const c = addClient(fields);
      toast(`Added ${c.name}`, { icon: 'building-2' });
      setUi({ clientId: c.id });
    }
    onClose();
  };

  return html`<${Modal} title=${client ? 'Edit client' : 'New client'} subtitle="Project details used across FieldLogger and in your notes" icon="building-2" onClose=${onClose} width=${620}
    footer=${html`<${Button} variant="ghost" onClick=${onClose}>Cancel<//><${Button} variant="primary" icon="check" onClick=${save}>${client ? 'Save client' : 'Add client'}<//>`}>
    <div class="form-stack" onKeyDown=${(e) => e.key === 'Enter' && e.ctrlKey && save()}>
      <div class="form-hero">
        <${ImageDrop} onFile=${pickLogo} tip="Upload a logo (click, drop or paste)">
          <${ClientAvatar} client=${{ name: f.name || '?', color: f.color, logo: f.logo, logoBg: f.logoBg }} size=${60} />
        <//>
        <${Field} label="Client name" error=${error} class="grow"><input class="input input-lg" value=${f.name} onInput=${(e) => { set('name')(e); setError(''); }} placeholder="e.g. Granite Ridge Paving" autofocus /><//>
        <${Field} label="Customer code" class="code-field">
          <input class="input input-lg input-code" value=${f.customerCode} maxlength="8" spellcheck=${false} placeholder="WARD"
            onInput=${(e) => setF((prev) => ({ ...prev, customerCode: e.currentTarget.value.toUpperCase().replace(/[^A-Z0-9]/g, '') }))} />
        <//>
      </div>
      <div class="logo-row">
        <div class="logo-row-text">
          <span class="field-label">Logo</span>
          ${logoError
            ? html`<span class="field-error">${logoError}</span>`
            : html`<span class="field-hint">PNG, JPG, SVG or WebP. Click the tile, drop a file on it, or paste one with Ctrl+V.</span>`}
        </div>
        ${f.logo && html`<${Segmented} size="sm" value=${f.logoBg} onChange=${(v) => setF((prev) => ({ ...prev, logoBg: v }))}
          options=${[{ value: 'light', label: 'Light', tip: 'Light plate behind the logo' }, { value: 'dark', label: 'Dark', tip: 'Dark plate, for white logos' }]} />`}
        <${Button} size="sm" icon="image-plus" onClick=${async () => { const file = await chooseImage(); if (file) pickLogo(file); }}>${f.logo ? 'Replace' : 'Upload logo'}<//>
        ${f.logo && html`<${Button} size="sm" variant="ghost" onClick=${() => setF((prev) => ({ ...prev, logo: null }))}>Remove<//>`}
      </div>
      <${Field} label="Project" hint="Shows on Notes so you know exactly where to paste."><input class="input" value=${f.kantataProject} onInput=${set('kantataProject')} placeholder="e.g. GRP - B2W Estimate Implementation" /><//>
      <${Field} label="Engagement page" error=${urlError}
        hint="Paste the client's Salesforce DX engagement URL. You'll get a one-click “Open engagement” button on the client page and Notes.">
        <div class="input-icon">
          <${Icon} name="link" size=${16} />
          <input class="input" value=${f.engagementUrl} onInput=${(e) => { set('engagementUrl')(e); setUrlError(''); }} placeholder="https://yourcompany.lightning.force.com/…" spellcheck=${false} />
        </div>
      <//>
      <${Field} label="Implementations" group hint="Pick every product you're implementing for this client. You can add more later from the client page.">
        <div class="chips">
          ${IMPLEMENTATIONS.map((p) => html`<button type="button" class=${cx('chip', f.products.includes(p.id) && 'is-active')} aria-pressed=${f.products.includes(p.id)} onClick=${() => toggleProduct(p.id)}>
            <${Icon} name=${f.products.includes(p.id) ? 'check' : p.icon} size=${14} />${p.name}
          </button>`)}
        </div>
      <//>
      <${Field} label="Transformations" group hint="Pick the transformation tiers for this client.">
        <div class="chips">
          ${TRANSFORMATIONS.map((p) => html`<button type="button" class=${cx('chip', f.products.includes(p.id) && 'is-active')} aria-pressed=${f.products.includes(p.id)} onClick=${() => toggleProduct(p.id)}>
            <${Icon} name=${f.products.includes(p.id) ? 'check' : p.icon} size=${14} />${p.short}
          </button>`)}
        </div>
        ${TRANSFORMATIONS.filter((p) => f.products.includes(p.id)).map((p) => html`<div key=${p.id} class="scope-row"><span>${p.short} is for</span>
          <${ScopePicker} value=${f.scopes[p.id]} onChange=${(v) => setF((prev) => ({ ...prev, scopes: { ...prev.scopes, [p.id]: v } }))} /></div>`)}
      <//>
      <div class="form-grid">
        <${Field} label="Accounting / ERP">
          <div class="erp-select">
          ${f.erp && html`<${ErpLogo} erp=${f.erp} logos=${ERP_LOGOS} size=${36} />`}
          <select class="input" value=${erpOther ? '__other' : f.erp} onChange=${(e) => {
            const v = e.currentTarget.value;
            setErpOther(v === '__other');
            if (v === '__other') setTimeout(() => erpOtherRef.current?.focus());
            setF((prev) => ({ ...prev, erp: v === '__other' ? (ERP_SYSTEMS.includes(prev.erp) ? '' : prev.erp) : v }));
          }}>
            <option value="">Not set</option>
            ${ERP_SYSTEMS.map((x) => html`<option value=${x}>${x}</option>`)}
            <option value="__other">Other…</option>
          </select>
          </div>
          ${erpOther && html`<input class="input erp-other" value=${f.erp} onInput=${set('erp')} placeholder="System name, e.g. Acumatica" ref=${erpOtherRef} />`}
        <//>
        <${Field} label="Location"><input class="input" value=${f.location} onInput=${set('location')} placeholder="City, State" /><//>
        <${Field} label="Project start"><input class="input" type="date" value=${f.startDate} onInput=${set('startDate')} /><//>
        <${Field} label="Target go-live"><input class="input" type="date" value=${f.goLiveDate} onInput=${set('goLiveDate')} /><//>
      </div>
      <${Field} label="Website"><input class="input" value=${f.website} onInput=${set('website')} placeholder="example.com" /><//>
      <${Field} label="Color" group><${ColorPicker} value=${f.color} onChange=${(v) => setF({ ...f, color: v })} /><//>
      <${Switch} checked=${f.active} onChange=${(v) => setF({ ...f, active: v })} label="Active project" hint="Inactive clients are hidden from the Log Action picker but keep all their history." />
    </div>
  <//>`;
}

function ContactForm({ client, contact, onClose }) {
  const [f, setF] = useState(() => ({
    id: contact?.id, name: contact?.name || '', role: contact?.role || '', email: contact?.email || '', phone: contact?.phone || '',
    poc: contact ? Boolean(contact.poc) : !(client.contacts || []).some((k) => k.poc), notes: contact?.notes || '',
  }));
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.currentTarget.value });

  const save = () => {
    if (!f.name.trim()) return setError('Add a name.');
    saveContact(client.id, { ...f, name: f.name.trim(), email: f.email.trim(), phone: f.phone.trim() });
    toast(contact ? 'Contact saved' : `Added ${f.name.trim()}`, { icon: 'user-round' });
    onClose();
  };
  const remove = async () => {
    const ok = await confirmDialog({ title: `Remove ${contact.name}?`, message: `They'll be removed from ${client.name}'s contacts.`, confirmLabel: 'Remove', danger: true });
    if (!ok) return;
    deleteContact(client.id, contact.id);
    onClose();
  };

  return html`<${Modal} title=${contact ? 'Edit contact' : 'Add contact'} subtitle=${client.name} icon="user-round" onClose=${onClose} width=${540}
    footer=${html`
      ${contact && html`<div class="foot-left"><${Button} variant="ghost-danger" icon="trash-2" onClick=${remove}>Remove<//></div>`}
      <${Button} variant="ghost" onClick=${onClose}>Cancel<//><${Button} variant="primary" icon="check" onClick=${save}>Save contact<//>`}>
    <div class="form-stack">
      <div class="form-grid">
        <${Field} label="Name" error=${error}><input class="input" value=${f.name} onInput=${(e) => { set('name')(e); setError(''); }} placeholder="Full name" autofocus /><//>
        <${Field} label="Role / title"><input class="input" value=${f.role} onInput=${set('role')} placeholder="e.g. Chief Estimator" /><//>
        <${Field} label="Email"><input class="input" type="email" value=${f.email} onInput=${set('email')} placeholder="name@company.com" /><//>
        <${Field} label="Phone"><input class="input" type="tel" value=${f.phone} onInput=${set('phone')} placeholder="(555) 555-0100" /><//>
      </div>
      <${Field} label="Notes"><textarea class="input textarea" rows="2" value=${f.notes} onInput=${set('notes')} placeholder="Best time to reach, preferences…"></textarea><//>
      <${Switch} checked=${f.poc} onChange=${(v) => setF({ ...f, poc: v })} label="Primary point of contact" hint="One POC per client. They're shown first on the client card." />
    </div>
  <//>`;
}
