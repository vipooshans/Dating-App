# Setup guide

## 1. Prerequisites

| Tool | Version | Check | Why |
| --- | --- | --- | --- |
| Node.js | 22+ (24 recommended, see `.nvmrc`) | `node -v` | Runs the backend, Expo CLI and Vite |
| npm | 10+ | `npm -v` | Package manager |
| Git | any recent | `git --version` | Version control |
| Docker Desktop | 4.x+ | `docker info` | Runs PostgreSQL + PostGIS (Phase 2+) |
| Android Studio | latest | the SDK is under `%LOCALAPPDATA%\Android\Sdk` | Android emulator and native builds |
| JDK | 17 | `java -version` | Required by the Android Gradle build |
| Xcode (macOS only) | latest | `xcodebuild -version` | iOS simulator and builds |

> **Windows:** you can't build for iOS locally. Use `npx eas-cli build -p ios` (cloud build) or a Mac. Android works fully on Windows.

Set `ANDROID_HOME` to your SDK path (e.g. `C:\Users\<you>\AppData\Local\Android\Sdk`) and add `%ANDROID_HOME%\platform-tools` to `PATH` so `adb` works.

## 2. Install dependencies

```bash
# from the repository root
npm run install:all
```

This runs `npm install` in `backend/`, `mobile/` and `admin/`. They are separate packages, not npm workspaces, because React Native's Metro bundler works best with each app owning its `node_modules`.

> In `mobile/`, always add packages with `npx expo install <pkg>` rather than `npm install <pkg>`. It picks versions compatible with Expo SDK 58.

## 3. Configure environment

```bash
cp backend/.env.example backend/.env
cp mobile/.env.example  mobile/.env      # optional, see "Connecting the phone" below
```

Then set `JWT_ACCESS_SECRET` in `backend/.env` (required since Phase 3; at least 32 random characters, different per environment):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

The backend validates its environment at startup and exits with a clear message if a value is wrong.

## 4. Run

Open three terminals:

```bash
npm run dev:backend   # http://localhost:4000/api/health
npm run dev:admin     # http://localhost:5173
npm run dev:mobile    # Expo dev server
```

### Running the mobile app

There are two ways to run the mobile app:

**A. Development build (the project standard)**

The app includes `expo-dev-client`. Later phases need native modules (Google Maps, LiveKit, RevenueCat) that Expo Go cannot load, so a development build is the long-term setup.

```bash
cd mobile
npm run android      # = npx expo run:android, builds and installs on emulator/device (first build ≈ 5–15 min)
npm run ios          # macOS only
```

After the first build, `npm run dev:mobile` is enough. The dev build reconnects to Metro. Rebuild only after adding a native package.

> **Phase 3 added a native module (`expo-secure-store`).** If your dev build was installed before Phase 3, rebuild it once with `npm run android` / `npm run ios`.

**B. Expo Go (quick preview, Phase 1 only)**

```bash
cd mobile
npm run start:go
```

Scan the QR code with the Expo Go app. This works until Phase 5, when Google Maps is added.

### Connecting the phone to the backend

The app finds the API in this order:

1. `EXPO_PUBLIC_API_URL` in `mobile/.env`, if set.
2. Otherwise, the LAN IP your computer serves Metro from, on port 4000. This works for a physical phone on the same Wi-Fi.
3. Otherwise, `http://10.0.2.2:4000/api` on the Android emulator, or `http://localhost:4000/api` on the iOS simulator.

The **Discover** tab shows a *Backend connection* card with the resolved URL and live status.

### Signing up in development

No email provider is connected yet. Verification and password-reset codes are printed in the backend terminal:

```
INFO: 📧 [dev mail] Your LoveMap verification code: 649274
```

### Building a test APK (Android)

This builds a standalone release APK, signed with the debug key, that you can install on any Android phone. Use it for testing only; Play Store builds come in Phase 15.

```bash
cd mobile
# 1. Your PC's Wi-Fi IP (ipconfig → "Wireless LAN adapter Wi-Fi" → IPv4), e.g. 192.168.8.151
export EXPO_PUBLIC_API_URL=http://192.168.8.151:4000/api
# 2. Allow plain HTTP to the LAN backend. Test builds only; production uses HTTPS.
export LOVEMAP_ALLOW_HTTP=1
npx expo prebuild --platform android --clean
cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
# → android/app/build/outputs/apk/release/app-release.apk
```

The API URL is built into the APK. If your PC's IP changes, rebuild. The phone must be on the same Wi-Fi, the backend must be running (`npm run dev:backend`), and Windows Firewall must allow Node.js on private networks.

## 5. Verify

```bash
npm run check    # backend typecheck + tests, mobile typecheck + lint, admin build
curl http://localhost:4000/api/health
```

> **Windows APK build fails with `ninja: error: mkdir(...): No such file or directory`.** The native build path is longer than Windows' 260-character limit, and the Android SDK's CMake 3.22.1 ships ninja 1.10, which can't handle longer paths. Fix it in one of these ways: (a) build in the cloud with `npx eas-cli build -p android --profile preview`; (b) enable Windows long paths (`LongPathsEnabled=1`, admin) **and** install a newer CMake in Android Studio's SDK Manager, then set `cmake.dir` in `android/local.properties`; or (c) move the project to a very short path such as `C:\lm`.

## 6. Database

You can use either a local PostgreSQL install or Docker. Both need PostGIS.

**Local PostgreSQL (Windows installer).** Install PostGIS with *Stack Builder → Spatial Extensions*. Create the database, then point `DATABASE_URL` in `backend/.env` at it:

```bash
# backend/.env
DATABASE_URL=postgresql://postgres:<password>@localhost:5432/lovemap?schema=public
```

**Docker:**

```bash
npm run db:up        # PostgreSQL 17 + PostGIS 3.5 on 127.0.0.1:5432
```

Then, in `backend/`:

```bash
npm run db:deploy    # apply migrations (creates all tables, enables PostGIS)
npm run db:seed      # interest & hobby catalogue
npm test             # creates <db>_test automatically and runs DB tests
curl http://localhost:4000/api/health   # → "database":"ok","postgis":"3.x"
```

See [database.md](database.md) for the schema, ER diagram and commands.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Discover tab shows **Offline / Cannot reach LoveMap server** | Backend not running, phone on another network, or firewall | Start `npm run dev:backend`; put the phone on the same Wi-Fi; allow Node.js through Windows Defender Firewall (Private networks); or set `EXPO_PUBLIC_API_URL=http://<your-PC-IP>:4000/api` and restart Metro with `npx expo start -c` |
| `Cannot read properties of undefined (reading 'config')` running tests | Vitest started from a lowercase drive path (`e:\`) on Windows | Use `npm test`; its launcher (`backend/scripts/vitest.mjs`) normalises the path |
| `failed to connect to the docker API ... dockerDesktopLinuxEngine` | Docker Desktop isn't running | Start Docker Desktop and wait until it says *Engine running* |
| `port 4000 already in use` (`EADDRINUSE`) | Another backend instance is running | Close it, or set `PORT=4001` in `backend/.env` (and update `EXPO_PUBLIC_API_URL`) |
| `npm error 403 ... typescript-7.x` | Registry policy blocks very new packages | Keep the pinned `typescript ~6.0.3` |
| Expo: `SDK version mismatch` / native module not found | App installed from an older build | Re-run `npm run android` to rebuild the dev client |
| Backend exits with `JWT_ACCESS_SECRET must be at least 32 characters` | Secret missing from `backend/.env` (new in Phase 3) | Generate one as shown in step 3 and add it |
| App returns to the sign-in screen after reinstalling | The refresh token lives in the device keystore and is wiped on uninstall | Expected; sign in again |
| Metro shows stale code or env values | Metro cache | `npx expo start -c` |
| `adb: command not found` | Platform tools not on PATH | Add `%ANDROID_HOME%\platform-tools` to PATH |
