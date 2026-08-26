# Guide d'utilisation d'EbbinghApp

EbbinghApp est une application de bureau pour réviser efficacement, en
s'appuyant sur la **courbe de l'oubli d'Ebbinghaus** : plutôt que de relire
son cours en boucle, on se teste à intervalles de plus en plus espacés — juste
avant d'oublier — ce qui ancre l'information en mémoire à long terme avec
beaucoup moins d'efforts.

Tout reste **sur ton ordinateur** : aucune donnée n'est envoyée où que ce
soit, il n'y a ni compte à créer ni connexion internet nécessaire pour
utiliser l'app au quotidien (seul l'import de flashcards "via IA" suppose que
tu ailles toi-même coller un texte dans un assistant IA de ton choix, voir
plus bas).

## Sommaire

1. [Prise en main](#prise-en-main)
2. [Les fiches et les flashcards](#les-fiches-et-les-flashcards)
3. [Réviser](#réviser)
4. [Importer des flashcards générées par une IA](#importer-des-flashcards-générées-par-une-ia)
5. [Pièces jointes](#pièces-jointes)
6. [Notes](#notes)
7. [Planning](#planning)
8. [Statistiques](#statistiques)
9. [Progression, niveaux et succès](#progression-niveaux-et-succès)
10. [Mode sombre](#mode-sombre)
11. [Notifications et barre des tâches](#notifications-et-barre-des-tâches)
12. [Où sont mes données ?](#où-sont-mes-données-)
13. [Questions fréquentes](#questions-fréquentes)

## Prise en main

Au lancement, l'app s'ouvre sur l'onglet **Aujourd'hui** : la liste des
fiches dont c'est le jour de révision (ou qui sont en retard). Au tout début,
cette liste est vide — il faut d'abord créer une fiche.

Cinq onglets dans la barre du haut :

| Onglet | Ce qu'on y trouve |
|---|---|
| **Aujourd'hui** | Les fiches à réviser maintenant |
| **Toutes les fiches** | L'ensemble de tes fiches, avec recherche et filtre par matière |
| **Notes** | Des notes libres, liées ou non à une fiche |
| **Planning** | Un agenda (ou un calendrier mensuel) qui fusionne tes échéances de révision et tes propres événements |
| **Statistiques** | Le bilan de tes révisions passées, et la sauvegarde de tes données |

À droite : le bouton **+ Nouvelle fiche**, le bouton **Mes données** (dossier
local et sauvegarde), le bouton de thème (soleil/lune), et ton widget de
progression (niveau, XP, série de jours).

## Les fiches et les flashcards

Une **fiche** correspond à un chapitre ou un sujet de cours : elle a un
titre, une matière, éventuellement des pages de référence, et un résumé
libre (le texte que tu relis avant de te tester).

À l'intérieur d'une fiche, on ajoute des **flashcards** : des paires
question/réponse. C'est sur ces flashcards, pas sur la fiche entière, que
porte la répétition espacée — **chaque flashcard suit son propre rythme**,
indépendamment des autres cartes de la même fiche. Si tu maîtrises bien 4
cartes sur 5 d'une fiche, seule la 5e reviendra vite ; les autres attendront
plus longtemps.

Une fiche sans aucune flashcard fonctionne quand même : dans ce cas, c'est le
résumé lui-même qui est noté à chaque révision.

**Créer une fiche** : bouton "+ Nouvelle fiche" en haut à droite → remplir
titre, matière (optionnelle), pages (optionnelles), résumé → "Créer la
fiche". Tu arrives directement sur la fiche pour y ajouter des flashcards.

**Ajouter des flashcards** : sur la page d'une fiche, en bas de la section
"Flashcards", un petit formulaire question/réponse à remplir puis "+
Ajouter" — répéter autant de fois que nécessaire. Il existe aussi un import
en masse via une IA (voir plus bas).

**Corriger après coup** : le bouton "Modifier la fiche" (en haut de la page
d'une fiche) permet de reprendre le titre, la matière, les pages et le
résumé ; chaque flashcard a son propre bouton "Modifier". Rien n'est perdu au
passage : l'historique de révisions et le rythme de chaque carte sont
conservés.

Sous chaque flashcard, une ligne indique quand elle revient ("À réviser", ou
"Revient dans 12 jours") et combien de fois elle a déjà été révisée.

## Réviser

Clique sur "Réviser" (depuis "Aujourd'hui", "Toutes les fiches", ou la page
d'une fiche) pour démarrer une session :

1. **Le résumé** de la fiche s'affiche d'abord, pour se remettre le contexte
   en tête. En dessous, l'app indique combien de cartes sont à réviser
   aujourd'hui, et le bouton "Commencer" porte ce nombre.
2. **Chaque carte due**, une par une : la question apparaît, un clic révèle
   la réponse, puis trois boutons — **Dur / Moyen / Facile** — pour indiquer
   si tu la connaissais. La carte est immédiatement reprogrammée en
   conséquence (une carte "Facile" revient beaucoup plus tard qu'une carte
   "Dur"), et on enchaîne automatiquement sur la suivante.
3. **Écran de fin** : XP gagné, combien de cartes ont été notées Dur / Moyen
   / Facile, progression vers le niveau suivant, série de jours consécutifs,
   succès éventuellement débloqués, date de la prochaine révision, et un
   bouton pour enchaîner directement sur la fiche suivante s'il en reste à
   réviser aujourd'hui.

Si la fiche n'a aucune flashcard, l'étape 2 est remplacée par une seule
question "Comment as-tu trouvé cette révision ?" portant sur le résumé
entier.

**Seules les cartes dues sont proposées.** C'est tout l'intérêt de la
répétition espacée : une carte que tu as trouvée "Facile" hier ne revient pas
aujourd'hui, même si tu révises à nouveau sa fiche. Si tu veux quand même
retravailler toute la fiche (veille d'examen par exemple), le bouton "Revoir
les N cartes" le permet, en sachant que les cartes revues verront leur
prochaine échéance recalculée.

### Raccourcis clavier

Pendant une session, tout se fait sans la souris :

| Touche | Effet |
|---|---|
| **Espace** (ou Entrée) | Révéler la réponse |
| **1** | Noter la carte "Dur" |
| **2** | Noter la carte "Moyen" |
| **3** | Noter la carte "Facile" |
| **Échap** | Quitter la session (les cartes déjà notées restent enregistrées) |

## Importer des flashcards générées par une IA

Rédiger des dizaines de flashcards à la main est long. Le bouton **"Importer
via IA"** (sur la page d'une fiche) automatise ça en deux étapes :

1. **Copier le prompt** : l'app génère un texte prêt à coller dans
   l'assistant IA de ton choix (ChatGPT, Claude, etc.), qui explique
   précisément le format JSON attendu en sortie. Un bouton "Copier le
   prompt" le met dans le presse-papier. Il ne reste qu'à le coller dans
   l'IA, puis à ajouter ton propre texte de cours à la suite.
2. **Coller le résultat** : une fois que l'IA a répondu, colle sa réponse
   dans la zone de texte de cette même modale. L'app valide le JSON, affiche
   le nombre de flashcards détectées, et le bouton "Importer" les ajoute
   toutes d'un coup à la fiche.

Aucune clé API n'est nécessaire côté EbbinghApp : c'est un simple copier-
coller vers l'assistant IA que tu utilises déjà.

## Pièces jointes

Sur la page d'une fiche, la section "Pièces jointes" permet d'attacher des
fichiers (PDF de cours, image d'un schéma, etc.) via le sélecteur de
fichiers Windows habituel. Les fichiers sont copiés dans le dossier de
données de l'app (voir plus bas) ; "Ouvrir" les relance avec l'application
par défaut de ton système.

## Notes

L'onglet **Notes** sert à noter des idées ou des points à retravailler, en
dehors du cycle de révision : une note peut être totalement libre, ou liée à
une fiche précise (elle apparaît alors avec un badge cliquable vers cette
fiche).

Le contenu supporte une mise en forme légère : `**gras**`, `# Titre`, `##
Sous-titre`, et des listes à puces avec `- `. Cliquer sur une note ouvre
d'abord un aperçu en lecture ; le bouton "Modifier" ouvre l'édition.

## Planning

L'onglet **Planning** fusionne dans un seul calendrier tes révisions dues et
des événements que tu crées toi-même (un examen, une échéance de rendu...).
Deux affichages au choix, via les boutons en haut :

- **Vue agenda** : liste chronologique groupée par jour ("En retard",
  "Aujourd'hui", "À venir").
- **Vue calendrier** : grille mensuelle classique, avec le nombre
  d'éléments par jour et un panneau de détail pour le jour sélectionné.

Le bouton "+ Nouvel événement" permet de créer une échéance (titre,
description, dates, éventuellement liée à une fiche).

## Statistiques

L'onglet **Statistiques** est le bilan de ce que tu as réellement fait : il ne
contient que des chiffres calculés à partir de tes révisions enregistrées. Sauf
mention contraire, il porte sur les **8 dernières semaines**.

En haut, quatre chiffres : le nombre total de révisions depuis le début, le nombre
de jours où tu as effectivement révisé sur la période, la moyenne de cartes notées
par jour révisé, et ta série de jours consécutifs en cours.

Ensuite, quatre lectures différentes de ton historique :

- **Volume de révisions** : une barre par jour sur les 56 derniers jours. Les jours
  sans aucune révision restent visibles sous forme de trait plat, parce que les
  trous sont justement ce qu'il faut voir en répétition espacée. La barre du jour
  est en ambre. Survole une barre pour voir la date et le nombre exact.
- **Notes données** : la part de "Dur", "Moyen" et "Facile" dans tes notes. Beaucoup
  de "Dur" indique des cartes revues trop tard ou trop chargées ; beaucoup de
  "Facile" que tes intervalles pourraient encore s'allonger.
- **Où en sont tes cartes** : combien de tes flashcards se situent à chaque palier
  (jamais révisée, 1, 3, 7, 14, 30, 60 jours). C'est un instantané de l'état actuel
  des cartes, pas de l'historique : plus une carte avance vers 60 jours, plus elle
  est ancrée.
- **Par matière** : combien de révisions par matière (longueur de la barre), et avec
  quelles notes (couleurs de la barre). Utile pour repérer une matière qu'on évite,
  ou une matière qui résiste.

Tant qu'aucune révision n'a été enregistrée, la page l'indique simplement : il n'y
a rien à calculer.

## Progression, niveaux et succès

Chaque révision rapporte de l'XP (un peu plus pour "Facile" que pour "Dur" —
l'effort mental compte, pas la facilité). Accumuler de l'XP fait monter de
niveau. Réviser des jours consécutifs construit une **série** ; un jour
manqué la remet à zéro, mais ton record (**meilleure série**) reste acquis.

Cliquer sur le widget en haut à droite (niveau + barre d'XP + flamme) ouvre
un panneau détaillant ta progression et la liste des **succès** à débloquer
(paliers de série, de niveau, d'XP cumulé, et quelques succès "combo" qui
demandent plusieurs conditions à la fois).

## Mode sombre

Le bouton lune/soleil dans la barre du haut fait tourner trois états :
**Système** (suit le thème clair/sombre de Windows), **Clair**, **Sombre**.
Ton choix est mémorisé d'une session à l'autre.

## Notifications et barre des tâches

Si des fiches sont dues, une notification Windows apparaît au lancement de
l'app, puis à nouveau toutes les heures tant qu'elle tourne en arrière-plan.

Fermer la fenêtre (bouton ✕) ne quitte pas l'application : elle continue de
tourner dans la barre système (icône en bas à droite, près de l'horloge),
pour continuer à surveiller tes échéances et notifier. Pour vraiment fermer
l'app, clic droit sur l'icône dans la barre système → "Quitter".

## Où sont mes données ?

Tout est stocké localement dans un unique fichier de base de données SQLite
(`ebbinghapp.db`), dans le dossier de données de l'application (dossier
`userData` d'Electron, propre à Windows et à ton compte utilisateur). Aucune
donnée ne quitte ta machine, il n'y a ni compte ni synchronisation en ligne.
Les pièces jointes sont copiées dans un sous-dossier `attachments` à côté de
ce fichier.

Revers de la médaille : comme rien n'est sauvegardé en ligne, une panne de disque
ou une réinstallation te ferait tout perdre. Deux endroits de l'app couvrent ce
besoin, de deux façons complémentaires :

Le bouton **"Mes données"** (icône de dossier, dans la barre du haut, à côté
du bouton de thème) ouvre un panneau qui affiche le chemin exact du dossier de
données et propose :

- **Ouvrir le dossier** : l'explorateur Windows s'ouvre dessus.
- **Exporter une sauvegarde** : écrit, à l'endroit de ton choix, un fichier
  JSON lisible contenant tout le contenu de la base (fiches, flashcards et
  leurs échéances, historique de révisions, notes, événements, progression) —
  pratique pour inspecter tes données ou les réutiliser ailleurs.

En bas de l'onglet **Statistiques**, section "Sauvegarde de tes données" :

- **Exporter une copie** : demande où enregistrer une copie fidèle du fichier
  de base (par défaut dans "Documents", sous un nom daté du type
  `ebbinghapp-sauvegarde-2026-08-26.db`). Contrairement à l'export JSON,
  cette copie peut directement remplacer `ebbinghapp.db` dans le dossier de
  données (application fermée) pour restaurer une sauvegarde à l'identique.
- **Ouvrir le dossier de données** : même raccourci que ci-dessus.

Dans les deux cas, les pièces jointes ne sont pas incluses (elles vivent dans
le sous-dossier `attachments`) ; pour une sauvegarde vraiment complète, copie
aussi ce dossier depuis l'explorateur.

## Questions fréquentes

**Une fiche fraîchement créée apparaît tout de suite dans "Aujourd'hui",
c'est normal ?**
Oui : une fiche neuve (et chaque flashcard qu'on y ajoute) est due dès sa
création, pour sa toute première révision.

**Je révise plusieurs matières en parallèle, comment m'y retrouver ?**
Utilise la recherche et le filtre par matière dans "Toutes les fiches" (et
la petite recherche qui apparaît dans "Aujourd'hui" au-delà de quelques
fiches dues).

**Je supprime une fiche ou une flashcard par erreur, y a-t-il une
confirmation ?**
Oui, une boîte de confirmation s'affiche avant toute suppression
irréversible (fiche, flashcard, note, événement, pièce jointe), en précisant
ce qui sera supprimé avec.

**Ma fiche a 20 flashcards mais la révision ne m'en propose que 4 ?**
C'est normal, et c'est le principe : seules les cartes dont l'échéance est
arrivée sont proposées. Les 16 autres reviendront à leur propre date. Le
bouton "Revoir les N cartes", sur l'écran de résumé, permet de forcer la
révision de toutes.

**Une action semble n'avoir aucun effet ?**
Si l'enregistrement échoue (fichier de données verrouillé, disque plein…),
un message rouge apparaît en bas de la fenêtre avec la raison. Sans message,
c'est que l'opération a bien été enregistrée.

**L'app plante au lancement avec une erreur `NODE_MODULE_VERSION` (en
développement) ?**
C'est un détail technique lié au module natif `better-sqlite3` — voir
`README.md`, section correspondante.
