# LYRICA 2.0 build status

## Batch 1: Foundation and premium interface (in progress)
Done
- Existing React/TypeScript app, project create/open/rename/delete and IndexedDB saving
- Design tokens and amber/violet/cyan theme (`src/theme.css`)
- Web icon and loading screen
- Project format version and first unit tests (`npm test`, not yet in CI)

Remaining
- Wordmark, Android launcher icon and native splash
- Project duplicate, restore, sorting, richer cards
- Settings, mobile navigation
- Tailwind, project validation and migrations

## Known issues
- Editing lyrics resets manual word timings
- Waveform is missing after reopening a project

## Next
Split `src/App.tsx` into components, finish Batch 1, then Batch 2.

## Decision
Extend the existing app; move to a monorepo only when the backend is added.
