# Install guide

Play it in your browser right now: **https://code-sketches-cyan.vercel.app/cups/play/**

Or get the code (you need `git`, and Python 3 for the web app):

```sh
git clone https://github.com/ellemakesthings/cups.git
cd cups
```

## 1. The web app (phone or computer)

`browser/` is a folder of web files. There's nothing to build.

**On your phone (recommended):** drag the `browser` folder onto **app.netlify.com/drop** to get a link. Open it in Safari, then tap Share ▸ **Add to Home Screen**. It opens full screen with the Cups icon and works offline after the first visit.

**On your computer:**

```sh
cd browser
python3 -m http.server 8000
```

Then open **http://localhost:8000** in Chrome.

| Add to the address | Does |
| --- | --- |
| `?demo=1` | Fills six weeks of sample coffee. **It replaces anything logged in that browser** |
| `?friends=demo#/friends` | Shows the Friends tab with sample friends |

The camera button needs `https` (a hosted link) or `localhost`.

## 2. Switch on friends (Supabase, about 5 minutes)

1. Sign up at **supabase.com** (free) ▸ **New project**, named Cups. Save the database password in your password manager.
2. Open **SQL Editor ▸ New query**, paste in `supabase/schema.sql`, and click **Run**.
3. Go to **Authentication ▸ Emails ▸ Magic Link** and add this line to the email body, so sign-in emails include the 6-digit code:
   ```
   Your Cups code: {{ .Token }}
   ```
4. Go to **Settings ▸ API** and copy the **Project URL** and the **anon public** key into `browser/config.js`:
   ```js
   window.CUPS_SUPABASE = { url: 'https://xxxx.supabase.co', anonKey: 'eyJ…' };
   ```
   The anon key is meant to be public; the privacy rules in the schema decide who sees what. **Never** put the `service_role` key in the app.
5. Re-upload the `browser` folder (for the app), and see step 3 below (for the widget).

Supabase's built-in email sends a few sign-in emails an hour, which is plenty for a handful of friends. A bigger group needs an email service connected under Authentication ▸ Emails ▸ SMTP.

## 3. The iPhone app and widget

You need a Mac with Xcode 16 or newer, `xcodegen` (`brew install xcodegen`), and an iPhone on iOS 17 or newer.

1. **Keep the clone out of iCloud.** Code signing breaks inside an iCloud-synced folder (Desktop or Documents with iCloud Drive on), so clone somewhere like `~/Developer`. Then, from the repo:
   ```sh
   cd ios
   ./sync-web.sh            # copies ../browser into the app; run again after any web change
   xcodegen generate && open Cups.xcodeproj
   ```
2. If friends are on, `sync-web.sh` already copied your URL and anon key from `browser/config.js` into the app.
3. In Xcode, pick your team under **Signing & Capabilities** for both **Cups** and **CupsWidget**. If a bundle ID is taken, change `com.ellejansick.cups`, and change the widget's ID to match it plus `.widget`.
4. Plug in the iPhone, choose it as the destination, and press **⌘R**. The first time, trust the developer app in **Settings ▸ General ▸ VPN & Device Management**.
5. **Add the widget:** long-press the home screen ▸ **+** ▸ Cups ▸ choose a size. Then long-press the widget ▸ **Edit Widget** and paste your **widget key** from Cups ▸ Friends. Type `demo` to see sample data.

With a free Apple account, the app stops opening after 7 days; plug in and press ⌘R to renew it. The widget reads from Supabase over the internet, so it doesn't need the paid account's App Groups.

**Updating the web app inside the iPhone app:** change `browser/`, run `./sync-web.sh` in `ios/`, then rebuild.

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Friends says "Almost ready" | `config.js` (web) or `Config.swift` (iPhone) still has empty values. See step 2 |
| No sign-in email | Check spam. The built-in email is rate-limited; wait a few minutes |
| The email has a link but no code | Step 2.3: add `{{ .Token }}` to the Magic Link template |
| Widget says "Add your key" | Paste the widget key from Cups ▸ Friends (or `demo`) |
| Remove background is slow the first time | It downloads the cutter once (about 40 MB); after that it takes a few seconds |
| No stamp sound | Check the mute button on Today and the phone's silent switch |
