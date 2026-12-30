// Release notes shown in Settings → Update log, newest first.
// Each release: bump "version" in package.json and add an entry here with the same version.
// Item kinds: 'new' | 'improved' | 'fixed'.

export const CHANGELOG = [
  {
    version: '2.5.1',
    date: '2026-12-30',
    title: 'Lighter on your computer',
    items: [
      { kind: 'improved', text: 'FieldLogger now uses almost no processor time while it sits open. The background glow, the dot on the current-time line and the running timer’s red dot no longer move.' },
      { kind: 'improved', text: 'A smaller install.' },
    ],
  },
  {
    version: '2.5.0',
    date: '2026-12-30',
    title: 'Installed for ARR checks',
    items: [
      { kind: 'new', text: 'Each transformation has an Installed for ARR section: click Log check and it records that date and time. Every check stays in the list.' },
    ],
  },
  {
    version: '2.4.1',
    date: '2026-12-30',
    title: 'Short names filled in',
    items: [
      { kind: 'improved', text: 'Built-in actions now come with short names for your notes, like Call, DB Pop, Kickoff and Config. Ones you renamed or already shortened are left alone. Change or clear any of them in Settings → Action types.' },
    ],
  },
  {
    version: '2.4.0',
    date: '2026-12-30',
    title: 'Short action names',
    items: [
      { kind: 'new', text: 'Give any action a short name for your note lines, like “DB Pop” for Database Population. Set it in Settings → Action types; the full name still shows everywhere else.' },
    ],
  },
  {
    version: '2.3.0',
    date: '2026-12-30',
    title: 'Shorter times, calendar refresh and transformation details',
    items: [
      { kind: 'new', text: 'Refresh button on the Calendar page: pull in a meeting you just made or accepted without reopening FieldLogger.' },
      { kind: 'new', text: 'Add an action right from Log Action: click New action, name it, and it’s picked for you. Change its icon and color in Settings → Action types.' },
      { kind: 'new', text: 'Choose whether each transformation is for Estimate, OPS or both, on the client page or in the client form. It shows on client cards, in Log Action and in status updates.' },
      { kind: 'improved', text: 'Times in your note lines are shorter: 8am instead of 8:00 AM, and 2-3:30pm instead of 2:00-3:30 PM.' },
    ],
  },
  {
    version: '2.2.0',
    date: '2026-12-30',
    title: 'Telematics connection status',
    items: [
      { kind: 'new', text: 'Set where each telematics system stands, right on the client’s Telematics card: Not started, Waiting on credentials, Connected or Verified. Hover over a status to see since when.' },
      { kind: 'improved', text: 'Status updates say where each telematics connection stands.' },
    ],
  },
  {
    version: '2.1.0',
    date: '2026-12-30',
    title: 'Telematics',
    items: [
      { kind: 'new', text: 'Telematics on each client page: pick VisionLink (CAT), Komatsu, JDLink (John Deere) or Verizon, or add any other system. Ones you add are offered for your other clients too.' },
      { kind: 'new', text: 'Switch App Xchange on for clients who use it, and its logo shows on their Telematics card.' },
      { kind: 'improved', text: 'Status updates include the client’s telematics systems and App Xchange.' },
    ],
  },
  {
    version: '2.0.0',
    date: '2026-10-21',
    title: 'FieldLogger 2.0',
    items: [
      { kind: 'new', text: 'Google Calendar: connect it in Settings → Calendar and meetings you haven’t logged show up as dashed suggestions. One click logs a meeting with the time, title and a best guess at the client and action filled in.' },
      { kind: 'new', text: 'Status update on any client page copies a ready-to-send summary: go-live, each implementation’s progress and next milestone, hours and the last week’s activity.' },
      { kind: 'new', text: 'Pick the real date a milestone was done: click its date on the client page.' },
      { kind: 'new', text: 'Transformations: track Tier 1, 2 and 3 transformations per client alongside implementations. Mark each complete when it’s done; milestones for each tier will come in a later update.' },
      { kind: 'new', text: 'Training on each client page: record Estimate or Track University and 1-on-1 training (Track, Schedule, Maintain, Estimate or TBC) with the hours purchased. It’s included in status updates.' },
      { kind: 'new', text: 'Telematics is now a built-in action type.' },
      { kind: 'improved', text: 'A fresh look: client cards in each client’s colors, richer calendar entries, a calmer day view, and a welcome tour of what’s new.' },
      { kind: 'improved', text: 'Installing is one click: the installer runs on its own and opens FieldLogger when it’s done. Updates install the same way.' },
      { kind: 'improved', text: 'Your calendar’s secret address is stored encrypted for your Windows account, and meetings aren’t saved; only what you log is.' },
    ],
  },
  {
    version: '1.6.1',
    date: '2026-10-15',
    title: 'Window always opens where you can see it',
    items: [
      { kind: 'fixed', text: 'If FieldLogger was last used on a monitor that isn’t connected now, its window opened off-screen. It now opens centered on your main screen.' },
      { kind: 'fixed', text: 'Opening FieldLogger while it’s already running brings its window back into view.' },
    ],
  },
  {
    version: '1.6.0',
    date: '2026-10-14',
    title: 'Update in one click',
    items: [
      { kind: 'new', text: 'FieldLogger checks your team’s shared update folder and lets you know when a new version is ready, with what changed.' },
      { kind: 'new', text: 'Update now saves your work, installs the new version and reopens FieldLogger. A full copy of your data is kept first.' },
      { kind: 'new', text: 'Choose the update folder, or check right away, in Settings → Updates.' },
      { kind: 'improved', text: 'Installers are verified before they run, so a damaged or half-copied file is never installed.' },
    ],
  },
  {
    version: '1.5.0',
    date: '2026-10-14',
    title: 'Logged work moves milestones',
    items: [
      { kind: 'new', text: 'Log Action asks which implementation the work is for (Estimate, Track, …). With one implementation in progress it’s picked for you.' },
      { kind: 'new', text: 'Actions that count toward a milestone offer to tick it as you log, dated the day of the work. Sales Handoff, Confirm Client Access, Training Handoff, Database Population and Template Walkthrough are linked already.' },
      { kind: 'new', text: 'Link your own action types to a milestone in Settings → Action types.' },
      { kind: 'improved', text: 'The notes page is now simply called Notes, with simpler wording throughout.' },
      { kind: 'improved', text: 'Simpler PIN screen: just type your PIN. The prompt text and Unlock button are gone.' },
      { kind: 'new', text: 'Each implementation shows the hours logged against it, client activity shows which implementation each entry was for, and notes can include it with {implementation}.' },
    ],
  },
  {
    version: '1.4.0',
    date: '2026-10-14',
    title: 'Safer updates and one-click restore',
    items: [
      { kind: 'new', text: 'Before a new version opens your data for the first time, FieldLogger copies all of it aside, so an update can always be undone.' },
      { kind: 'new', text: 'Restore a backup in Settings → Data & backup: pick a daily copy, the copy from before your last save, or the one from before an update. Your current data is kept as a copy first.' },
      { kind: 'new', text: 'If a profile’s data file ever can’t be read, FieldLogger stops and offers to restore a backup instead of opening an empty profile. The unreadable file is kept aside.' },
      { kind: 'improved', text: 'Every save keeps the version it replaced, and data saved by a newer version opens read-only in an older one so it can’t be overwritten.' },
    ],
  },
  {
    version: '1.3.0',
    date: '2026-10-14',
    title: 'Implementations and milestones',
    items: [
      { kind: 'new', text: 'Mark which products a client is implementing: Estimate, Track, Schedule, Maintain and Field Employee. Pick as many as you need, and add more later from the client page.' },
      { kind: 'new', text: 'Each implementation has its plan milestones as a checklist. Ticking one records the date.' },
      { kind: 'new', text: 'Mark an implementation complete (and reopen it if needed). Client cards show each implementation’s progress.' },
      { kind: 'improved', text: 'Implementations replace the old single phase stepper.' },
      { kind: 'new', text: 'Customer code for each client (like WARD). It shows next to the name on the client page, is searchable, copies in one click, and can go in your notes with {code}.' },
      { kind: 'improved', text: 'Signing in with a PIN unlocks as soon as you type the right PIN. No need to press Unlock.' },
    ],
  },
  {
    version: '1.2.0',
    date: '2026-10-14',
    title: 'ERP logos',
    items: [
      { kind: 'new', text: 'Each client’s ERP system now shows its logo on the client card, the client page and the client form.' },
      { kind: 'new', text: 'ComputerEase added to the ERP list.' },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-10-14',
    title: 'ERP systems and a new look',
    items: [
      { kind: 'new', text: 'Pick each client’s accounting / ERP system: Vista, Spectrum, Sage 100, Sage 300, Sage 50, QuickBooks, Foundation, or type your own.' },
      { kind: 'new', text: 'The ERP system shows on the client page, and client search matches it.' },
      { kind: 'new', text: 'Update log in Settings, so you can see what changed in each version.' },
      { kind: 'improved', text: 'New FieldLogger logo and app icon. In the app it follows your accent color.' },
      { kind: 'improved', text: 'Client form is more compact: location and website sit next to the dates.' },
      { kind: 'improved', text: 'Cleaner sign-in screen without the tagline.' },
    ],
  },
  {
    version: '1.0.0',
    date: '2026-10-14',
    title: 'First release',
    items: [
      { kind: 'new', text: 'Log client actions on a day, week or month calendar, with a running timer and quick-log buttons.' },
      { kind: 'new', text: 'Notes: copy-ready lines for each entry, grouped by client, with check-off as you paste.' },
      { kind: 'new', text: 'Clients with phases, contacts, notes, logos and a one-click engagement link.' },
      { kind: 'new', text: 'Profiles with optional PINs and profile pictures, plus daily backups.' },
      { kind: 'new', text: 'Trimble and B2W brand palettes, accent colors and a Trimble Gray dark mode.' },
      { kind: 'fixed', text: 'Profiles whose data exists but went missing from the profile list are recovered automatically.' },
    ],
  },
];

export const LATEST_VERSION = CHANGELOG[0].version;
