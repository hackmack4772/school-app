# school-app

Teacher and parent mobile app for the School Management SaaS. Expo (React Native, TypeScript strict) with
expo-router, React Query, Keycloak sign-in (authorization code + PKCE) and an offline outbox for writes.

## Quick start

> Running the whole platform (backend, web and this app) on one machine: follow
> [school-backend/docs/local-development.md](https://github.com/hackmack4772/school-backend/blob/main/docs/local-development.md).
> It covers the phone address, the Keycloak issuer setting and the demo sign-ins.

Prerequisites: Node 22 (`nvm use`), the Expo Go app or a development build on your phone, and the backend
running (`school-backend`: `docker compose up -d`, then `npm run migrate && npm run seed:dev && npm run dev:api`).

```bash
npm install
cp .env.example .env        # then edit the IP addresses, see below
npm start                   # scan the QR code with Expo Go / the dev build
```

**Phones cannot reach `localhost`.** `localhost` on a phone is the phone itself. Put your machine's LAN IP in
`.env` (Windows: `ipconfig`, macOS/Linux: `ip addr` / `ifconfig`), e.g. `http://192.168.1.20:3000` and
`http://192.168.1.20:8080/realms/school`. The phone and the machine must be on the same Wi-Fi. Android emulator
can use `10.0.2.2`; iOS simulator and web can use `localhost`. Restart with `npx expo start -c` after editing
`.env` (values are inlined at build time).

Sign in with a dev user from `school-backend/docker/keycloak/realm-school.json` (password `dev-password`).
For browser testing, run `npm run web` and open [Expo web](http://localhost:8082). The local browser uses
the API on port 3000 and Keycloak on port 8080. Sign in as `parent@greenfield.test` to open a child's timetable.
For an existing local Keycloak realm, add `http://localhost:8082/` to the `school-app` client's valid redirect
URIs and `http://localhost:8082` to its web origins. If your backend sets `CORS_ORIGINS`, include the same origin.

| Script                                  | Does                                                          |
| --------------------------------------- | ------------------------------------------------------------- |
| `npm start` / `android` / `ios` / `web` | dev server                                                    |
| `npm run check`                         | format:check + lint + typecheck + i18n:check + test (CI gate) |
| `npm run typecheck`                     | `tsc --noEmit`                                                |
| `npm run lint`                          | `expo lint` (eslint-config-expo + Prettier)                   |
| `npm run format`                        | Prettier write                                                |
| `npm run i18n:check`                    | fails when a key in `en.json` is missing in another language  |
| `npm test`                              | Jest (jest-expo + Testing Library)                            |
| `npm run doctor`                        | `expo-doctor`: SDK version alignment                          |

Add packages with `npx expo install <pkg>` so the version matches the Expo SDK.

## Builds, variants and environment

`app.config.ts` reads `APP_VARIANT` (`development` | `preview` | `production`); each variant has its own app
name, bundle id / package (`com.schoolplatform.app[.dev|.preview]`) and URL scheme (`schoolapp-dev`,
`schoolapp-preview`, `schoolapp`) so all three install side by side. The `eas.json` profiles set `APP_VARIANT`,
an EAS environment and an update channel of the same name.

**`EXPO_PUBLIC_*` in EAS builds:** `.env` is not uploaded. Create the variables per environment:

```bash
eas env:create --environment preview --name EXPO_PUBLIC_API_URL --value https://api.preview.example --visibility plaintext
eas env:create --environment preview --name EXPO_PUBLIC_OIDC_ISSUER --value https://id.preview.example/realms/school --visibility plaintext
eas env:create --environment preview --name EXPO_PUBLIC_OIDC_CLIENT_ID --value school-app --visibility plaintext
```

(repeat for `development` and `production`). These are public by nature (they ship inside the app); never put
secrets in `EXPO_PUBLIC_*`. A missing or invalid value stops the app at start-up with a message naming it
(`src/config/env.ts`).

**One-time EAS setup (not done yet: needs an Expo account):**

1. `npm i -g eas-cli && eas login`
2. `eas init` and copy the printed project id into `EAS_PROJECT_ID` (`.env` locally, and
   `eas env:create --name EAS_PROJECT_ID ...` for each environment). With it set, `app.config.ts` turns on
   OTA updates (`https://u.expo.dev/<id>`, `runtimeVersion` policy `fingerprint`) and push tokens work.
3. Add `schoolapp-dev://*` and `schoolapp-preview://*` to the Keycloak `school-app` client redirect URIs
   (only `schoolapp://*` and `exp://*` are registered today).
4. `eas build --profile development --platform android`

OTA: `eas update --channel preview --message "..."` reaches builds of the same channel and runtime fingerprint.

## Folder standard

```
app/                          expo-router routes only: thin files that pick a screen and its permission
  _layout.tsx                 providers, error boundary, toasts, signed-in / signed-out stacks
  (auth)/login.tsx            welcome + sign in (the only public route)
  (tabs)/_layout.tsx          bottom tabs chosen by role from /me permissions
  (tabs)/index|attendance|classes|messages|fees|calendar|more.tsx
  attendance/[sectionId].tsx  register for one section
src/config/env.ts             zod-checked EXPO_PUBLIC_* values
src/features/<feature>/
  api.ts                      HTTP calls and outbox writes for this feature
  hooks.ts                    React Query hooks and screen state
  components/                 pieces used only by this feature
  screens/                    full screens (rendered by app/ routes)
  __tests__/
src/shared/
  api/          fetch client (bearer, X-Request-Id, 20 s timeout, problem+json -> ApiError, 401 -> refresh once,
                then session expiry), React Query client (retry only network/5xx, max 2; offline aware),
                error -> translated message
  auth/         AuthProvider (Keycloak code + PKCE), session (tokens in SecureStore, refresh, person id)
  permissions/  useMe (cached for offline), current school/child, usePermission, <Can>, RequirePermission,
                permission keys, tab definitions per role
  offline/      outbox (persisted queue, Idempotency-Key, back-off, needs-attention, per-person owner),
                sync hook, OfflineBanner, NeedsAttentionList
  i18n/         i18next; one JSON per language, each top-level key is a namespace; Intl date/number format
  theme/        tokens (light + dark), ThemeProvider, makeStyles, brand colour hook
  ui/           Screen, AppText, Button, Card, ListItem, StatusChip, Banner, EmptyState, ErrorState, Loading,
                LoadingSkeleton, Sheet, ConfirmSheet, toast + ToastHost, AppErrorBoundary, useBreakpoint, haptics
  layout/       AppBar, ContextSwitcher (school / child), LanguageSwitcher, SignOutButton
  monitoring/   reportError(): the one place to plug in Sentry/GlitchTip
scripts/i18n-check.js
```

Features never import from other features; shared code goes in `src/shared/`.

## Rules

1. **Every screen and tab declares its permission key.** Routes wrap their screen in
   `<RequirePermission permission={P.x}>`; tabs declare `permission` in `src/shared/permissions/tabs.ts`.
   `null` means "any signed-in user with a role" and must be a deliberate choice.
2. **The backend enforces everything.** Hiding a tab or button is convenience, not security.
3. **All writes that create records go through the offline queue** (`outbox.enqueue`) with a `dedupeKey` for
   the logical record. The Idempotency-Key is created once when queued and reused on every retry. Keep payloads
   minimal (ids and statuses, no names or free text): the queue is stored unencrypted in AsyncStorage.
   Encrypting it with a key held in SecureStore is a planned later step.
4. **No inline magic values.** Colours, spacing, radii, type sizes come from `src/shared/theme/tokens.ts` via
   `makeStyles(t => ...)` or `useTheme()`. This keeps dark mode and brand colours working.
5. **Every user string goes through i18n** (`t('namespace:key')`) and exists in every language
   (`npm run i18n:check`). Dates and numbers use `formatDate` / `formatNumber` (Intl).
6. **Accessible and responsive by default:** touchables get a role and label, targets are at least 44 pt, no
   fixed heights on text, use `start`/`end` not `left`/`right`, check 360 dp, tablet, font scale 1.3, dark mode
   and Urdu.
7. Long lists use `FlatList`; images use `expo-image`.

## How it works

**Sign-in.** `AuthProvider` runs authorization code + PKCE against Keycloak in the system browser (no password
form in the app). Tokens are stored per field in SecureStore (web dev falls back to AsyncStorage). A 401
triggers one refresh; if that fails the session _expires_ (the welcome screen says so) without deleting
anything on the phone. Sign out asks what to do with unsent items: keep them or delete them.

**Offline outbox.** `outbox.enqueue()` saves the request to AsyncStorage and returns at once; the screen shows
"Saved on phone, will send when online" and a pending badge. The outbox flushes oldest first when NetInfo
reports online, when the app returns to the foreground and when a back-off timer (1 s, 2 s, 4 s ... 5 min)
ends. Network errors, timeouts, 401, 408, 429, 5xx and `idempotency-in-progress` are retried with the same
Idempotency-Key; the server returns the first answer for a repeat. Other 4xx move the item to **Needs
attention** (Home and More) with a retry/dismiss choice; a 409 is shown as a conflict to redo. Each item stores
the `sub` of the person who queued it and is only ever sent with that person's session; items of another user
stay untouched and a banner counts them.

**Roles and tabs.** `/me` returns organisations, schools and permission keys; organisation-wide keys are merged
into each school. A context with `attendance.section.mark` is a teacher (Home, Attendance, Classes, Messages,
Calendar, More); `people.child.read` or `fees.payment.pay_online` is a parent (Home, Fees, Messages, Calendar, More).
Neither shows "Not available for your role". Parents switch child in the app bar; teachers switch school when
they have more than one. `/me` is cached on the phone so the app opens offline.

**Languages.** English, Hindi, Urdu. Device language by default, choice saved. Urdu switches the layout to
right-to-left, which needs an app restart (the app offers it), and gets a taller line height (`typographyFor`).

## How to add a screen

1. Build it in the feature: `src/features/<feature>/screens/<Name>Screen.tsx` using `Screen` (or `FlatList`
   inside `<Screen scroll={false}>`), `makeStyles`, `useTranslation('<feature>')`.
2. Data: a fetch function in `api.ts`, a React Query hook in `hooks.ts`. Writes that create records use
   `outbox.enqueue({ method, path, body, dedupeKey, label })`.
3. Strings: add keys under the feature's namespace in `src/shared/i18n/locales/en.json`, `hi.json`, `ur.json`.
4. Route: add `app/<path>.tsx` that renders the screen inside `<RequirePermission permission={P.yourKey}>`
   (add the key to `src/shared/permissions/keys.ts` if new). Set its title in `app/_layout.tsx` with
   `<Stack.Screen name="<path>" options={{ title: t('<feature>:title') }} />` inside the signed-in group.
5. Test in `src/features/<feature>/__tests__/`, then `npm run check`.

## How to add a tab

1. Create `app/(tabs)/<name>.tsx` (route wrapped in `RequirePermission`).
2. Add the name to `TabName` and `ALL_TAB_NAMES`, and a `TabDef` (title key, Feather icon, permission key) to the
   role's list in `src/shared/permissions/tabs.ts`. The order in the list is the order on screen.
3. Add the title under `layout` in every locale file.
4. Extend `src/shared/permissions/__tests__/tabs.test.ts` with the new tab set.
