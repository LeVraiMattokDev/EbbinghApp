import { Fragment, type ReactNode } from 'react'

/**
 * Rendu Markdown léger — volontairement minimal (gras, titres, listes à puces, paragraphes).
 * Construit directement des éléments React à partir du texte : aucun HTML brut n'est
 * généré, donc aucun risque d'injection même si une note contient du texte ressemblant
 * à des balises HTML.
 */

function analyserGras(texte: string, clePrefixe: string): ReactNode[] {
  const morceaux = texte.split(/(\*\*[^*]+\*\*)/g).filter((m) => m.length > 0)
  return morceaux.map((morceau, i) => {
    if (morceau.startsWith('**') && morceau.endsWith('**') && morceau.length > 4) {
      return <strong key={`${clePrefixe}-g-${i}`}>{morceau.slice(2, -2)}</strong>
    }
    return <Fragment key={`${clePrefixe}-t-${i}`}>{morceau}</Fragment>
  })
}

export function rendreMarkdownLeger(texte: string): ReactNode {
  const source = texte.replace(/\r\n/g, '\n')
  if (!source.trim()) return null

  const lignes = source.split('\n')
  const blocs: ReactNode[] = []
  let paragrapheEnCours: string[] = []
  let listeEnCours: string[] = []

  function clorParagraphe(index: number): void {
    if (paragrapheEnCours.length > 0) {
      blocs.push(
        <p className="md-paragraphe" key={`p-${index}`}>
          {analyserGras(paragrapheEnCours.join(' '), `p-${index}`)}
        </p>
      )
      paragrapheEnCours = []
    }
  }

  function clorListe(index: number): void {
    if (listeEnCours.length > 0) {
      blocs.push(
        <ul className="md-liste" key={`ul-${index}`}>
          {listeEnCours.map((item, i) => (
            <li key={`li-${index}-${i}`}>{analyserGras(item, `li-${index}-${i}`)}</li>
          ))}
        </ul>
      )
      listeEnCours = []
    }
  }

  lignes.forEach((ligneBrute, index) => {
    const ligneTrim = ligneBrute.trim()

    if (ligneTrim === '') {
      clorParagraphe(index)
      clorListe(index)
      return
    }

    const matchTitre = /^(#{1,2})\s+(.*)$/.exec(ligneTrim)
    if (matchTitre) {
      clorParagraphe(index)
      clorListe(index)
      const niveau = matchTitre[1].length
      const contenu = matchTitre[2]
      blocs.push(
        <p className={niveau === 1 ? 'md-titre-1' : 'md-titre-2'} key={`h-${index}`}>
          {analyserGras(contenu, `h-${index}`)}
        </p>
      )
      return
    }

    const matchListe = /^[-*]\s+(.*)$/.exec(ligneTrim)
    if (matchListe) {
      clorParagraphe(index)
      listeEnCours.push(matchListe[1])
      return
    }

    clorListe(index)
    paragrapheEnCours.push(ligneTrim)
  })

  clorParagraphe(lignes.length)
  clorListe(lignes.length)

  return <>{blocs}</>
}

/**
 * Aperçu léger pour les cartes de liste : retire les marqueurs de titres/listes,
 * tronque, et conserve uniquement la mise en forme du gras.
 */
export function rendreApercuMarkdownLeger(texte: string, longueur: number): ReactNode {
  const nettoye = texte
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((ligne) => ligne.trim().replace(/^#{1,2}\s+/, '').replace(/^[-*]\s+/, ''))
    .filter((ligne) => ligne.length > 0)
    .join(' ')
    .trim()

  if (!nettoye) return null

  const tronque = nettoye.length > longueur ? `${nettoye.slice(0, longueur)}…` : nettoye
  return <>{analyserGras(tronque, 'apercu')}</>
}
