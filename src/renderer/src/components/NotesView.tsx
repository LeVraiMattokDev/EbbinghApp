interface Props {
  refreshKey: number
  onOuvrirFiche: (ficheId: number) => void
}

/** Placeholder — remplacé par l'agent en charge de la fonctionnalité Notes. */
export default function NotesView(_props: Props): JSX.Element {
  return <p className="etat-vide">Notes — à venir.</p>
}
