# EbbinghApp

Application desktop Windows (Electron + TypeScript + React) pour réviser ses
fiches de cours selon la courbe de l'oubli d'Ebbinghaus (répétition espacée).
100% local : les données sont stockées dans une base SQLite locale, aucun
backend, aucun compte utilisateur.

Pour un guide d'utilisation (non technique), voir `GUIDE.md`. Pour les règles
de design du projet, voir `CLAUDE.md`.

## Fonctionnalités

- Fiches de révision (titre, matière, pages, résumé) et flashcards associées,
  modifiables après création (l'historique et le rythme sont conservés)
- Répétition espacée **par flashcard** : chaque carte suit son propre cycle
  d'intervalles, indépendamment des autres cartes de la même fiche (les
  fiches sans flashcard sont notées dans leur ensemble, sur leur résumé)
- Une session ne présente que les **cartes réellement dues** ; revoir en avance
  les cartes déjà à jour reste possible, à la demande et explicitement
- Raccourcis clavier en révision : Espace révèle la réponse, 1/2/3 notent
  Dur/Moyen/Facile, Échap quitte la session
- Import de flashcards en masse via un assistant IA externe (prompt
  copiable + collage/validation du JSON généré)
- Export JSON de toutes les données et accès au dossier de données local
  (bouton « Mes données » dans la barre du haut)
- Pièces jointes par fiche (copiées localement, ouvertes avec l'app par
  défaut du système)
- Notes libres ou liées à une fiche, avec mise en forme Markdown légère
- Planning : vue agenda chronologique et vue calendrier mensuel, fusionnant
  échéances de révision et événements personnalisés
- Gamification : XP, niveaux, séries de jours consécutifs, succès dérivés du
  profil (`src/lib/badges.ts`)
- Statistiques : volume de révisions jour par jour, répartition des notes,
  répartition des flashcards par palier d'intervalle, ventilation par matière
  (agrégations pures dans `src/lib/statistiques.ts`, graphiques en SVG inline)
- Sauvegarde : export de la base vers un fichier choisi par l'utilisateur, et
  ouverture du dossier de données dans l'explorateur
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
                api.ts (window.api enveloppé : tout appel IPC rejeté est signalé à
                  l'utilisateur via components/BandeauErreur.tsx, puis relancé)
                dates.ts (formatage des dates métier), useModale.ts (Échap + focus)
                components/Confirmation.tsx (confirmations in-app, remplace window.confirm)
  lib/        logique métier partagée, SANS dépendance Electron/Node :
                spacedRepetition.ts (intervalles + dates ISO, pur)
                gamification.ts (XP, niveaux, séries, pur)
                badges.ts (succès dérivés du profil, pur)
                statistiques.ts (agrégations de l'historique de révisions, pur)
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
npm test              # tests unitaires (spacedRepetition, gamification, badges, statistiques, db, api)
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

Une session de révision ne présente que les cartes dont l'échéance est
atteinte (`estDue`, dans `spacedRepetition.ts`) : présenter les cartes déjà
planifiées loin dans le temps annulerait l'intérêt de l'espacement. Réviser
en avance reste possible via un bouton explicite (« Revoir les N cartes »),
qui recalcule alors leur échéance comme une révision normale.
`FicheAvecStatut` expose `cartesTotal` / `cartesDues` (comptés en une seule
requête agrégée) pour que les listes affichent ce qui est réellement à faire.

## Gamification

`src/lib/gamification.ts` (XP par difficulté, niveau = 100 XP/palier, bonus
de série — attribué une seule fois par jour, pas par carte notée) et
`src/lib/badges.ts` (succès dérivés du profil : séries, niveaux, XP cumulé,
et quelques succès "combo" à conditions multiples). Modules purs, sans table
SQL dédiée aux succès (recalculés à l'affichage depuis `profil`).

## Statistiques

`EbbinghDB.statistiquesBrutes(depuisISO?)` ne fait que lire : lignes
d'historique jointes à `fiches.cours`, compteurs globaux, et intervalle courant
de chaque flashcard. Tous les regroupements vivent dans `src/lib/statistiques.ts`
(module pur, testé), que le renderer importe **en valeur** — contrairement à
`@lib/db`, dont il ne prend que des types.

Le regroupement par jour est fait en JavaScript et **pas** en SQL :
`historique_revisions.date` contient un horodatage ISO en UTC
(`new Date().toISOString()`), alors que toutes les dates métier sont des jours
locaux `'YYYY-MM-DD'`. Un `GROUP BY substr(date, 1, 10)` rattacherait au
lendemain une révision faite en soirée dans un fuseau à l'est de UTC.

Les graphiques (`StatistiquesView.tsx`) sont du SVG inline écrit à la main, dans
le même esprit que les icônes du projet : aucune dépendance de charting.

## Sauvegarde des données

L'app n'ayant ni compte ni synchronisation, deux mécanismes complémentaires
existent (voir `src/main/ipcHandlers.ts`) :

- `donnees:exporter` écrit, via le sélecteur « Enregistrer sous » de Windows,
  un JSON complet et lisible de la base (`EbbinghDB.exporterTout`, champ
  `version` prévu pour un futur import). Les pièces jointes (fichiers
  binaires) n'y sont pas incluses, seules leurs métadonnées le sont.
- `donnees:sauvegarder` écrit une copie fidèle du fichier SQLite via l'API
  `backup()` de better-sqlite3, et non via une copie du fichier : en mode WAL,
  les écritures récentes vivent encore dans le fichier `-wal` et seraient
  perdues par un simple `copyFileSync`. Ce fichier peut directement remplacer
  `ebbinghapp.db` pour restaurer une sauvegarde.

`donnees:ouvrir-dossier` ouvre le dossier `userData` dans l'explorateur avec
`shell.openPath`.

## Gestion des erreurs IPC

`src/renderer/src/api.ts` enveloppe chaque méthode de `window.api` : une
promesse rejetée est signalée aux abonnés (bandeau d'erreur affiché en bas de
l'app) **puis relancée**, pour que les composants qui gèrent déjà l'erreur
localement continuent de le faire. Le préfixe technique d'Electron
(`Error invoking remote method '...'`) est retiré du message affiché. Les
vues qui chargent des données interceptent l'échec pour sortir de l'état
« Chargement… » au lieu de le laisser indéfiniment à l'écran.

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
