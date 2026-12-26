# LYRICA 2.0 build status

## Batch 1: Foundation and premium interface (in progress)
Done
- Existing React/TypeScript app, project create/open/rename/delete and IndexedDB saving
- Design tokens and amber/violet/cyan theme (`src/theme.css`)

Remaining
- Wordmark, Android launcher icon and native splash (web icon and loading screen done)
- Project duplicate, restore, sorting, richer cards
- Settings, mobile navigation
- Tailwind, versioned project schema, tests

## Known issues
- Editing lyrics resets manual word timings
- Waveform is missing after reopening a project

## Next
Finish Batch 1, then Batch 2 (media and editor foundation).

## Decision
Extend the existing app; move to a monorepo only when the backend is added.
