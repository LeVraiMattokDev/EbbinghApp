import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Ne tester que les sources du projet : sans cette restriction, vitest ramasse aussi
    // les copies du dépôt qui peuvent traîner dans des dossiers de travail temporaires
    // (worktrees d'outils, sauvegardes), dont le module natif better-sqlite3 n'est pas
    // compilé pour la bonne ABI — d'où des échecs sans rapport avec le code du projet.
    include: ['src/**/*.test.ts']
  }
})
