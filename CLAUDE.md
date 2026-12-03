# school-app

Read `../school-backend/docs/project-context.md` first (clone `school-backend` next to this repo), or on GitHub:
https://github.com/hackmack4772/school-backend/blob/feat/people-module/docs/project-context.md
Then this repo's `README.md` (folder standard, how to add a screen or tab).

## Rules for any AI assistant working here

- Work on branch `feat/people-module`. Do not create, switch or delete branches unless the owner asks.
- Run `npm run check` before every push; never push half-built work.
- Commit messages: plain imperative subject and short bullets. No AI or co-author trailers.
- Simple code, few files, one-line comments. Follow this repo's README folder standard.
- Never commit `.env`. Never change the `mr-*` repositories for this project.
- Do not create temporary git worktrees linked to `node_modules`.
- When you finish a piece of work, update sections 5 and 6 of the project context page.- App specifics: every screen and tab declares its permission key; writes that create records go through the offline outbox with an Idempotency-Key; every string in en, hi and ur (`npm run i18n:check`); if `tsconfig.json` shows as changed, run `git checkout -- tsconfig.json`.
