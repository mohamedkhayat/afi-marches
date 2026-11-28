import './agent-panel.js';

if (!document.querySelector('afi-agent-panel')) {
  const launcher=document.createElement('button');
  launcher.type='button';launcher.textContent='Assistant marchés';
  launcher.style.cssText='position:fixed;inset-inline-end:20px;bottom:20px;z-index:60;padding:10px 16px;border:1px solid #17598b;border-radius:8px;background:#17598b;color:white;font:14px Arial;cursor:pointer';
  const dialog=document.createElement('dialog');
  dialog.style.cssText='position:fixed;margin:12px;inset-inline-start:auto;inset-inline-end:0;top:0;width:min(480px,calc(100% - 24px));height:calc(100% - 24px);padding:0;border:0;border-radius:10px;max-height:none';
  dialog.setAttribute('aria-label','Assistant marchés');
  const close=document.createElement('button');close.textContent='×';close.type='button';close.setAttribute('aria-label','Fermer');
  close.style.cssText='position:absolute;top:4px;inset-inline-end:4px;z-index:1;font-size:22px;background:white;border:1px solid #8a9faf;border-radius:6px;cursor:pointer';
  const panel=document.createElement('afi-agent-panel');
  close.addEventListener('click',()=>dialog.close());
  launcher.addEventListener('click',()=>{dialog.showModal();panel.shadowRoot?.querySelector('textarea')?.focus();});
  dialog.append(panel,close);document.body.append(dialog,launcher);
  window.addEventListener('afi-dossier-context',event=>panel.setDossier(event.detail.ref));
}
