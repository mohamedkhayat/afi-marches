import './agent-panel.js';

// On pages that do not dock the panel, a launcher opens it as a drawer at the inline end.
if (!document.querySelector('afi-agent-panel')) {
  const css = document.createElement('style');
  css.textContent = `
    .afi-agent-launcher{position:fixed;inset-inline-end:20px;bottom:20px;z-index:60;display:inline-flex;align-items:center;gap:8px;height:40px;padding:0 16px;
      border:1px solid var(--primary,#17598B);border-radius:99px;background:var(--primary,#17598B);color:var(--on-primary,#fff);
      font:600 14px 'IBM Plex Sans','IBM Plex Sans Arabic',Arial,sans-serif;cursor:pointer;box-shadow:var(--sh-2,0 10px 30px -8px rgba(15,42,64,.3))}
    .afi-agent-launcher:hover{background:var(--navy-2,#0F3F66)}
    .afi-agent-launcher svg{width:16px;height:16px}
    .afi-agent-drawer{position:fixed;margin:0;inset-block:0;inset-inline-start:auto;inset-inline-end:0;width:min(520px,100%);height:100%;max-height:none;
      padding:12px;border:0;background:transparent;overflow:visible}
    .afi-agent-drawer::backdrop{background:rgba(9,23,35,.35)}
    .afi-agent-drawer afi-agent-panel{height:100%;box-shadow:var(--sh-2,0 10px 30px -8px rgba(15,42,64,.3));border-radius:10px}
  `;
  document.head.append(css);
  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'afi-agent-launcher';
  launcher.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">'
    + '<path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg>';
  const label = document.createElement('span');
  const name = () => (document.documentElement.lang?.startsWith('ar') ? 'مساعد الصفقات' : 'Assistant marchés');
  label.textContent = name();
  launcher.append(label);
  new MutationObserver(() => { label.textContent = name(); })
    .observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
  const dialog = document.createElement('dialog');
  dialog.className = 'afi-agent-drawer';
  dialog.setAttribute('aria-label', 'Assistant marchés');
  const panel = document.createElement('afi-agent-panel');
  panel.setAttribute('closable', '');
  panel.addEventListener('afi-agent-close', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  launcher.addEventListener('click', () => { dialog.showModal(); panel.shadowRoot?.querySelector('textarea')?.focus(); });
  dialog.append(panel);
  document.body.append(dialog, launcher);
  window.addEventListener('afi-dossier-context', event => panel.setDossier(event.detail.ref));
}
