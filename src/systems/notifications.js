/**
 * Park Notifications ("Comunicados do Parque")
 * Non-intrusive, prioritized, queued, deduplicated, clickable notifications driven by real game events.
 */
export function createNotificationCenter(containerEl) {
  const MAX_VISIBLE = 3;
  const queue = [];
  const active = [];
  const cooldowns = new Map(); // dedupeKey -> timestamp

  function iconSvg(type) {
    if (type === 'urgent') return '<svg viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
    if (type === 'warning') return '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';
    if (type === 'positive') return '<svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>';
    return '<svg viewBox="0 0 24 24"><path d="m12 2 2.5 6.3L21 11l-6.5 2.7L12 20l-2.5-6.3L3 11l6.5-2.7z"/></svg>';
  }

  function dismissItem(item) {
    const idx = active.indexOf(item);
    if (idx < 0) return;
    active.splice(idx, 1);
    clearTimeout(item.timer);
    item.el.classList.add('leaving');
    setTimeout(() => {
      item.el.remove();
      flushQueue();
    }, 220);
  }

  function showNow(entry) {
    const el = document.createElement('div');
    el.className = `notice-item notice-${entry.type}${entry.onClick ? ' clickable' : ''}`;
    el.innerHTML = `
      <span class="notice-icon" aria-hidden="true">${iconSvg(entry.type)}</span>
      <div class="notice-copy">
        <b>${entry.title}</b>
        ${entry.subtitle ? `<small>${entry.subtitle}</small>` : ''}
      </div>
      <button type="button" class="notice-close" aria-label="Fechar comunicado">×</button>
    `;

    const item = { el, entry, timer: null };

    el.querySelector('.notice-close').addEventListener('click', (e) => {
      e.stopPropagation();
      dismissItem(item);
    });

    if (entry.onClick) {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        entry.onClick();
        dismissItem(item);
      });
    }

    containerEl.prepend(el);
    requestAnimationFrame(() => el.classList.add('visible'));

    item.timer = setTimeout(() => dismissItem(item), entry.duration || 5200);
    active.push(item);
  }

  function flushQueue() {
    while (active.length < MAX_VISIBLE && queue.length > 0) {
      const next = queue.shift();
      showNow(next);
    }
  }

  /**
   * Push a real-event park notification.
   * @param {object} opts { title, subtitle, type: 'urgent'|'warning'|'info'|'positive', dedupeKey, cooldownMs, duration, onClick }
   */
  function push(opts) {
    const now = Date.now();
    const key = opts.dedupeKey || opts.title;
    const cd = opts.cooldownMs ?? 28000;
    const last = cooldowns.get(key) || 0;
    if (now - last < cd) return false;
    cooldowns.set(key, now);

    const entry = {
      title: opts.title,
      subtitle: opts.subtitle || '',
      type: opts.type || 'info',
      duration: opts.duration || (opts.type === 'urgent' ? 6200 : 4800),
      onClick: opts.onClick || null,
    };

    if (active.length < MAX_VISIBLE) {
      showNow(entry);
    } else if (entry.type === 'urgent') {
      // Prioritize urgent notices ahead of non-urgent queued ones
      queue.unshift(entry);
      if (queue.length > 8) queue.pop();
    } else {
      if (queue.length < 8) queue.push(entry);
    }
    return true;
  }

  return { push };
}
