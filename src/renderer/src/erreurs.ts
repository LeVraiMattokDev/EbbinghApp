/**
 * Mise en forme des erreurs remontées par les appels IPC.
 *
 * Electron enrobe le message levé côté main : « Error invoking remote method 'fiches:list':
 * Error: <message réel> ». Afficher ça tel quel à l'utilisateur n'a aucun sens, on ne garde
 * donc que le message d'origine.
 */
export function messageErreur(err: unknown): string {
  const brut = err instanceof Error ? err.message : String(err)
  const correspondance = /Error invoking remote method '[^']*':\s*(?:[A-Za-z]*Error:\s*)?([\s\S]*)$/.exec(brut)
  const message = (correspondance ? correspondance[1] : brut).trim()
  return message || 'Erreur inconnue.'
}
