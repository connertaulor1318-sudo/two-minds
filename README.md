# Two Minds

Two AI chess minds play each other on one board. Each one is written by the player, with its own
name, voice, risk and difficulty. They talk between moves, get emotional, and sometimes misplay
because of it.

You do not play both sides. You create the two minds, put them on White and Black, and watch. In
Step mode you can also play a move by hand on the board.

Built with Expo, React Native and TypeScript. It runs on Android, iOS, the web and Windows desktop.
Chess rules come from `chess.js`.

## What it does

- **The Table**: the two minds face each other. Tap a side to change it, then start the game.
- **The board**: chess.com-style colours (`#F0D9B5` light, `#B58863` dark) and the open cburnett
  piece set, with clear legal-move dots, capture rings, last-move tint, check glow and coordinates.
  Tap a piece to see its moves, or drag and tap to move in Step mode.
- **Minds**: your library. Every mind is made by you: name, tagline, monogram or photo, difficulty,
  risk, voice, catchphrases and reactions. There are no built-in characters.
- **The Chest**: a ready-to-copy prompt for ChatGPT, Claude or Gemini that writes a mind sheet, and
  a box to paste the sheet back. The app sends nothing to any AI service for this.
- **Step mode**: pause the auto game and play the highlighted side's move by hand, or step one bot
  move at a time.
- **The game log**: every move with its SAN, each mind's line, the mood and where the move came from
  (model, second try, blunder, fallback or played by hand). Share it as plain text.
- **After the game**: each mind says one line, and **Rematch** plays again with the same pair.
- **The cost guard**: a live count of model calls, an optional cap that pauses the game, and the
  plain sentence "This game made 14 model calls."
- **Settings**: theme (Dark, Light, System), speed, cost cap, provider and key for each side, data
  reset. Keys live in the phone's secure storage and nowhere else.
- **Model picker**: one picker lists the current models from each provider, grouped by company.
  It has search, a company filter, a cache, a refresh button and keyboard support. It works in
  Settings, the persona editor and the AI helpers.

## Providers

1. **OpenRouter**. One key opens many models (Claude, GPT, Gemini, Llama and more).
2. **CrowLLM**. An OpenAI-shaped provider at `https://crowllm.com/v1`.
3. OpenAI, Anthropic, Google Gemini, and a custom OpenAI-shaped gateway.
4. **Mock**: the offline provider. No key, no network, no bill. New minds use Mock until you change
   it.

Model lists are not hardcoded. The picker fetches the current list from the provider and groups
models by the company that made them. Results stay cached per provider and key or base URL. The
picker shows when the list was last updated and has a refresh button. If a custom endpoint cannot
be fetched, the picker shows the error and lets you add a model id by hand.

No scraping, no automation of any chess site. The app only plays its own local board with the
provider you choose.

## Add a key

1. Open **Settings → White mind** (or **Black mind**).
2. Pick the provider. For a custom endpoint, enter the base URL first.
3. Paste the key into the key box and press **Save key**.
4. Open the model picker. It loads the current models from the provider. Search, filter by company
   and choose a model, or press refresh. If a custom list fails, add a model id by hand.
5. Press **Test connection**. It answers in plain words.

Keys stay on this device in the system secure storage. They are never written into the game log or
a saved mind, and this app never shows a key again after you save it. On the web target keys sit in
this browser's local storage, and Settings says so.

## The Duality theme

- Dark is the default; Light and System are in Settings. Every screen reads one token file
  (`src/design/tokens.ts`) for colour, spacing, radii and type scale.
- Board colours: light `#F0D9B5`, dark `#B58863`, last move and selection in yellow, legal moves as
  dark dots and capture rings, check as a red glow.
- Motion: pieces slide, captures shrink and fade, legal dots and capture rings fade in, thinking
  dots breathe, sheets slide up, dialogs fade in, screens slide between. The phone's "reduce
  motion" setting turns all of it off (the thinking dots hold still instead of pulsing).

## Build the APK (for the person who owns the repo)

GitHub Actions builds the release APK from a clean checkout. No EAS and no Expo account are needed.

1. Open the repo → **Actions** → **Build Android APK** → **Run workflow**.
2. Leave the tag as `v3.6.3` (or type another tag) and run it.
3. When it is green, the release appears under **Releases**. The APK is attached as
   `Two.Minds.3.6.3.apk`.

The workflow runs `npm ci`, `npx tsc --noEmit`, `npx jest`, `npx expo prebuild --platform android
--clean`, then `./gradlew assembleRelease`, and uploads the APK as a run artifact.

## Build the Windows installer (for the person who owns the repo)

GitHub Actions also builds the Windows installer from a clean checkout.

1. Open the repo → **Actions** → **Build Windows Desktop Installer** → **Run workflow**.
2. Leave the tag as `v3.6.3` (or type another tag) and run it.
3. When it is green, the release gets `Two.Minds.3.6.3.Setup.exe` and its `.sha256` checksum file.

## Install on your phone

1. On your Android phone, open the release page:
   `https://github.com/connertaulor1318-sudo/two-minds/releases`.
2. Under the newest release (v3.6.3), tap **Two.Minds.3.6.3.apk** to download it.
3. Open the downloaded file. If Android asks, allow **Install unknown apps** for your browser or
   file manager, then tap **Install**.
4. If Play Protect shows a warning, it is because this is a test build signed with the Android
   debug key. Tap **More details** → **Install anyway**.
5. Open **Two Minds**. On first run it asks you to create the White mind and the Black mind.
6. Both minds play offline on the Mock provider at once. To use a real model, add your own key in
   **Settings → White mind**.

The app needs no account and no network for the Mock provider.

## Open it on a computer

1. `npm install`
2. `npx expo start` (or `npx expo start --web` for the browser)
3. Scan the QR code with Expo Go, or press `w` for the web.

On Windows you can also download the installer from the newest release.

## Checks

- `npm run typecheck` runs `tsc --noEmit`.
- `npm test` runs the Jest suites: engine, rules, prompts, keys, storage, migration, board movement
  tracking, minds library and more.

## Credits

- Chess pieces: **cburnett** set by Colin M. L. Burnett, CC BY-SA 3.0 / GPLv2+. Source:
  https://github.com/lichess-org/lila/tree/master/public/piece/cburnett
- Chess rules: `chess.js`.
