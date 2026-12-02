## What and why

## Checklist

- [ ] Every new screen and tab declares its permission key (`RequirePermission` / tab definition)
- [ ] Writes that create records go through the offline queue with an Idempotency-Key; payloads hold ids and statuses only
- [ ] Every user-visible string goes through i18n in all languages (`npm run i18n:check`)
- [ ] Colours, spacing, radii and type come from theme tokens via `makeStyles` (no inline magic values)
- [ ] Touchables have an accessibility role and label and a 44pt minimum target
- [ ] Checked at 360 dp width, on a tablet, at font scale 1.3, in dark mode and in Arabic (RTL)
- [ ] Tests added or updated in the feature's `__tests__/`
- [ ] `npm run check` passes locally
- [ ] Screenshots for UI changes
