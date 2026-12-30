// App-wide constants and the starting data for a new profile.

export const APP_NAME = 'FieldLogger';
// Bump DATA_VERSION whenever the shape of saved data changes, and add a MIGRATIONS step
// that upgrades data from the version before. Steps run on load, after main.js has
// snapshotted the data folder. Data from a newer FieldLogger opens read-only instead.
export const DATA_VERSION = 13;

const MIGRATIONS = {
  // 1.3.0 added implementations and customer codes to clients.
  2: (d) => ({ ...d, clients: (d.clients || []).map((c) => ({ implementations: [], customerCode: '', ...c })) }),
  // 1.5.0 links the built-in action types to the milestones they count toward.
  3: (d) => ({
    ...d,
    actionTypes: (d.actionTypes || []).map((t) => {
      const def = DEFAULT_ACTION_TYPES.find((x) => x.id === t.id);
      return def?.milestone && !('milestone' in t) ? { ...t, milestone: def.milestone } : t;
    }),
  }),
  // 2.0 adds Google Calendar suggestions: entries can carry the meeting's calendarKey, and
  // meetings you dismiss are remembered by key.
  4: (d) => ({ ...d, calendarDismissed: d.calendarDismissed || {} }),
  // 2.0 adds the built-in Telematics action type (placed after Data Import Review).
  5: (d) => {
    const types = d.actionTypes || [];
    if (!types.length || types.some((t) => t.id === 'telematics')) return d;
    const telematics = { ...DEFAULT_ACTION_TYPES.find((t) => t.id === 'telematics'), archived: false };
    const after = types.findIndex((t) => t.id === 'import-review');
    const at = after >= 0 ? after + 1 : types.length;
    return { ...d, actionTypes: [...types.slice(0, at), telematics, ...types.slice(at)] };
  },
  // 2.0 adds transformation tiers to client.implementations. Nothing to convert, but the new
  // version number makes older FieldLoggers open this data read-only instead of mislabeling it.
  6: (d) => d,
  // 2.0 adds the training each client purchased.
  7: (d) => ({ ...d, clients: (d.clients || []).map((c) => ({ training: [], ...c })) }),
  // 2.1 adds each client's telematics systems and whether they use App Xchange.
  8: (d) => ({ ...d, clients: (d.clients || []).map((c) => ({ telematics: [], appXchange: false, ...c })) }),
  // 2.2 adds an optional status and statusDate to each telematics system. Nothing to convert:
  // systems without one show "Set status" rather than a guess.
  9: (d) => d,
  // 2.3 adds an optional scope (estimate, ops or both) to each transformation. Nothing to convert:
  // ones without a scope just ask for it.
  10: (d) => d,
  // 2.4 adds an optional shortName to action types, used in note lines. Nothing to convert.
  11: (d) => d,
  // 2.4.1 fills in short names for the built-in actions, except ones that were renamed or
  // already have a short name.
  12: (d) => ({
    ...d,
    actionTypes: (d.actionTypes || []).map((t) => {
      const def = DEFAULT_ACTION_TYPES.find((x) => x.id === t.id);
      return def?.shortName && !t.shortName && t.name === def.name ? { ...t, shortName: def.shortName } : t;
    }),
  }),
  // 2.5 adds "Installed for ARR" checks to transformations (arrChecks: [{ id, at }]). Nothing to convert.
  13: (d) => d,
};

export const dataVersionOf = (raw) => Number(raw?.version) || 1;
export const isNewerData = (raw) => dataVersionOf(raw) > DATA_VERSION;

function migrate(raw) {
  let d = raw;
  for (let v = dataVersionOf(raw) + 1; v <= DATA_VERSION; v++) if (MIGRATIONS[v]) d = MIGRATIONS[v](d);
  return d;
}

export const ACCENTS = [
  { id: 'safety', name: 'Safety Orange', value: '#f97316' },
  { id: 'hivis', name: 'Hi-Vis Amber', value: '#f5a524' },
  { id: 'lime', name: 'Survey Lime', value: '#84cc16' },
  { id: 'emerald', name: 'Emerald', value: '#10b981' },
  { id: 'teal', name: 'Teal', value: '#14b8a6' },
  { id: 'glacier', name: 'Glacier', value: '#0ea5e9' },
  { id: 'blueprint', name: 'Blueprint', value: '#3b82f6' },
  { id: 'indigo', name: 'Indigo', value: '#6366f1' },
  { id: 'violet', name: 'Violet', value: '#8b5cf6' },
  { id: 'flagging', name: 'Flagging Pink', value: '#ec4899' },
  { id: 'signal', name: 'Signal Red', value: '#ef4444' },
  { id: 'concrete', name: 'Concrete', value: '#64748b' },
];

// Company palettes. A swatch sets the accent plus its exact gradient partner
// (accent2); "apply" sets the whole look in one click.
export const BRAND_PALETTES = [
  {
    id: 'trimble',
    name: 'Trimble',
    desc: 'Trimble Blue accents with a Trimble Gray dark mode.',
    colors: [
      { name: 'Trimble Blue Dark', value: '#004f83' },
      { name: 'Trimble Blue', value: '#0063a3' },
      { name: 'Trimble Yellow', value: '#fbad26' },
      { name: 'Trimble Gray', value: '#252a2e' },
    ],
    apply: { accent: '#0063a3', accent2: '#004f83', darkStyle: 'trimble' },
    swatches: [
      { name: 'Trimble Blue', accent: '#0063a3', accent2: '#004f83' },
      { name: 'Trimble Blue Dark', accent: '#004f83', accent2: '#003a61' },
      { name: 'Trimble Yellow', accent: '#fbad26', accent2: '#f0920e' },
    ],
  },
  {
    id: 'b2w',
    name: 'B2W',
    desc: 'B2W red accents on clean white.',
    colors: [
      { name: 'B2W Red', value: '#982017' },
      { name: 'White', value: '#ffffff' },
      { name: 'B2W Dark Red', value: '#7a0b0a' },
    ],
    apply: { accent: '#982017', accent2: '#7a0b0a', darkStyle: 'midnight' },
    swatches: [
      { name: 'B2W Red', accent: '#982017', accent2: '#7a0b0a' },
      { name: 'B2W Dark Red', accent: '#7a0b0a', accent2: '#5a0706' },
    ],
  },
];

// Colors used for clients, avatars and action types.
export const PALETTE = [
  '#3b82f6', '#06b6d4', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#f97316', '#ef4444',
  '#eab308', '#6366f1', '#14b8a6', '#84cc16', '#64748b', '#a855f7', '#0ea5e9', '#f43f5e',
];

// `milestone` (optional) is the Kantata milestone an action counts toward: logging it
// against an implementation offers to tick that milestone.
export const DEFAULT_ACTION_TYPES = [
  { id: 'call', name: 'Phone Call', shortName: 'Call', icon: 'phone', color: '#3b82f6', minutes: 30 },
  { id: 'email', name: 'Email', icon: 'mail', color: '#06b6d4', minutes: 15 },
  { id: 'dbpop', name: 'Database Population', shortName: 'DB Pop', icon: 'database', color: '#8b5cf6', minutes: 60, milestone: 'data' },
  { id: 'template', name: 'Template Walkthrough', shortName: 'Templates', icon: 'layout-template', color: '#ec4899', minutes: 60, milestone: 'walkthrough' },
  { id: 'access', name: 'Confirm Client Access', shortName: 'Access Check', icon: 'key-round', color: '#10b981', minutes: 15, milestone: 'access' },
  { id: 'training-handoff', name: 'Training Handoff', icon: 'graduation-cap', color: '#f59e0b', minutes: 30, milestone: 'training-handoff' },
  { id: 'sales-handoff', name: 'Sales Handoff', icon: 'handshake', color: '#f97316', minutes: 30, milestone: 'sales-handoff' },
  { id: 'kickoff', name: 'Kickoff Meeting', shortName: 'Kickoff', icon: 'rocket', color: '#ef4444', minutes: 60 },
  { id: 'training', name: 'Training Session', shortName: 'Training', icon: 'presentation', color: '#eab308', minutes: 90 },
  { id: 'config', name: 'Configuration', shortName: 'Config', icon: 'settings-2', color: '#6366f1', minutes: 60 },
  { id: 'import-review', name: 'Data Import Review', shortName: 'Import Review', icon: 'file-spreadsheet', color: '#14b8a6', minutes: 30 },
  { id: 'telematics', name: 'Telematics', icon: 'truck', color: '#0ea5e9', minutes: 60 },
  { id: 'golive', name: 'Go-Live Support', shortName: 'Go-Live', icon: 'zap', color: '#84cc16', minutes: 60 },
  { id: 'internal', name: 'Internal Meeting', shortName: 'Internal Mtg', icon: 'users', color: '#64748b', minutes: 30 },
  { id: 'docs', name: 'Documentation', shortName: 'Docs', icon: 'file-text', color: '#a855f7', minutes: 30 },
];

// Icons offered in the action-type editor.
export const ACTION_ICONS = [
  'phone', 'phone-call', 'headset', 'mail', 'mail-check', 'send', 'message-square', 'video', 'monitor-play',
  'database', 'server', 'table', 'sheet', 'file-spreadsheet', 'cloud-upload', 'layout-template', 'file-text',
  'clipboard-check', 'clipboard-list', 'list-checks', 'key-round', 'shield-check', 'lock', 'graduation-cap',
  'presentation', 'handshake', 'users', 'rocket', 'zap', 'settings-2', 'wrench', 'hammer', 'hard-hat',
  'construction', 'truck', 'shovel', 'ruler', 'drafting-compass', 'map-pin', 'map', 'flag', 'target',
  'lightbulb', 'sparkles', 'bookmark', 'sticky-note', 'calendar-check', 'briefcase', 'building-2', 'globe',
  'search', 'refresh-cw', 'badge-check', 'party-popper',
];

// Accounting / ERP systems offered on the client form. Anything else is typed in as "Other".
export const ERP_SYSTEMS = ['Vista', 'Spectrum', 'Sage 100', 'Sage 300', 'Sage 50', 'QuickBooks', 'Foundation', 'ComputerEase'];

// Logo for each listed system, in assets/erp (generated from erp_logos/ by `npm run erp-logos`).
// Paths are relative to src/index.html.
export const ERP_LOGOS = {
  Vista: '../assets/erp/vista.png',
  Spectrum: '../assets/erp/spectrum.png',
  'Sage 100': '../assets/erp/sage.png',
  'Sage 300': '../assets/erp/sage.png',
  'Sage 50': '../assets/erp/sage.png',
  QuickBooks: '../assets/erp/quickbooks.png',
  Foundation: '../assets/erp/foundation.png',
  ComputerEase: '../assets/erp/computerease.png',
};

// Kantata plan milestones. Kantata lists the same ten for each delivery element
// in no particular order; here they run in the order the work usually happens.
export const MILESTONES = [
  { id: 'sales-handoff', name: 'Sales to Consulting Handoff' },
  { id: 'discovery', name: 'Discovery Call' },
  { id: 'access', name: 'Confirmed Client Access' },
  { id: 'data', name: 'Data Populated' },
  { id: 'integration-setup', name: 'Integration Set up Completed' },
  { id: 'walkthrough', name: 'System Walkthrough Completed' },
  { id: 'integration-walkthrough', name: 'Integration Walkthrough Completed' },
  { id: 'training-handoff', name: 'Training Handoff' },
  { id: 'implementation-complete', name: 'Implementation Complete' },
  { id: 'project-complete', name: 'Project Complete' },
];

// B2W products a client can be implementing. Each has its own milestone list so they can
// diverge later; Schedule and Maintain use Track's outline for now.
export const IMPLEMENTATIONS = [
  { id: 'estimate', kind: 'implementation', name: 'Estimate', icon: 'calculator', delivery: 'BS-SVC-B2WIMP-ESTPRO', milestones: MILESTONES },
  { id: 'track', kind: 'implementation', name: 'Track', icon: 'clipboard-list', delivery: 'BS-SVC-B2WIMP-TRK', milestones: MILESTONES },
  { id: 'schedule', kind: 'implementation', name: 'Schedule', icon: 'calendar-range', delivery: '', milestones: MILESTONES },
  { id: 'maintain', kind: 'implementation', name: 'Maintain', icon: 'wrench', delivery: '', milestones: MILESTONES },
  { id: 'employee', kind: 'implementation', name: 'Field Employee', icon: 'hard-hat', delivery: 'Professional Implementation and Training Services (B2W Employee App)', milestones: MILESTONES },
];

// Transformation tiers work just like implementations (stored in the same client.implementations
// list, told apart by `kind`). Their milestones aren't defined yet: until they are, a tier is
// simply in progress or marked complete. Add { id, name } items to a tier's list to give it a
// checklist; progress, Log Action milestone ticking and status updates pick them up automatically.
export const TRANSFORMATIONS = [
  { id: 'transformation-1', kind: 'transformation', name: 'Tier 1 Transformation', short: 'Tier 1', icon: 'wand-sparkles', delivery: '', milestones: [] },
  { id: 'transformation-2', kind: 'transformation', name: 'Tier 2 Transformation', short: 'Tier 2', icon: 'wand-sparkles', delivery: '', milestones: [] },
  { id: 'transformation-3', kind: 'transformation', name: 'Tier 3 Transformation', short: 'Tier 3', icon: 'wand-sparkles', delivery: '', milestones: [] },
];

// What a transformation covers, stored as `scope` on it. None until one is picked.
export const TRANSFORMATION_SCOPES = [
  { id: 'estimate', name: 'Estimate' },
  { id: 'ops', name: 'OPS' },
  { id: 'both', name: 'Estimate + OPS', short: 'Both' },
];
export const scopeName = (impl) => TRANSFORMATION_SCOPES.find((x) => x.id === impl?.scope)?.name || '';

const ALL_WORK = [...IMPLEMENTATIONS, ...TRANSFORMATIONS];

// Training a client purchased. 1-on-1 training is bought in hours, so those types carry an
// `hours` amount on the client (client.training: [{ id, type, hours }]).
export const TRAINING_TYPES = [
  { id: 'estimate-university', name: 'Estimate University', hours: false },
  { id: 'track-university', name: 'Track University', hours: false },
  { id: '1on1-track', name: '1-on-1 (Track)', hours: true },
  { id: '1on1-schedule', name: '1-on-1 (Schedule)', hours: true },
  { id: '1on1-maintain', name: '1-on-1 (Maintain)', hours: true },
  { id: '1on1-estimate', name: '1-on-1 (Estimate)', hours: true },
  { id: '1on1-tbc', name: '1-on-1 (TBC)', hours: true },
];
export const trainingType = (id) => TRAINING_TYPES.find((t) => t.id === id) || { id, name: 'Other training', hours: false };

// Telematics systems offered for every client. Clients store client.telematics: [{ id, type, name, status?, statusDate? }],
// where anything typed in by hand has type 'custom' and its own name.
export const TELEMATICS_SYSTEMS = [
  { id: 'visionlink', name: 'VisionLink (CAT)' },
  { id: 'komatsu', name: 'Komatsu' },
  { id: 'jdlink', name: 'JDLink (John Deere)' },
  { id: 'verizon', name: 'Verizon' },
];
export const telematicsName = (t) => TELEMATICS_SYSTEMS.find((x) => x.id === t.type)?.name || t.name || 'Other system';
// Where a telematics connection stands. A system has no status until one is picked.
export const TELEMATICS_STATUSES = [
  { id: 'not-started', name: 'Not started' },
  { id: 'waiting', name: 'Waiting on credentials' },
  { id: 'connected', name: 'Connected' },
  { id: 'verified', name: 'Verified' },
];
export const telematicsStatus = (t) => TELEMATICS_STATUSES.find((x) => x.id === t.status) || null;
// White artwork, so always show it on a dark background (.appx-badge).
export const APPXCHANGE_LOGO = '../assets/appxchange.png';

export const milestoneName = (id) => [MILESTONES, ...TRANSFORMATIONS.map((t) => t.milestones)].flat().find((m) => m.id === id)?.name || '';

// An unknown product (e.g. data from a newer version) shows as such rather than as Estimate.
const UNKNOWN_WORK = { id: 'unknown', kind: 'implementation', name: 'Other', icon: 'circle-dot', delivery: '', milestones: [] };
export const implementationDef = (product) => ALL_WORK.find((p) => p.id === product) || { ...UNKNOWN_WORK, id: product };

// "Tier 2 Transformation · OPS", or just the name when there's no scope. compact: "Tier 2 · OPS".
export function workName(impl, compact = false) {
  const def = implementationDef(impl.product);
  const scope = def.kind === 'transformation' ? scopeName(impl) : '';
  return scope ? `${compact ? def.short : def.name} · ${scope}` : def.name;
}

// How far along an implementation is: { done, total }.
export function implementationProgress(impl) {
  const { milestones } = implementationDef(impl.product);
  return { done: milestones.filter((m) => impl.done?.[m.id]).length, total: milestones.length };
}

export const NOTE_TOKENS = [
  { token: '{time}', label: 'Time', hint: '8am or 2-3:30pm' },
  { token: '{event}', label: 'Event', hint: 'Phone Call, or its short name' },
  { token: '{notes}', label: 'Notes', hint: 'your extra notes' },
  { token: '{client}', label: 'Client', hint: 'Granite Ridge Paving' },
  { token: '{project}', label: 'Project', hint: 'GRP - Implementation' },
  { token: '{code}', label: 'Customer code', hint: 'GRPV' },
  { token: '{implementation}', label: 'Implementation', hint: 'Estimate' },
  { token: '{duration}', label: 'Duration', hint: '1h 15m' },
  { token: '{hours}', label: 'Hours', hint: '1.25' },
  { token: '{date}', label: 'Date', hint: '10/14/2026' },
];

export const DEFAULT_TEMPLATE = '{time}: {event} - {notes}';

export const DEFAULT_SETTINGS = {
  theme: 'system', // 'light' | 'dark' | 'system'
  accent: '#f97316',
  accent2: null, // exact gradient partner for brand colors; null = derived from accent
  darkStyle: 'midnight', // 'midnight' | 'trimble' (Trimble Gray surfaces)
  aurora: true,
  density: 'comfortable', // calendar hour height
  colorBy: 'type', // 'type' | 'client'
  dayStart: 7,
  dayEnd: 19,
  weekStart: 1, // 0 Sunday, 1 Monday
  showWeekends: false,
  hour12: true,
  defaultView: 'day',
  template: DEFAULT_TEMPLATE,
  roundTo: 0.25,
  roundMode: 'nearest', // 'nearest' | 'up'
  dailyTarget: 8,
  zoom: 1,
  sidebarCollapsed: false,
  notesGroup: 'client', // 'client' | 'time'
  autoMarkOnCopy: true,
  seenWelcome: null, // version whose welcome screen was dismissed (see Welcome.js)
};

export function freshData(profile) {
  return {
    version: DATA_VERSION,
    profileId: profile.id,
    settings: { ...DEFAULT_SETTINGS },
    actionTypes: DEFAULT_ACTION_TYPES.map((t) => ({ ...t, archived: false })),
    clients: [],
    entries: [],
    timer: null,
    calendarDismissed: {},
  };
}

// Fills any missing pieces so older or hand-edited files keep working.
export function normalizeData(raw, profile) {
  const base = freshData(profile);
  if (!raw || typeof raw !== 'object') return base;
  const newer = isNewerData(raw);
  if (!newer) raw = migrate(raw);
  return {
    ...base,
    ...raw,
    // Newer data keeps its version, so it is never saved back as an older one.
    version: newer ? dataVersionOf(raw) : DATA_VERSION,
    settings: { ...DEFAULT_SETTINGS, ...(raw.settings || {}) },
    actionTypes: Array.isArray(raw.actionTypes) && raw.actionTypes.length ? raw.actionTypes : base.actionTypes,
    clients: Array.isArray(raw.clients) ? raw.clients.map((c) => ({ contacts: [], notes: '', active: true, implementations: [], training: [], telematics: [], appXchange: false, ...c })) : [],
    entries: Array.isArray(raw.entries) ? raw.entries.filter((e) => e && e.start) : [],
    timer: raw.timer && raw.timer.start ? raw.timer : null,
    calendarDismissed: raw.calendarDismissed && typeof raw.calendarDismissed === 'object' ? raw.calendarDismissed : {},
  };
}

export const uid = (prefix = '') => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
