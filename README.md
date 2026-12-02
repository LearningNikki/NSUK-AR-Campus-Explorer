# NSUK Campus Explorer

A responsive campus exploration web application for Nasarawa State University, Keffi. This branch provides an installable Progressive Web App (PWA) and a web frontend that can be packaged for Android using Capacitor.

## Implemented in this branch
- Local explorer profile using name and email (saved on the current device).
- Interactive OpenStreetMap map with permission-based device geolocation.
- Locally saved campus map points and Google Maps directions for entered coordinates.
- Faculty directory interface.
- Challenge and points system with local progress storage.
- Responsive desktop and mobile layouts.
- PWA manifest, app icon and Capacitor Android configuration.
- Automated production-build check through GitHub Actions.

## Data integrity and academic accuracy
This starter release does **not** invent NSUK building coordinates, faculty histories, official building photographs, or quiz answers. The map initially opens at a broad Keffi town-level view, not a claimed NSUK landmark location. Add campus pins only after checking their coordinates against an on-site GPS reading or an authoritative NSUK source.

The faculty names currently shown are a provisional directory structure. Confirm the current official faculty list and each faculty's official name with NSUK before final submission. Replace pending descriptions with properly sourced content and real campus photographs.

## Run locally
Requires Node.js 20 or later.
```bash
npm install
npm run dev
```

## Production build
```bash
npm run build
npm run preview
```

## Package for Android
Requires Android Studio and a configured Android SDK.
```bash
npm install
npx cap add android
npm run cap:sync
npm run cap:open:android
```
In Android Studio, test on a physical device, set the final launcher icon, check location permissions, and create a signed APK or AAB for release.

## Technology
React, Vite, Leaflet, OpenStreetMap, Capacitor and browser localStorage.

## Known limitations before defense/release
- The local profile is not secure server-side authentication. It is a device-local demo profile; data does not sync between devices and can be lost when browser data is cleared.
- OpenStreetMap tiles require internet access. Device GPS requires user permission and HTTPS or the native Android app.
- The faculty directory is provisional pending official NSUK verification.
- Accurate campus points, building descriptions, history, images and factual quizzes remain to be supplied from reliable sources.
- A production Android APK has not yet been built or device-tested by this repository workflow.
