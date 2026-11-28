const labels = {
  fr: {title:'Assistant marchés', dossier:'Dossier', global:'Conversation générale', send:'Envoyer',
    prompt:'Votre question', upload:'Ajouter un document', documents:'Documents à utiliser', extract:'Extraire les dates',
    proposals:'Valeurs à vérifier', accept:'Confirmer', correct:'Corriger', refuse:'Refuser', regenerate:'Régénérer',
    drafts:'Brouillons', resources:'Documents et brouillons', toReview:'à vérifier', create:'Préparer', validate:'Valider', edit:'Modifier', source:'Source', close:'Fermer',
    record:'Dicter', stop:'Arrêter', new:'Nouvelle conversation', busy:'Traitement en cours…', error:'Opération impossible',
    reason:'Motif facultatif', date:'Date corrigée au format AAAA-MM-JJ', unresolved:'À compléter', docx:'Word', pdf:'PDF',
    transcript:'Transcription à vérifier', synthetic:'Les propositions attendent votre validation.', rewrite:'Reformuler', instruction:'Quelle modification souhaitez-vous ?', value:'Valeur corrigée'},
  ar: {title:'مساعد الصفقات العمومية', dossier:'الملف', global:'محادثة عامة', send:'إرسال', prompt:'سؤالك',
    upload:'إضافة وثيقة', documents:'الوثائق المستعملة', extract:'استخراج التواريخ', proposals:'قيم للتحقق',
    accept:'تأكيد', correct:'تصحيح', refuse:'رفض', regenerate:'إعادة الاستخراج', drafts:'مسودات', resources:'الوثائق والمسودات', toReview:'للتحقق', create:'إعداد',
    validate:'مصادقة', edit:'تعديل', source:'المصدر', close:'إغلاق', record:'إملاء', stop:'إيقاف', new:'محادثة جديدة',
    busy:'جار المعالجة…', error:'تعذرت العملية', reason:'سبب اختياري', date:'التاريخ بصيغة سنة-شهر-يوم',
    unresolved:'يجب إكماله', docx:'Word', pdf:'PDF', transcript:'تحقق من النص قبل إرساله', synthetic:'المقترحات في انتظار المصادقة.', rewrite:'إعادة الصياغة', instruction:'ما التعديل المطلوب؟', value:'القيمة المصححة'}
};

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

const fieldNames = {
  fr:{opening:'Ouverture des offres',eval_sent:'Envoi pour évaluation',eval_received:"Réception du rapport d'évaluation"},
  ar:{opening:'فتح العروض',eval_sent:'الإحالة على التقييم',eval_received:'استلام تقرير التقييم'}
};
const states = {
  fr:{pending:'À confirmer',accepted:'Confirmée',corrected:'Corrigée',refused:'Refusée',regenerated:'Remplacée'},
  ar:{pending:'في انتظار التأكيد',accepted:'مؤكدة',corrected:'مصححة',refused:'مرفوضة',regenerated:'مستبدلة'}
};

export class AgentPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({mode:'open'});
    this.conversationId = null;
    this.context = null;
    this.selectedDocuments = new Set();
    this.busy = false;
    this.resourcesOpen = false;
  }

  get language() { return document.documentElement.lang?.startsWith('ar') ? 'ar' : 'fr'; }
  get t() { return labels[this.language]; }

  connectedCallback() {
    this.build();
    this.loadPortfolio();
    this.observer = new MutationObserver(() => this.build());
    this.observer.observe(document.documentElement, {attributes:true, attributeFilter:['lang','dir','data-theme']});
  }

  disconnectedCallback() { this.observer?.disconnect(); }

  async api(path, options = {}) {
    const response = await fetch(path, options);
    const body = await response.json();
    if (!response.ok) throw new Error(body.detail || this.t.error);
    return body;
  }

  post(path, body) {
    return this.api(path, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
  }

  async action(callback) {
    if (this.busy) return;
    this.busy = true;
    this.status.textContent = this.t.busy;
    this.setDisabled(true);
    try { await callback(); if (this.status.textContent === this.t.busy) this.status.textContent = ''; }
    catch (error) { this.status.textContent = String(error.message); }
    finally { this.busy = false; this.setDisabled(false); }
  }

  setDisabled(disabled) {
    this.shadowRoot.querySelectorAll('button,select,input').forEach(element => { element.disabled = disabled; });
  }

  button(text, handler) {
    const button = node('button', text);
    button.type = 'button';
    button.addEventListener('click', () => this.action(handler));
    return button;
  }

  build() {
    const oldMessages = this.messages;
    const oldQuestion = this.question?.value || '';
    this.resourcesOpen = this.resourcesPanel?.open || false;
    const dark = document.documentElement.dataset.theme === 'dark';
    this.shadowRoot.replaceChildren();
    const style = node('style');
    style.textContent = `
      :host{display:block;font:14px/1.5 'IBM Plex Sans','IBM Plex Sans Arabic',Arial,sans-serif;color:${dark?'#e0eaf1':'#0f2a40'};height:100%;min-height:0;font-variant-numeric:tabular-nums}
      *{box-sizing:border-box} .panel{height:100%;display:flex;flex-direction:column;border:1px solid #8a9faf;border-radius:10px;background:${dark?'#142e42':'#fff'};overflow:hidden}
      header,.context,.composer,.resources{padding:12px 14px;border-bottom:1px solid #8a9faf55}
      header,.context,.composer,.resource-panel{flex-shrink:0}
      header{display:flex;align-items:center;justify-content:space-between;gap:8px} h2{font-size:17px;margin:0} h3{font-size:14px;margin:12px 0 6px}
      .toolbar{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}.messages{padding:14px;flex:1;overflow:auto;min-height:0;overscroll-behavior:contain}
      .messages:empty{flex:0;min-height:0;padding:0}.resources:empty{display:none}.composer{margin-top:auto}
      .message{white-space:pre-wrap;overflow-wrap:anywhere;margin:0 0 14px}.user{background:${dark?'#24445c':'#e7f0f7'};border-radius:8px;padding:10px}
      button,select,input,textarea{font:inherit;color:inherit;background:${dark?'#142e42':'#fff'};border:1px solid #8a9faf;border-radius:7px;padding:6px 10px;max-width:100%}
      button{cursor:pointer;min-height:34px}button:hover{background:${dark?'#24445c':'#eff3f6'}}button:disabled{opacity:.5;cursor:wait}
      :focus-visible{outline:2px solid #0a6fa9;outline-offset:2px} select,textarea{width:100%} textarea{display:block;min-height:56px;max-height:160px;resize:vertical}
      .resource-panel{border-top:1px solid #8a9faf55}.resource-panel>summary{padding:10px 14px;font-weight:600}
      .resources{max-height:min(320px,35vh);overflow:auto}.resource{padding:8px 0;border-bottom:1px solid #8a9faf55;overflow-wrap:anywhere}
      .pending{border-inline-start:3px dashed #e94e1b;padding-inline-start:10px} .quote{white-space:pre-wrap;font-size:13px;margin:6px 0}
      .status{margin:0;padding:6px 14px;color:${dark?'#ffb69b':'#ae370e'};white-space:pre-wrap}.status:empty{display:none}.composer{padding:8px 14px;border-bottom:0;border-top:1px solid #8a9faf55}
      summary{cursor:pointer}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:12px/1.5 Arial,sans-serif}a{color:${dark?'#9dcee8':'#17598b'}}
      .result-table{overflow:auto;margin:12px 0}table{width:100%;border-collapse:collapse;font-size:13px}th,td{border:1px solid #8a9faf77;padding:6px 8px;text-align:start;vertical-align:top}th{font-weight:600;background:${dark?'#24445c':'#eff3f6'}}
      .hint{font-size:12px;color:${dark?'#b8cbda':'#586e7f'}} label{display:block} input[type=checkbox]{margin-inline-end:6px}
    `;
    this.shadowRoot.append(style);
    const panel = node('section', undefined, 'panel');
    panel.dir = this.language === 'ar' ? 'rtl' : 'ltr';
    panel.addEventListener('dragover',event=>event.preventDefault());
    panel.addEventListener('drop',event=>{
      event.preventDefault(); const file=event.dataTransfer.files[0];
      if(file)this.action(()=>this.upload(file));
    });
    const header = node('header');
    header.append(node('h2', this.t.title), this.button(this.t.new, async () => {
      this.conversationId = null; this.messages.replaceChildren();
    }));
    const context = node('div', undefined, 'context');
    const label = node('label', this.t.dossier);
    this.dossierSelect = node('select');
    this.dossierSelect.setAttribute('aria-label', this.t.dossier);
    this.fillOptions();
    this.dossierSelect.addEventListener('change', () => this.action(async () => {
      this.context = this.dossierSelect.value || null;
      this.conversationId = null;
      this.messages.replaceChildren();
      this.selectedDocuments.clear();
      await this.loadResources();
    }));
    label.append(this.dossierSelect); context.append(label);
    this.messages = oldMessages || node('div', undefined, 'messages');
    this.messages.setAttribute('role','log'); this.messages.setAttribute('aria-live','polite');
    this.resourcesPanel = node('details', undefined, 'resource-panel');
    this.resourcesPanel.open = this.resourcesOpen;
    this.resourcesPanel.hidden = !this.context;
    this.resourcesPanel.addEventListener('toggle', () => { this.resourcesOpen = this.resourcesPanel.open; });
    this.resourcesSummary = node('summary', this.t.resources);
    this.resources = node('div', undefined, 'resources');
    this.resourcesPanel.append(this.resourcesSummary, this.resources);
    this.status = node('p', '', 'status'); this.status.setAttribute('role','status');
    const composer = node('form', undefined, 'composer');
    const questionLabel = node('label', this.t.prompt);
    this.question = node('textarea'); this.question.value = oldQuestion;
    this.question.required = true; this.question.maxLength = 20000;
    questionLabel.append(this.question);
    composer.addEventListener('submit', event => {event.preventDefault(); this.action(() => this.send());});
    const controls = node('div', undefined, 'toolbar');
    const submit = node('button', this.t.send); submit.type='submit';
    this.micButton = this.button(this.t.record, () => this.dictate());
    controls.append(submit,this.micButton);
    this.uploadInput = node('input'); this.uploadInput.type='file';
    this.uploadInput.accept='.pdf,.docx,.png,.jpg,.jpeg'; this.uploadInput.hidden=true;
    this.uploadInput.addEventListener('change', () => this.action(() => this.upload()));
    controls.append(this.button(this.t.upload, async () => this.uploadInput.click()),this.uploadInput);
    composer.append(questionLabel,controls,node('div',this.t.synthetic,'hint'));
    panel.append(header,context,this.messages,this.resourcesPanel,this.status,composer);
    this.shadowRoot.append(panel);
    if (this.context) this.loadResources().catch(error => {this.status.textContent=error.message;});
  }

  fillOptions() {
    if (!this.dossierSelect) return;
    this.dossierSelect.replaceChildren(new Option(this.t.global,''));
    for (const dossier of this.portfolio || []) this.dossierSelect.add(new Option(dossier.ref,dossier.ref));
    this.dossierSelect.value = this.context || '';
  }

  async loadPortfolio() {
    try { const data = await this.api('/api/portfolio'); this.portfolio=data.items; this.fillOptions(); }
    catch(error) {this.status.textContent=error.message;}
  }

  async setDossier(ref) {
    this.context=ref; this.conversationId=null; this.selectedDocuments.clear();
    this.fillOptions(); await this.loadResources();
  }

  message(text, user=false) {
    this.messages.append(node('div',text,user?'message user':'message'));
    this.messages.scrollTop=this.messages.scrollHeight;
  }

  renderBlocks(blocks) {
    for(const block of blocks) {
      if(block.type==='table' && typeof block.content==='string') {
        const lines=block.content.split('\n').map(line=>line.trim()).filter(line=>line.startsWith('|')&&!/^[\s|:\-]+$/.test(line));
        const rows=lines.map(line=>line.replace(/^\||\|$/g,'').split('|').map(cell=>cell.trim()));
        if(!rows.length)continue;
        const wrapper=node('div',undefined,'result-table');
        const table=node('table');
        const header=node('thead');const heading=node('tr');
        rows[0].forEach(cell=>{const th=node('th',cell);th.scope='col';heading.append(th);});
        header.append(heading);table.append(header);
        const body=node('tbody');
        for(const values of rows.slice(1)){const row=node('tr');values.forEach(value=>row.append(node('td',value)));body.append(row);}
        table.append(body);wrapper.append(table);this.messages.append(wrapper);
      } else if(block.type==='steps'||block.type==='actions') {
        if(Array.isArray(block.content)) {
          const list=node(block.type==='steps'?'ol':'ul');
          for(const item of block.content)list.append(node('li',typeof item==='string'?item:JSON.stringify(item)));
          this.messages.append(list);
        } else if(typeof block.content==='string') {
          this.messages.append(node('div',block.content,'message'));
        }
      }
    }
  }

  async send() {
    const message=this.question.value.trim(); if (!message) return;
    this.resourcesPanel.open=false;
    this.message(message,true); this.question.value='';
    const turn=await this.post('/api/chat',{message,conversation_id:this.conversationId,dossier:this.context,
      document_ids:Array.from(this.selectedDocuments)});
    this.conversationId=turn.conversation_id; this.message(turn.text);
    this.renderBlocks(turn.blocks || []);
    if (turn.tool_calls.length) {
      const details=node('details'); details.append(node('summary',this.t.source));
      details.append(node('pre',JSON.stringify(turn.tool_calls,null,2))); this.messages.append(details);
    }
    await this.loadResources();
  }

  async upload(droppedFile) {
    if (!this.context) throw new Error(this.t.dossier);
    const file=droppedFile || this.uploadInput.files[0]; if (!file) return;
    const body=new FormData(); body.append('file',file);
    await this.api('/api/dossiers/'+encodeURIComponent(this.context)+'/documents',{method:'POST',body});
    this.resourcesPanel.open=true;
    await this.loadResources();
  }

  async loadResources() {
    this.resources.replaceChildren();
    this.resourcesPanel.hidden=!this.context;
    if (!this.context) return;
    const base='/api/dossiers/'+encodeURIComponent(this.context);
    const [documents,proposals,drafts]=await Promise.all([
      this.api(base+'/documents'),this.api(base+'/proposals'),this.api(base+'/drafts')]);
    const pending=proposals.filter(proposal=>proposal.status==='pending').length;
    this.resourcesSummary.textContent=this.t.resources+(pending?' · '+pending+' '+this.t.toReview:'');
    this.resources.append(node('h3',this.t.documents));
    for(const document of documents) {
      const row=node('div',undefined,'resource'); const label=node('label');
      const check=node('input'); check.type='checkbox'; check.checked=this.selectedDocuments.has(document.id);
      check.addEventListener('change',()=>{if(check.checked)this.selectedDocuments.add(document.id);else this.selectedDocuments.delete(document.id);});
      label.append(check,document.filename); row.append(label);
      for(const page of document.pages) if(page.status!=='ok') row.append(node('div',page.status,'hint'));
      row.append(this.button(this.t.extract,async()=>{await this.post('/api/documents/'+document.id+'/extract',{});await this.loadResources();}));
      this.resources.append(row);
    }
    this.resources.append(node('h3',this.t.proposals));
    for(const proposal of proposals) {
      const row=node('div',undefined,proposal.status==='pending'?'resource pending':'resource');
      const title=fieldNames[this.language][proposal.target]||proposal.target;
      row.append(node('strong',title+' · '+proposal.proposed.value),node('p',proposal.source.quote,'quote'));
      const anchor=proposal.source.anchor==='document'?(this.language==='ar'?'الوثيقة':'document'):'p. '+proposal.source.page;
      row.append(node('span',anchor+' · '+(states[this.language][proposal.status]||proposal.status),'hint'));
      if(proposal.status==='pending') {
        const controls=node('div',undefined,'toolbar');
        for(const action of ['accept','correct','refuse','regenerate']) controls.append(this.button(this.t[action],async()=>{
          const value=action==='correct'?prompt(proposal.kind==='edit'?this.t.value:this.t.date,proposal.proposed.value):null;
          if(action==='correct'&&!value)return;
          const reason=action==='correct'?prompt(this.t.reason):null;
          await this.post('/api/proposals/'+proposal.id+'/'+action,{value,reason,document_ids:Array.from(this.selectedDocuments)});await this.loadResources();
          this.dispatchEvent(new CustomEvent('afi-dossier-changed',{bubbles:true,composed:true}));
        }));
        row.append(controls);
      }
      this.resources.append(row);
    }
    this.resources.append(node('h3',this.t.drafts));
    const models=node('select'); models.setAttribute('aria-label',this.t.drafts);
    for(const name of ['prorogation','convocation','relance_evaluation','synthese_dg'])models.add(new Option(name,name));
    this.resources.append(models,this.button(this.t.create,async()=>{
      await this.post(base+'/drafts',{modele:models.value});await this.loadResources();
    }));
    for(const draft of drafts) {
      const row=node('details',undefined,'resource'); row.append(node('summary',draft.modele+' · '+draft.label));
      for(const [key,slot] of Object.entries(draft.slots)) {
        const label=node('label',key); const input=node('input');input.value=slot.value||'';
        input.placeholder=this.t.unresolved;
        label.append(input,this.button(this.t.edit,async()=>{
          await this.post('/api/drafts/'+draft.id+'/edit',{values:{[key]:input.value}});await this.loadResources();
        }),this.button(this.t.rewrite,async()=>{
          const instruction=prompt(this.t.instruction);if(!instruction)return;
          await this.post('/api/drafts/'+draft.id+'/propose-edit',{slot:key,instruction});await this.loadResources();
        }));row.append(label,node('div',typeof slot.source==='string'?slot.source:JSON.stringify(slot.source),'hint'));
      }
      row.append(this.button(this.t.validate,async()=>{await this.post('/api/drafts/'+draft.id+'/validate',{});await this.loadResources();}));
      for(const format of ['docx','pdf']) {
        const link=node('a',this.t[format]);link.href='/api/drafts/'+draft.id+'/export?format='+format;link.target='_blank';link.rel='noopener';
        row.append(' ',link);
      }
      this.resources.append(row);
    }
  }

  async dictate() {
    if (this.recorder?.state==='recording') {this.recorder.stop();return;}
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw new Error(this.t.error);
    const stream=await navigator.mediaDevices.getUserMedia({audio:true});const chunks=[];
    this.recorder=new MediaRecorder(stream);
    this.recorder.addEventListener('dataavailable',event=>chunks.push(event.data));
    this.recorder.addEventListener('stop',()=>{
      stream.getTracks().forEach(track=>track.stop());this.micButton.textContent=this.t.record;
      this.action(async()=>{
        const body=new FormData();body.append('file',new Blob(chunks,{type:this.recorder.mimeType}),'audio.webm');
        const result=await this.api('/api/agent/transcribe',{method:'POST',body});
        if(result.status!=='ok')throw new Error(result.message);
        this.question.value=result.text;this.status.textContent=this.t.transcript;this.question.focus();
      });
    });
    this.recorder.start();this.micButton.textContent=this.t.stop;
    setTimeout(()=>{if(this.recorder?.state==='recording')this.recorder.stop();},60000);
  }
}

customElements.define('afi-agent-panel',AgentPanel);
