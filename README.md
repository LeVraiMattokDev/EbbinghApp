# EbbinghApp

Application desktop Windows (Electron + TypeScript + React) pour réviser ses
fiches de cours selon la courbe de l'oubli d'Ebbinghaus (répétition espacée).
100% local : les données sont stockées dans une base SQLite locale, aucun
backend, aucun compte utilisateur.

Pour un guide d'utilisation (non technique), voir `GUIDE.md`. Pour les règles
de design du projet, voir `CLAUDE.md`.

## Fonctionnalités

- Fiches de révision (titre, matière, pages, résumé) et flashcards associées
- Répétition espacée **par flashcard** : chaque carte suit son propre cycle
  d'intervalles, indépendamment des autres cartes de la même fiche (les
  fiches sans flashcard sont notées dans leur ensemble, sur leur résumé)
- Import de flashcards en masse via un assistant IA externe (prompt
  copiable + collage/validation du JSON généré)
- Pièces jointes par fiche (copiées localement, ouvertes avec l'app par
  défaut du système)
- Notes libres ou liées à une fiche, avec mise en forme Markdown légère
- Planning : vue agenda chronologique et vue calendrier mensuel, fusionnant
  échéances de révision et événements personnalisés
- Gamification : XP, niveaux, séries de jours consécutifs, succès dérivés du
  profil (`src/lib/badges.ts`)
- Mode sombre (Système/Clair/Sombre, persisté)
- Notifications Windows natives + minimisation dans le system tray

## Stack

- Electron + TypeScript, avec `electron-vite` pour le build (main / preload / renderer séparés)
- `contextIsolation` activé, `nodeIntegration` désactivé, preload avec bridge IPC typé
- `better-sqlite3` pour la base de données locale
- React pour l'interface (CSS simple, sans framework)
- `electron-builder` pour générer l'installeur Windows (NSIS)

## Structure

```
src/
  main/       process principal Electron : fenêtre, tray, notifications, handlers IPC, icône (rcedit)
  preload/    script preload (bridge IPC sécurisé, window.api)
  renderer/   UI React
  lib/        logique métier partagée, SANS dépendance Electron/Node :
                spacedRepetition.ts (intervalles + dates ISO, pur)
                gamification.ts (XP, niveaux, séries, pur)
                badges.ts (succès dérivés du profil, pur)
                db.ts (EbbinghDB, dépend de better-sqlite3 — NE PAS importer
                  de valeur runtime de ce fichier depuis le renderer, seulement
                  des `import type`, sous peine d'embarquer better-sqlite3
                  dans le bundle du renderer et de faire planter l'app au
                  démarrage)
                schema.sql, ipcContract.ts
```

## Développement

```bash
npm install
npm run dev          # lance l'app en mode développement (hot reload renderer)
npm test              # tests unitaires (spacedRepetition, gamification, badges, db)
npm run typecheck     # vérification TypeScript (main/preload/lib + renderer)
npm run build         # build de production dans out/
npm run dist          # build + génère l'installeur NSIS dans dist/
```

### Note sur `better-sqlite3` (module natif)

`better-sqlite3` doit être compilé contre l'ABI de Node pour les tests
(`vitest`, qui tourne sous Node) et contre l'ABI d'Electron pour lancer l'app.
Les scripts npm gèrent cette bascule automatiquement via des hooks
`pretest` / `predev` / `predist` (`npm run rebuild:node` / `rebuild:electron`).
Si jamais l'app plante au lancement avec une erreur `NODE_MODULE_VERSION`,
relancer `npm run rebuild:electron`.

### Piège à ne pas réintroduire : `db.ts` importé depuis le renderer

`src/lib/db.ts` importe `better-sqlite3` en tête de fichier. Importer
*n'importe quelle valeur* (pas juste un type) de ce fichier depuis le
renderer force Vite à embarquer `better-sqlite3` (et le module natif
`.node` qu'il charge) dans le bundle du renderer, qui plante au démarrage
avec une erreur du type `promisify is not a function` (module Node
partiellement stubé pour le navigateur). C'est arrivé une fois pendant le
développement (des helpers de date avaient été déplacés dans `db.ts` puis
importés en valeur depuis des composants). Les helpers sans dépendance
(dates, calculs) vivent dans `spacedRepetition.ts`/`gamification.ts`/
`badges.ts` — le renderer ne doit importer de `@lib/db` que des `import
type`.

## Modèle de données

Voir `src/lib/schema.sql` — tables `fiches`, `flashcards` (avec leur propre
cycle de répétition espacée : `intervalle_actuel`, `prochaine_revision`,
`nb_revisions`), `historique_revisions`, `pieces_jointes`, `notes`,
`evenements`, et `profil` (ligne unique, gamification). Le schéma est
appliqué automatiquement au premier lancement (fichier `ebbinghapp.db` dans
le dossier `userData` d'Electron) ; `EbbinghDB.migrer()` complète via
`ALTER TABLE` les colonnes ajoutées par des versions ultérieures du schéma
sur une base déjà existante.

## Répétition espacée

La logique vit dans `src/lib/spacedRepetition.ts` (module pur, testé dans
`spacedRepetition.test.ts`). Paliers : `[1, 3, 7, 14, 30, 60]` jours.
- Facile : avance de 2 paliers
- Moyen : avance d'1 palier
- Dur : recule d'1 palier (reset au premier palier si déjà au premier)

Chaque **flashcard** a son propre `intervalle_actuel` et progresse
indépendamment (`EbbinghDB.enregistrerRevisionCarte`) ; la date de
prochaine révision d'une **fiche** (`fiches.prochaine_revision`) est
resynchronisée après chaque carte notée pour refléter l'échéance la plus
proche parmi ses cartes (`resynchroniserProchaineRevisionFiche`). Les
fiches sans flashcard sont notées dans leur ensemble via
`enregistrerRevision`, réservée à ce cas (une garde lève une erreur si on
l'appelle sur une fiche qui a des flashcards).

## Gamification

`src/lib/gamification.ts` (XP par difficulté, niveau = 100 XP/palier, bonus
de série — attribué une seule fois par jour, pas par carte notée) et
`src/lib/badges.ts` (succès dérivés du profil : séries, niveaux, XP cumulé,
et quelques succès "combo" à conditions multiples). Modules purs, sans table
SQL dédiée aux succès (recalculés à l'affichage depuis `profil`).

## Notifications & system tray

L'app vérifie les fiches dues au lancement puis toutes les heures
(`src/main/notifications.ts`), et affiche une notification Windows native
s'il y en a. Fermer la fenêtre (bouton ✕) minimise dans le system tray au
lieu de quitter ; utiliser "Quitter" dans le menu du tray pour fermer
réellement l'application.

## Icône (fenêtre, barre des tâches, exécutable packagé)

`scripts/make-icon.js` génère `build/icon.png` et `build/icon.ico`
(multi-résolution, rendu vectoriel à la main, sans dépendance). Windows
exige un `.ico` pour l'icône de fenêtre/barre des tâches (une simple image
PNG ne s'affiche pas correctement) — voir `src/main/icon.ts`/`window.ts`.
L'icône est embarquée dans l'exécutable packagé via `rcedit`
(`scripts/afterPack.cjs`, hook `afterPack` d'electron-builder), en
contournant l'étape de signature intégrée d'electron-builder qui dépend du
package `winCodeSign` (son extraction échoue sur cette machine sans le mode
développeur Windows activé — sans rapport avec la signature elle-même).
