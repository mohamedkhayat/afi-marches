// A drafted mail (module 31, stories 201–206): edited, validated, then sent by a person from their own mailbox.
// The app never sends it: « Ouvrir dans ma messagerie » (mailto, no address) or « Télécharger (.eml) » with the validated letter.
import { useEffect, useState } from 'react';
import { Btn, api, post, usePanel } from './agent/common.jsx';

export default function Courriel({ mail }) {
  const { t, reload } = usePanel();
  const [subject, setSubject] = useState(mail.subject);
  const [body, setBody] = useState(mail.body);
  useEffect(() => { setSubject(mail.subject); setBody(mail.body); }, [mail.subject, mail.body]);
  const validated = mail.status === 'validé';
  const save = async () => {
    await api('/api/courriels/' + mail.id, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ subject, body }) });
    await reload();
  };
  return (
    <div className="mail">
      {!validated && <div className="band">PROJET À VALIDER</div>}
      <div className="meta">{t.toRoles} : {mail.to_roles.join(', ')}{mail.cc_roles.length ? ` · ${t.ccRoles} : ${mail.cc_roles.join(', ')}` : ''}</div>
      {mail.attachments.length > 0 && <div className="meta">{t.attachments} : {mail.attachments.join(', ')}</div>}
      <input value={subject} dir="auto" aria-label={t.subject} onChange={e => setSubject(e.target.value)} />
      <textarea value={body} dir="auto" aria-label={t.mail} onChange={e => setBody(e.target.value)} />
      <div className="acts">
        <Btn label={t.save} onClick={save} />
        {!validated
          ? <Btn label={t.validateMail} icon="check" className="btn sm primary"
              onClick={async () => { await post('/api/courriels/' + mail.id + '/validation', {}); await reload(); }} />
          : <>
              <a href={mail.mailto}>{t.openMail}</a>
              <a href={'/api/courriels/' + mail.id + '/eml'} target="_blank" rel="noopener">{t.eml}</a>
            </>}
        <Btn label={t.copyMail} className="btn sm ghost" onClick={() => navigator.clipboard?.writeText(subject + '\n\n' + body)} />
      </div>
      <p className="note">{t.mailNote}</p>
    </div>);
}
