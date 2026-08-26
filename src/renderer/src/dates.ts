import { depuisDateISO, joursAvantRevision } from '@lib/spacedRepetition'

/**
 * Formatage des dates métier ('YYYY-MM-DD') pour l'affichage. Toujours parser via
 * `depuisDateISO` et jamais `new Date(iso)` : ce dernier interprète la chaîne comme
 * minuit UTC et affiche la veille sur les fuseaux à l'ouest de Greenwich.
 */
export function formaterDateLongue(iso: string): string {
  return depuisDateISO(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

/** "aujourd'hui", "demain", "dans 12 jours", "il y a 3 jours" — plus parlant qu'une date seule. */
export function formaterEcheanceRelative(iso: string, aujourdHui: Date = new Date()): string {
  const jours = joursAvantRevision(depuisDateISO(iso), aujourdHui)
  if (jours === 0) return "aujourd'hui"
  if (jours === 1) return 'demain'
  if (jours === -1) return 'hier'
  if (jours > 1) return `dans ${jours} jours`
  return `il y a ${Math.abs(jours)} jours`
}
