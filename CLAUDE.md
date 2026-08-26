# EbbinghApp

Application desktop Electron + TypeScript + React : révision par répétition
espacée (courbe de l'oubli d'Ebbinghaus), 100% locale, SQLite via
better-sqlite3, aucun backend, aucun compte utilisateur.

Voir `README.md` pour l'architecture, les commandes de dev/build/test, et le
détail du schéma de données.

## Git / GitHub

- Dépôt distant : https://github.com/LeVraiMattokDev/EbbinghApp (privé).
- **Tous les commits doivent être attribués à l'utilisateur, jamais à Claude.**
  Ne jamais ajouter de trailer `Co-Authored-By: Claude ...` ni de lien de
  session Claude dans les messages de commit de ce dépôt. L'identité git déjà
  configurée (`EbbinghApp <contact@mattok.ch>`) est correcte — la conserver.

## Règles de design UI (anti-vibecoding)

Ces règles s'appliquent à toute création ou modification d'interface dans ce
projet. L'objectif n'est pas le minimalisme pour lui-même, mais
l'**intentionnalité** : chaque décision visuelle doit avoir une raison liée au
produit, pas au réflexe "ça fait moderne".

**Test final avant de considérer une vue terminée** : cette page pourrait-elle
appartenir à 50 autres apps IA/SaaS si on retirait le logo et le texte ? Si
oui, elle n'est pas assez spécifique à EbbinghApp — retravailler.

### Patterns "IA générique" à éviter

1. **Dégradés agressifs** — pas de gradient juste pour rendre une section
   "intéressante". Couleurs unies ou variations tonales subtiles, sauf quand
   le dégradé sert vraiment l'identité (ex: célébration de fin de révision).
2. **Icônes Lucide partout** — ne pas mettre une icône générique sur chaque
   bouton/titre/carte par réflexe. Un système d'icônes cohérent et spécifique
   au produit (voir `IconeBadge.tsx`, `IconesEtatVide.tsx`, `Logo.tsx`,
   `ProgressionWidget.tsx`) plutôt qu'une librairie d'icônes standard.
3. **Fond blanc pur** — `--couleur-fond` reste légèrement teinté
   (`#f2f3fa` clair / `#14151f` sombre), jamais `#ffffff` brut en arrière-plan
   de page.
4. **Coloration arc-en-ciel** — pas une couleur vive différente par
   fonctionnalité/carte/mot. Palette restreinte : indigo (primaire), ambre
   (accent/série), + rouge/orange/vert réservés aux statuts
   (retard/aujourd'hui/à venir).
5. **Ombres excessives** — pas de "floating card syndrome". Les ombres
   (`--ombre-sm/--ombre/--ombre-lg`) restent subtiles ; la hiérarchie passe
   d'abord par bordures, espacement, contraste.
6. **Trois cartes en ligne par défaut** — composer selon le contenu réel, pas
   un gabarit à 3 cartes systématique.
7. **Emojis décoratifs** — ne jamais utiliser un emoji comme icône ou
   décoration par défaut. Dessiner une icône SVG cohérente avec le système
   existant (voir les fichiers cités au point 2). C'est arrivé une fois dans
   ce projet (badges, états vides, marqueur d'événement) et a été corrigé —
   ne pas réintroduire d'emoji comme substitut d'icône.
8. **Glassmorphism partout** — le `backdrop-filter: blur()` de la navbar est
   la seule exception volontaire ; ne pas généraliser l'effet verre.
9. **Tirets cadratins (—) dans le texte UI** — préférer virgules, points, ou
   reformuler.
10. **Typographie SaaS générique** — la police système (`Segoe UI Variable
    Text` / `Segoe UI` / `system-ui`) est un choix délibéré (app Windows
    native), pas Inter/Geist/Space Grotesk par réflexe.
11. **Liseré coloré à gauche par défaut** — `.carte-fiche::before` n'est
    légitime que parce qu'il encode le vrai statut (retard/à jour/à venir),
    pas une décoration gratuite. Ne pas ajouter ce pattern ailleurs sans
    justification équivalente.
12. **Faux témoignages/avis/statistiques** — n'existent pas dans ce projet
    (pas de page marketing) ; ne jamais en inventer si un jour une vitrine est
    ajoutée.
13. **Bento grids génériques** — n'utiliser une grille bento que si la
    hiérarchie de l'information en bénéficie vraiment.
14. **Faux terminaux décoratifs** — sans objet ici (pas de produit dev-tool).
15. **Copywriting "Ce n'est pas X, c'est Y"** — le texte UI reste concret et
    factuel (français simple, pas de slogan).
16. **Listes à coche verte par défaut** — utiliser une coche seulement quand
    on représente une vraie validation/complétion, pas comme puce générique.
17. **Trois tarifs par défaut** — sans objet (app locale gratuite, pas de
    pricing).
18. **Pas de démonstration réelle du produit** — préférer montrer l'app
    elle-même (captures, aperçus) plutôt que des cartes marketing abstraites.
19. **Même rayon d'angle partout** — système de rayons délibéré déjà en place
    (`--rayon-sm` boutons/inputs, `--rayon` cartes, `--rayon-lg` modales,
    `--rayon-pilule` badges/pastilles) — le conserver, ne pas uniformiser.
20. **Esthétique violet-noir par défaut** — la palette du projet est
    indigo/ambre sur fond clair ou sombre neutre, pas noir+violet néon.
21. **États de chargement manquants** — prévoir un état "Chargement…" explicite
    pour tout contenu asynchrone (déjà la convention dans les vues
    existantes), jamais un écran vide sans explication.
22. **Orbes radiaux décoratifs** — le halo radial très subtil derrière le body
    (`--corps-lueur`) est volontaire et discret ; ne pas le remplacer par des
    cercles flous colorés au hasard.
23. **Fonds à pois/grille** — ne pas ajouter de dot-grid pour faire
    "technique".
24. **Icônes sparkle/étoile génériques** — éviter comme symbole générique de
    "magie"/premium/IA. Si un badge doit représenter un accomplissement
    d'exception, préférer un symbole spécifique (médaille, trophée) à une
    étoile scintillante générique.
25. **Flèches animées** — pas de flèche qui rebondit juste pour attirer
    l'œil vers un CTA.
26. **Conditions d'utilisation absentes** — sans objet pour une app locale
    sans compte ni service distant.
27. **Politique de confidentialité absente** — sans objet : EbbinghApp ne
    collecte ni ne transmet aucune donnée (tout reste dans la base SQLite
    locale de l'utilisateur). Le mentionner explicitement si une doc utilisateur
    est ajoutée un jour, plutôt que d'ajouter une politique inventée.
28. **Animations hover excessives** — les cartes translatent légèrement au
    survol (`translateY(-1px/-2px)`), rien de plus (pas de scale/glow/rotate
    combinés). Garder cette sobriété.
29. **Couleurs néon** — pas de violet/cyan/rose électrique. Les couleurs de
    thème sombre sont éclaircies pour le contraste, pas rendues fluo.
30. **Palette pastel générique** — la palette du projet (indigo/ambre +
    rouge/orange/vert de statut) est délibérée, ne pas la diluer vers un
    dégradé pastel violet-rose-bleu-jaune-vert générique.

### Avant d'implémenter une vue

1. Comprendre à quoi sert cette vue précise dans le contexte de la révision
   espacée (pas juste "une liste" ou "un formulaire" générique).
2. Réutiliser les tokens et composants existants (`styles.css` :root, les
   composants d'icônes, `StatusBadge`, `.btn-*`, etc.) plutôt qu'en inventer
   de nouveaux par vue.
3. Décider ce qui est réellement important à afficher avant de composer la
   mise en page.
4. N'ajouter une décoration que si elle sert l'identité (courbe de l'oubli,
   progression, statuts de révision).
5. Préférer le contenu réel (une vraie fiche, une vraie note) à du contenu de
   remplissage marketing.

### Contenu

Ne jamais inventer témoignages, utilisateurs, statistiques d'usage, avis, ou
capacités produit non implémentées. Le texte UI est en français, spécifique à
ce que fait réellement l'app à cet endroit précis — pas de formules vagues
type "Boostez votre productivité" ou "Tout ce dont vous avez besoin".
