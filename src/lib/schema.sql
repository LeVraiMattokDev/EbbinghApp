-- Schéma SQLite pour EbbinghApp
-- Exécuté au premier lancement (CREATE TABLE IF NOT EXISTS -> idempotent).

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS fiches (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  titre               TEXT    NOT NULL,
  cours               TEXT    NOT NULL DEFAULT '',
  pages               TEXT    NOT NULL DEFAULT '',
  resume              TEXT    NOT NULL DEFAULT '',
  date_creation       TEXT    NOT NULL,
  prochaine_revision  TEXT    NOT NULL,
  intervalle_actuel   INTEGER NOT NULL DEFAULT 0,
  nb_revisions        INTEGER NOT NULL DEFAULT 0
);

-- Chaque flashcard a son propre cycle de répétition espacée (indépendant des
-- autres cartes de la même fiche) : voir enregistrerRevisionCarte() dans db.ts.
CREATE TABLE IF NOT EXISTS flashcards (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  fiche_id            INTEGER NOT NULL REFERENCES fiches(id) ON DELETE CASCADE,
  question            TEXT    NOT NULL,
  reponse             TEXT    NOT NULL,
  intervalle_actuel   INTEGER NOT NULL DEFAULT 0,
  prochaine_revision  TEXT    NOT NULL DEFAULT '',
  nb_revisions        INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS historique_revisions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  fiche_id     INTEGER NOT NULL REFERENCES fiches(id) ON DELETE CASCADE,
  -- NULL = révision de la fiche entière (fiche sans flashcards) ; sinon révision d'une carte précise.
  flashcard_id INTEGER REFERENCES flashcards(id) ON DELETE CASCADE,
  date         TEXT    NOT NULL,
  difficulte   TEXT    NOT NULL CHECK (difficulte IN ('facile', 'moyen', 'dur'))
);

CREATE TABLE IF NOT EXISTS pieces_jointes (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  fiche_id       INTEGER NOT NULL REFERENCES fiches(id) ON DELETE CASCADE,
  nom_original   TEXT    NOT NULL,
  nom_stocke     TEXT    NOT NULL,
  type_mime      TEXT    NOT NULL DEFAULT '',
  taille_octets  INTEGER NOT NULL DEFAULT 0,
  date_ajout     TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS notes (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  fiche_id           INTEGER REFERENCES fiches(id) ON DELETE CASCADE,
  titre              TEXT    NOT NULL,
  contenu            TEXT    NOT NULL DEFAULT '',
  date_creation      TEXT    NOT NULL,
  date_modification  TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS evenements (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  fiche_id          INTEGER REFERENCES fiches(id) ON DELETE CASCADE,
  titre             TEXT    NOT NULL,
  description       TEXT    NOT NULL DEFAULT '',
  date_debut        TEXT    NOT NULL,
  date_fin          TEXT,
  toute_la_journee  INTEGER NOT NULL DEFAULT 1
);

-- Ligne unique (id = 1) : progression de gamification de l'utilisateur.
CREATE TABLE IF NOT EXISTS profil (
  id                 INTEGER PRIMARY KEY CHECK (id = 1),
  xp                 INTEGER NOT NULL DEFAULT 0,
  niveau             INTEGER NOT NULL DEFAULT 1,
  serie_actuelle     INTEGER NOT NULL DEFAULT 0,
  meilleure_serie    INTEGER NOT NULL DEFAULT 0,
  derniere_activite  TEXT
);
INSERT OR IGNORE INTO profil (id, xp, niveau, serie_actuelle, meilleure_serie, derniere_activite)
  VALUES (1, 0, 1, 0, 0, NULL);

CREATE INDEX IF NOT EXISTS idx_fiches_prochaine_revision ON fiches(prochaine_revision);
CREATE INDEX IF NOT EXISTS idx_flashcards_fiche_id ON flashcards(fiche_id);
CREATE INDEX IF NOT EXISTS idx_historique_fiche_id ON historique_revisions(fiche_id);
CREATE INDEX IF NOT EXISTS idx_pieces_jointes_fiche_id ON pieces_jointes(fiche_id);
CREATE INDEX IF NOT EXISTS idx_notes_fiche_id ON notes(fiche_id);
CREATE INDEX IF NOT EXISTS idx_evenements_date_debut ON evenements(date_debut);
