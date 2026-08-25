interface Props {
  refreshKey: number
  onOuvrirFiche: (ficheId: number) => void
}

/** Placeholder — remplacé par l'agent en charge de la fonctionnalité Planning/Agenda. */
export default function PlanningView(_props: Props): JSX.Element {
  return <p className="etat-vide">Planning — à venir.</p>
}
