# EbbinghApp

Application desktop Windows (Electron + TypeScript + React) pour réviser ses
fiches de cours selon la courbe de l'oubli d'Ebbinghaus (répétition espacée).
100% local : les données sont stockées dans une base SQLite locale, aucun
backend, aucun compte utilisateur.

## Stack

- Electron + TypeScript, avec `electron-vite` pour le build (main / preload / renderer séparés)
- `contextIsolation` activé, `nodeIntegration` désactivé, preload avec bridge IPC typé
- `better-sqlite3` pour la base de données locale
- React pour l'interface (CSS simple, sans framework)
- `electron-builder` pour générer l'installeur Windows (NSIS)

## Structure

```
src/
  main/       process principal Electron : fenêtre, tray, notifications, handlers IPC
  preload/    script preload (bridge IPC sécurisé, window.api)
  renderer/   UI React
  lib/        logique métier partagée (spacedRepetition.ts, db.ts, schema.sql, ipcContract.ts)
```

## Développement

```bash
npm install
npm run dev          # lance l'app en mode développement (hot reload renderer)
npm test              # tests unitaires (spacedRepetition, db)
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

## Modèle de données

Voir `src/lib/schema.sql` — trois tables : `fiches`, `flashcards`,
`historique_revisions`. Le schéma est appliqué automatiquement au premier
lancement (fichier `ebbinghapp.db` dans le dossier `userData` d'Electron).

## Répétition espacée

La logique vit dans `src/lib/spacedRepetition.ts` (module pur, testé dans
`spacedRepetition.test.ts`). Paliers : `[1, 3, 7, 14, 30, 60]` jours.
- Facile : avance de 2 paliers
- Moyen : avance d'1 palier
- Dur : recule d'1 palier (reset au premier palier si déjà au premier)

## Notifications & system tray

L'app vérifie les fiches dues au lancement puis toutes les heures
(`src/main/notifications.ts`), et affiche une notification Windows native
s'il y en a. Fermer la fenêtre (bouton ✕) minimise dans le system tray au
lieu de quitter ; utiliser "Quitter" dans le menu du tray pour fermer
réellement l'application.
