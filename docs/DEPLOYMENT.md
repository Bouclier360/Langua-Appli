# Deployment

## API

See [REPLIT_SETUP.md](REPLIT_SETUP.md). A `services/api/Dockerfile` and
`docker-compose.yml` (PostgreSQL with pgvector) are provided for other hosts and local use.

## Mobile app (Expo EAS)

WebRTC (`react-native-webrtc`) is a native module: the app needs a **development build**
or a store build. It cannot run in Expo Go.

1. Create an Expo account and install the CLI: `npm i -g eas-cli`, then `eas login`.
2. In `apps/mobile/eas.json`, replace `https://YOUR-REPL.replit.app` with the API URL.
3. Add the app scheme and the URL to the API's trusted origins if you use a web client
   (`TRUSTED_ORIGINS`). The mobile scheme `lingualife://` is trusted by default.
4. Build:

```bash
cd apps/mobile && eas build --profile development --platform android
```

```bash
cd apps/mobile && eas build --profile development --platform ios
```

iOS device builds need an Apple Developer account (decision D10).

5. Install the build, then start the bundler with `pnpm dev:mobile`.

Bundle identifier / package: `ai.lingualife.app` (placeholder, decision D14).
