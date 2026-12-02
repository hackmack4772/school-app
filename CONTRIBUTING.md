# Contributing

## Branches

Branch from `main` and open a pull request; never push to `main` directly.

| Prefix   | For                              | Example                     |
| -------- | -------------------------------- | --------------------------- |
| `feat/`  | a new screen or behaviour        | `feat/parent-fees-list`     |
| `fix/`   | a bug fix                        | `fix/register-double-save`  |
| `chore/` | tooling, dependencies, docs only | `chore/upgrade-expo-sdk-59` |

## Commits

- Plain imperative subject, at most 72 characters: `Add fees list for parents`, not `Added fees` or `feat: fees`.
- Optional body with short bullets explaining why.
- No AI or co-author trailers (`Co-Authored-By`, "Generated with ...").

## Before you push

```bash
npm run check   # format, lint, typecheck, translations, tests
```

Fix formatting with `npm run format`. CI runs the same command plus `expo-doctor` and a bundle build.

## Rules

Read the "Rules" section of the README; reviewers check every item on the pull request template.
