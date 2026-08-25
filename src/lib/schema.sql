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

CREATE TABLE IF NOT EXISTS flashcards (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  fiche_id  INTEGER NOT NULL REFERENCES fiches(id) ON DELETE CASCADE,
  question  TEXT    NOT NULL,
  reponse   TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS historique_revisions (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  fiche_id  INTEGER NOT NULL REFERENCES fiches(id) ON DELETE CASCADE,
  date      TEXT    NOT NULL,
  difficulte TEXT   NOT NULL CHECK (difficulte IN ('facile', 'moyen', 'dur'))
);

CREATE INDEX IF NOT EXISTS idx_fiches_prochaine_revision ON fiches(prochaine_revision);
CREATE INDEX IF NOT EXISTS idx_flashcards_fiche_id ON flashcards(fiche_id);
CREATE INDEX IF NOT EXISTS idx_historique_fiche_id ON historique_revisions(fiche_id);
