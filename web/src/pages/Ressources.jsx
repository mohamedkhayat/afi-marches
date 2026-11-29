// « Ressources » (v3): the legal library, the delay reference and the veille in three tabs; the tracker import is a
// secondary action. The pages themselves are unchanged and render inside (.embedded drops their crumb and padding).
import { Icon, useApp } from '../lib.jsx';
import Bibliotheque from './Bibliotheque.jsx';
import Referentiel from './Referentiel.jsx';
import Veille from './Veille.jsx';
import Import from './Import.jsx';

const TABS = [['bibliotheque', 'nav_biblio', Bibliotheque], ['delais', 'nav_delais', Referentiel], ['veille', 'nav_veille', Veille]];

export default function Ressources({ tab }) {
  const { t } = useApp();
  const isImport = tab === 'import';
  const [, , Page] = TABS.find(([k]) => k === tab) || TABS[0];
  const cur = isImport ? null : (TABS.find(([k]) => k === tab) || TABS[0])[0];
  return (
    <div className="dz">
      <div className="pagehead">
        <div><h1>{t('nav_res')}</h1><p>{t('res_sub')}</p></div>
        <a className="btn sm" href="#ressources/import" aria-current={isImport ? 'page' : undefined}><Icon name="upload" />{t('res_import')}</a>
      </div>
      <nav className="tabs page-tabs" aria-label={t('nav_res')}>
        {TABS.map(([k, label]) => <a key={k} href={`#ressources/${k}`} aria-current={cur === k ? 'page' : undefined}>{t(label)}</a>)}
        {isImport && <a href="#ressources/import" aria-current="page">{t('nav_import')}</a>}
      </nav>
      <div className="embedded">{isImport ? <Import /> : <Page />}</div>
    </div>);
}
