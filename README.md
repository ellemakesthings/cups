# 004 · Cups

*Every cup gets a stamp.*

Cups is a coffee log that feels like a café loyalty card. Each cup you drink becomes a little cut-out sticker on today's stamp card. Fill a card and it gets a FULL CARD stamp; the month turns into a punch card; your friends' cups show up next to yours; and a widget keeps today on your home screen.

![Cups: a full card, your own cut-out cup, the punch card, friends, the month](screenshots/cups-hero.png)

**Watch the walkthrough:** [reels/Cups walkthrough.mp4](reels/Cups%20walkthrough.mp4) (vertical, with voiceover).

## What it does

- **Stamp a cup.** Pick one of 14 cut-out cups (espresso to café de olla), or use **your own photo**: keep it round, or tap **Remove background** to cut your actual mug out into a sticker. That runs on the phone, so photos are never uploaded. Then add the strength, the time, where you were and a one-line note.
- **Today is a stamp card.** Cups land in the slots with a rubber-stamp thunk, slightly crooked like real stickers. Ten makes a **FULL CARD** ("free refill, from yourself"), and a fresh card starts below.
- **Caffeine.** Every cup carries an estimate, and Today shows a meter against the usual 400 mg daily guide. The subtitle notices how the day is going, from "first stamp of the morning" to "are your hands okay?"
- **The punch card.** A month of days, each showing its cups. Any week with coffee every day gets a **FULL WEEK** stamp.
- **Friends.** Sign in with an emailed 6-digit code, add friends with a short invite code, and see everyone's cups and caffeine for today, ranked, with streaks. Friends see cups, times and caffeine only, never photos, places or notes.
- **The month.** "54 cups in November." as a crowd of cups, with your usual order, favorite spot, biggest day, earliest cup, caffeine per day and longest streak. You can save it as a poster.
- **Widget.** Small and medium iPhone widgets: today's cups and caffeine, plus your friends on the medium one.

![The widgets](screenshots/widgets.png)

## What's in here

| | |
| --- | --- |
| `browser/` | The complete web app (2.4 MB). Installable to a phone home screen and works offline. Data stays on the device |
| `ios/` | The iPhone app (the web app inside a native shell) plus the widget extension. SwiftUI + WidgetKit, built with xcodegen. The web app is already copied in, so it builds as-is |
| `supabase/schema.sql` | The friends backend: tables, privacy rules, add-friend and widget functions. Paste it into a Supabase project once |
| `screenshots/` | Every key screen, the widgets, a widget on a home screen, and a saved poster |
| `INSTALL.md` | How to run each part, and how to switch on friends |

## Status

The app, caffeine, photo cut-outs and widget designs are done and tested. **Friends and the live widget are built but switched off** until a Supabase project is connected (`INSTALL.md`, about 5 minutes). Until then the Friends tab says "Almost ready", and the widget accepts the key `demo` to show sample data.

## How it was made

- **Design:** the same brand kit as Twenty (Archivo, Instrument Serif, cut-out stickers with a white edge), pushed to tomato and cream with a loyalty-card metaphor so it feels like its own app. Three directions were explored first (Order Ticket, Stamp Card, Cupboard); Stamp Card won.
- **Cups:** 14 photos generated with Seedream and cut out with BiRefNet (about $0.45), each with a real-world height so an espresso stands shorter than a to-go cup.
- **Sound:** the stamp thunk is from the Twenty ElevenLabs set.
- **Your photos:** `@imgly/background-removal`, run in the browser (about 40 MB downloaded once). Its license is fine for a personal project; check it before selling anything.
- **Data:** IndexedDB on the phone (photos as files), copied to Supabase when signed in, minus photos, places and notes. Row-level security means you only see yourself and your friends.

Built November 2026. Play it at [code-sketches-cyan.vercel.app/cups/play](https://code-sketches-cyan.vercel.app/cups/play/), or see [INSTALL.md](INSTALL.md) to run your own copy.
