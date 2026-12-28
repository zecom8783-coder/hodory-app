# Hodory Android wrapper

A thin WebView shell around the web app in the repo root. It adds what a browser tab cannot do on a phone: geolocation permission ordering, printing, saving files into التنزيلات, and opening external links.

- package: `com.zecom.hodory`
- current: versionName 1.0.2, versionCode 3 (`AndroidManifest.xml`)
- minSdk 23, targetSdk 34
- signed with the same key as 1.0.0 and 1.0.1, so each build installs over the last

## Build

```
./build.sh ../hodory-1.0.3.apk
```

Needs JDK 17 and Android build-tools 34.0.0 + platforms;android-34 at `$HOME/jdk17` and `$HOME/android-sdk` (override with `JAVA_HOME` / `ANDROID_HOME`). The script compiles the resource set with aapt2, compiles the Java, dexes with d8, links, aligns and signs.

The keystore is **not** in this repo. Put it at `keys/hodory-release.jks` with the password in `keys/pass.txt` (alias `hodory`), or set `HODORY_KEY_PASS`. The key is stored in the owner's vault as `Hodory web APK signing key (com.zecom.hodory)` and also as `Hodory Android signing keys (base64 tar.gz)`. A build signed with any other key will not install over an existing one.

## Publishing a build

1. Build the APK.
2. Upload it to the repo root as `hodory-<version>.apk` on `main`.
3. GitHub Pages serves it at `https://zecom8783-coder.github.io/hodory-app/hodory-<version>.apk` about a minute after the commit.
4. Download it back and compare the sha256 with the local file before telling anyone it is live.

The web files in the repo root are what the wrapper loads (`https://zecom8783-coder.github.io/hodory-app/`), so a web fix ships without a new APK. Bump the service worker cache name in `sw.js` and the `?v=` on the CSS/JS links in `index.html` on every deploy, or phones keep the old modules for a session.

## The JavaScript bridge

`MainActivity.Bridge` is exposed as `window.HodoryAndroid`:

| method | what it does |
| --- | --- |
| `openUrl(url)` | opens a link in the phone's browser |
| `printPage()` | Android print service for the current page |
| `saveFile(name, mime, base64)` | writes into التنزيلات (MediaStore on API 29+, the Downloads dir below), returns `"ok"` or a path on success, `"err:..."` on failure |

The page checks each method before calling it and shows a plain Arabic message when the installed build does not have it, so an older APK never shows a dead button. The wrapper also reloads the page after the location permission answer and fires `hodory-resume` when the app returns to the foreground.

## Not verified on a real phone

- that the MediaStore write lands in التنزيلات as a file the owner can open
- the order of the location dialog on first launch
- that the page keeps its state when backgrounded and resumed
