# LYRICA — Creative Studio

**FEEL THE MUSIC. SEE EVERY WORD.**

This is a functional local-first application foundation for Web and Android (Capacitor), not a claim that every feature in the full master specification is complete.

## Implemented in this release
- Responsive dashboard and project workspace.
- Project create/open/rename/delete with IndexedDB persistence (including imported audio blobs).
- Audio import, browser decoding, playback, waveform visualization and approximate energy/tempo analysis.
- Lyrics editor that creates editable per-word timing points.
- Manual per-word start/end timing controls, playback seeking, undo/redo for timing edits.
- Live lyric preview with 16:9, 9:16 and 1:1 canvas layouts and configurable colors.
- Local video rendering/export using Canvas + MediaRecorder to **WebM** with audio.
- GitHub Actions web build workflow.

## Not yet implemented (do not treat as available)
- AI vocal recognition or AI-generated timestamps. Timing initialization is evenly distributed and must be manually corrected.
- Syllable alignment, overlapping vocal lanes, vocal isolation and true beat tracking.
- MP4/H.264 export. This build exports WebM only; browser/device support varies.
- Advanced multi-track editing, trimming/fades/volume automation, keyframes, motion presets, font library, cloud sync/authentication and full undo/redo history.
- Automated Android APK pipeline and on-device validation.

These are substantial engineering features and need separate implementation and device/browser validation. No fake AI or MP4 export is presented as complete.

## Web development
Requires Node.js 20+.
```bash
npm install
npm run dev
npm run build
npm run preview
```

## Android setup
Install Android Studio and the Android SDK on a computer, then:
```bash
npm install
npx cap add android
npm run build
npx cap sync android
npx cap open android
```
Build/sign the Android app from Android Studio. The repository includes Capacitor configuration, but the generated `android/` project is not checked in.

## Storage and privacy
Projects are stored in the browser's IndexedDB on the current device/browser profile. Clearing browser site data can erase local projects; export/back up important source audio and project data. This release does not upload media to a server.

## Export notes
Export is WebM using the browser MediaRecorder API. Use a current Chromium browser. Large/high-resolution/60 FPS exports can require substantial memory and processing power. Keep the app visible while rendering. If the browser lacks canvas capture or MediaRecorder support, export reports an error instead of claiming success.
