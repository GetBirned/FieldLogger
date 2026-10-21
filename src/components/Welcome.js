// One-time welcome screen with the highlights, shown after signing in
// until it's dismissed (remembered per profile in settings.seenWelcome).
import { html } from '../lib/h.js';
import { setSettings, nav } from '../lib/store.js';
import { isElectron } from '../lib/bridge.js';
import { LogoMark } from './Logo.js';
import { Button, Icon, Modal } from './ui.js';

export const WELCOME_VERSION = '2.0';

const HIGHLIGHTS = [
  { icon: 'list-checks', title: 'Implementations and milestones', text: 'Track Estimate, Track, Schedule, Maintain and Field Employee for each client. Logging the right action ticks the milestone for you.' },
  { icon: 'calendar-plus', title: 'Your meetings, ready to log', text: 'Connect Google Calendar and your meetings show up as suggestions. One click logs one with the time already filled in.' },
  { icon: 'clipboard-list', title: 'One-click status updates', text: 'Copy a ready-to-send summary of any client: progress, next milestones, hours and recent activity.' },
  { icon: 'shield-check', title: 'Safe by default', text: 'Your data is copied before every update, and any backup is one click from restored. New versions install themselves.' },
];

export function WelcomeDialog() {
  const done = () => setSettings({ seenWelcome: WELCOME_VERSION });
  const connectCalendar = () => {
    done();
    nav('settings', { settingsTab: 'calendar' });
  };
  return html`<${Modal} title="" onClose=${done} width=${720} class="welcome-modal"
    footer=${html`
      ${isElectron && html`<div class="foot-left"><${Button} variant="ghost" icon="calendar-plus" onClick=${connectCalendar}>Connect Google Calendar<//></div>`}
      <${Button} variant="primary" icon="arrow-right" onClick=${done}>Get started<//>`}>
    <div class="welcome">
      <div class="welcome-hero">
        <div class="welcome-logo"><${LogoMark} size=${72} /></div>
        <h2>Welcome to FieldLogger</h2>
        <p>Everything you log, every client's progress and every meeting in one place.</p>
      </div>
      <div class="welcome-grid">
        ${HIGHLIGHTS.map((h, i) => html`<div class="welcome-card" style=${{ animationDelay: `${120 + i * 70}ms` }}>
          <span class="welcome-icon"><${Icon} name=${h.icon} size=${20} /></span>
          <b>${h.title}</b>
          <span>${h.text}</span>
        </div>`)}
      </div>
    </div>
  <//>`;
}
