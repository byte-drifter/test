// Bridge to Free4Talk, following the app-store Integration Guide.
const PARENT_ORIGIN = 'https://www.free4talk.com';
export const embedded = window.parent !== window;

export const f4t = {
  ready: false, me: null, list: [], minimized: false,
  onMessage: () => {}, onChange: () => {},
  send(to, data, protocol = 'TCP') {
    const ids = [].concat(to).filter((id) => id && id !== this.me?.id);
    if (ids.length) window.parent.postMessage({ cmd: 'MESSAGE', protocol, to: ids.join('|'), data }, PARENT_ORIGIN);
  },
  profile(type, id, style = {}) {
    const frame = document.createElement('iframe');
    frame.src = `${PARENT_ORIGIN}/external-app-client.html?${new URLSearchParams({ type, id, ...style })}`;
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    frame.className = 'profile ' + type;
    return frame;
  },
  connect() {
    if (!embedded) return;
    addEventListener('message', (e) => {
      if (e.source !== window.parent || e.origin !== PARENT_ORIGIN) return;
      const m = e.data;
      if (!m || typeof m !== 'object') return;
      if (m.cmd === 'ME') this.me = m.data;
      else if (m.cmd === 'PARTICIPANT_LIST') this.list = Array.isArray(m.data) ? m.data : [];
      else if (m.cmd === 'DISPLAY_MODE') this.minimized = m.data === 'MINIMIZED';
      else if (m.cmd === 'READY') this.ready = true;
      else if (m.cmd === 'MESSAGE') {
        if (this.ready && m.data && typeof m.data === 'object') this.onMessage(m.from, m.data);
        return;
      } else return;
      if (this.ready) this.onChange(m.cmd);
    });
    window.parent.postMessage({ cmd: 'READY' }, PARENT_ORIGIN);
  },
};
