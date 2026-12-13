// Administration › Modèles: where Amine finds its models, on the AFI's own network only.
import ModelsPanel from '@/components/models-panel.jsx';

const get = (u) => fetch(u).then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw Object.assign(new Error('http'), { status: r.status, body: d }); return d; });
const send = (u, body, method = 'POST') => fetch(u, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) })
  .then(async (r) => { const d = await r.json().catch(() => null); if (!r.ok) throw Object.assign(new Error('http'), { status: r.status, body: d }); return d; });
const api = {
  models: () => get('/api/modeles'),
  saveProvider: (b) => send('/api/modeles/fournisseurs', b),
  deleteProvider: (id) => send(`/api/modeles/fournisseurs/${encodeURIComponent(id)}`, undefined, 'DELETE'),
  providerModels: (id) => get(`/api/modeles/fournisseurs/${encodeURIComponent(id)}/liste`),
  activate: (provider, models) => send('/api/modeles/activer', { provider, models }),
  tryModel: (role) => send('/api/modeles/essai', { role }),
};

export default function Modeles() {
  return (
    <ModelsPanel api={api} title="Modèles d’Amine"
      lede="Où Amine trouve ses modèles : le GPU de l’équipe (llama-swap) ou un autre serveur du réseau de l’AFI. Changez de serveur ou de modèle : la question suivante l’utilise, sans redémarrer."
      notice="Les offres et les prix ne quittent jamais l’AFI : seules les adresses locales, privées ou Tailscale sont acceptées." />
  );
}
