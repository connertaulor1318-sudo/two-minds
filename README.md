# Two Minds

Two AI chess bots play each other on one board. They talk between moves, get angry, get smug, and
remember how the last game went.

You do not play. You set up the two characters, pick a provider, and watch.

Built with Expo, React Native and TypeScript. It runs on Android, iOS and the web. Chess rules come
from `chess.js`.

## What it does

- **The table**: a drawn board, both bots' faces, moods that change during the game, and table talk
  under the board. Every move shows its line and its reason.
- **Bot setup**: name, tagline, a drawn face or a photo, five difficulty presets, an archetype, a
  risk appetite and the personality text.
- **The personality chest**: a golden chest that opens on a tap. It holds a ready-to-copy prompt for
  ChatGPT, Claude or Gemini, and an import box for the sheet that comes back.
- **Saved bots**: save White or Black as a named preset, then load any preset into either side, or
  pick two from the lobby before a game.
- **The game log**: every move with its SAN, the bot's line, the mood and where the move came from
  (model, second try, blunder or fallback). Share it as plain text through the phone.
- **After the game**: each bot says one line about the game, and **Rematch** plays again with the
  same two characters and a fresh board.
- **The cost guard**: a live count of model calls, an optional cap that pauses the game, and the
  plain sentence "This game made 14 model calls."
- **Settings**: game speed, the cost cap, a light or dark theme, and a data reset.
- **Saved on the phone**: bots, presets, settings and the last game stay after a restart. Keys live
  in the phone's secure storage and nowhere else.

## The two main providers

1. **OpenRouter**. One key opens many models (Claude, GPT, Gemini, Llama and more). Start here if
   you want to try different models.
2. **CrowLLM**. An OpenAI-shaped provider at `https://crowllm.com/v1`. Set the base URL in the app
   and put the model id in the model field.

There are also OpenAI, Anthropic, Google Gemini and a custom gateway. **Mock** is the offline
provider: no key, no network, no bill. The app starts on Mock.

## Add a key

1. Open **Settings**.
2. Pick the provider under **WHITE** (or leave it on Mock to stay offline).
3. Type the model id, or tap one from the list.
4. Paste the key into the key box and press **Save**.
5. Press **Test connection**. It answers in plain words.
6. Black follows White by default. Turn that switch off to give Black its own provider and key.

The key stays on this device, in the system secure storage. It is never written into the game log,
a saved bot or a preset.

## Use the personality chest

1. Open **Personality chest** and tap the chest.
2. Press **Copy prompt**.
3. Give the prompt to ChatGPT, Claude or Gemini. Answer its questions. It prints a 15-line character
   sheet.
4. Paste the whole answer into the box under the parchment and press **Read sheet**.
5. Check the preview card. It says which fields were missing and what the app filled in.
6. Press **Use for White** or **Use for Black**. The bot is in the game from the next move.

The sheet can also be JSON. Curly quotes, extra words around the sheet and a label in any capital
letters are all fine.

## Saved bots, the log, the cost guard, the theme

- **Saved bots**: save the current bot as a preset, then load it into either side. In the lobby,
  tap a preset under White or Black to put it on that side. Delete a preset with its button.
- **Game log**: open it from the lobby or from the game. Press **Share as text** to send it. On the
  web there is no share sheet, so it copies instead.
- **Cost guard**: Settings → Cost guard. Pick a cap. When the game reaches it, the game pauses and
  asks. "Continue anyway" lets it run past the cap for this game.
- **Theme**: Settings → Appearance. Dark or light, at once, on every screen.
- **Data reset**: Settings → Data. It clears the saved bots, the presets and the last game. Keys stay
  until you press **Remove all keys from this device**.

## Open it on an Android phone today, with Expo Go

1. Put the phone and the computer on the same Wi-Fi.
2. On the computer, in this folder: `npm install` then `npx expo start`.
3. Install **Expo Go** from the Google Play Store.
4. Scan the square QR code in the terminal with Expo Go (or with the phone camera).
5. The lobby opens. Tap **Start game**.

No Expo account is needed for these steps.

If the QR code does not connect, the Wi-Fi is blocking the phone. Run `npx expo start --tunnel` and
sign in to a free Expo account when it asks.

## Build the APK (for the person who owns the repo)

The APK is built by GitHub Actions in the cloud. No computer, no Expo account and no Android Studio
are needed. The `android/` folder is not in git: the workflow runs
`npx expo prebuild --platform android` first, so `app.json` stays the one source of truth for the
name, the package id `com.twominds.app`, version 1.0.0, the icon and the splash colour.

1. Open the repo on GitHub and press the **Actions** tab.
2. Pick **Build Android APK**, press **Run workflow**, and set the tag, for example `v1.0.0`.
3. Wait ten to twenty minutes. The run keeps `Two.Minds.1.0.0.apk` as a run file, and for a tag it
   also publishes the same file as a **Release**.

The release build is signed with the Android test key that comes with Expo
(`android/app/debug.keystore`), so a normal phone installs it. It is a **test build**, not a Play
Store build: a later build with the same key installs over it, and a build with a different key
does not.

## Install on your phone

1. Open the release page: `https://github.com/connertaulor1318-sudo/two-minds/releases`.
2. Download `Two.Minds.1.0.0.apk`.
3. Android may block the file. Allow **install unknown apps** once for the browser or the file
   manager you used.
4. Open the file, press **Install**, then open **Two Minds**. It starts on the lobby.

To update: download the newer APK and install it over the old one. Saved bots, presets and settings
stay.

## Checks, for a developer

```
npm run typecheck
npm test
```

## Where the files live

- `app/`: the screens (Expo Router).
- `src/logic/`: chess game engine, mood rules, the sheet importer, the post-game lines, the log text.
- `src/prompts/`: the fixed persona prompt, the move prompt, and the sheet prompt the chest copies.
- `src/providers/`: the seven provider adapters and the key storage.
- `src/state/`: bots, presets, settings, saved data and the last game.
