// A drafted letter as the prototype shows it: white sheet, « PROJET À VALIDER » band, every value a sourced chip.
// Shape expected from B's draft() (agreed contract to confirm with B):
//   { title, validated: bool, paragraphs: [[ "text", { value, source: {document_id?, page?, quote?, rule_id?}, confirmed } , ...], ...] }
export default function DraftSheet({ draft }) {
  return (
    <article className="sheet" aria-label={draft.title}>
      {!draft.validated && <span className="stamp">PROJET À VALIDER</span>}
      {draft.paragraphs.map((p, i) => (
        <p key={i}>{p.map((part, j) => (typeof part === 'string' ? part : (
          <span key={j} className={`chip${part.confirmed ? '' : ' low'}`} title={part.source?.quote || part.source?.rule_id || ''}>{part.value}</span>)))}</p>))}
    </article>);
}
