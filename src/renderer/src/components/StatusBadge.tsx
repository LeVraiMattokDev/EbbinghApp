import type { StatutFiche } from '@lib/spacedRepetition'

interface Props {
  statut: StatutFiche
  joursAvantRevision: number
}

const LIBELLES: Record<StatutFiche, string> = {
  en_retard: 'En retard',
  a_jour: "À réviser aujourd'hui",
  a_venir: 'À venir'
}

export default function StatusBadge({ statut, joursAvantRevision }: Props): JSX.Element {
  let detail = ''
  if (statut === 'en_retard') {
    const jours = Math.abs(joursAvantRevision)
    detail = jours === 1 ? ' (1 jour)' : ` (${jours} jours)`
  } else if (statut === 'a_venir') {
    detail = joursAvantRevision === 1 ? ' (dans 1 jour)' : ` (dans ${joursAvantRevision} jours)`
  }

  return <span className={`badge badge-${statut}`}>{LIBELLES[statut]}{detail}</span>
}
