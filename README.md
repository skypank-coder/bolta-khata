<div align="center">

# साक्षी · Saakshi

### The Self-Help Group meeting, run by voice.
*साक्षी (saakshi) means **witness**. In an SHG meeting the whole group is the witness: what everyone heard is what the ledger holds.*
**Every member speaks her own entry. The phone reads it back to the whole group. Nothing is written until the group says *"sahi hai"*, and after that nobody can quietly change it.**

![Voice-first](https://img.shields.io/badge/voice--first-Hindi%20%C2%B7%20Marathi%20%C2%B7%20English-9E1B1F?style=for-the-badge)
![Tests](https://img.shields.io/badge/tests-253%20passing-1C7A48?style=for-the-badge)
![API keys](https://img.shields.io/badge/API%20keys-none-1D2766?style=for-the-badge)
![Run](https://img.shields.io/badge/docker%20compose%20up-port%203000-E0A100?style=for-the-badge)

### ▶ Try it live: **[bolta-khata.onrender.com](https://bolta-khata.onrender.com)** · 🎬 [3-minute demo video](https://youtu.be/O0-KN264s1s)

*India Runs on Voice* (Scaler × Wispr Flow) · Theme: **Livelihoods and small business**

<img src="docs/screens/website.jpg" width="900" alt="The Saakshi website in Hindi: the headline, a meeting playing live in the hero with the member's words highlighted, the one-click trial button and key numbers">

</div>

---

## Contents
[60-second review](#for-reviewers-the-60-second-path) · [Rules checklist](#submission-rules-checklist) · [Pain point](#the-pain-point-being-solved) · [Impact](#impact-in-real-world-india) · [Scorecard](#how-it-meets-each-judging-criterion) · [A meeting, spoken](#a-real-meeting-spoken) · [Screens](#screens) · [New for the finale](#new-for-the-finale-four-features-each-behind-its-own-switch) · [Proof it works](#proof-it-works-stress-tested-not-demo-tested) · [How it works](#how-it-works) · [Security](#security-and-privacy) · [Dependencies](#what-it-depends-on-and-what-happens-if-it-gets-costly-or-stops) · [Limits](#honest-limitations) · [Run without Docker](#run-without-docker)

---

## For reviewers: the 60-second path

**Nothing to install:** open **https://bolta-khata.onrender.com** in **Chrome or Edge** and allow the microphone. (Free hosting: if nobody has visited for a while, the first load can take up to a minute.)

**Or run it yourself:**

```bash
docker compose up --build
```

1. Open the live link, or **http://localhost:3000** if you ran it yourself.
2. **Sakhi Didi**, an animated guide, greets you and walks through the page aloud. Choose **EN** (top right) for English.
3. Press **▶ Try it in one click** (*एक क्लिक में आज़माइए*). No number, no form: a guest account and a saved group of 12 members with 14 months of history are created on the server, and the meeting opens with Sakhi's tour.
4. Press the mic once and say **"meeting shuru karo"**, then **"main Meena hoon"**, **"haazri poori"**, **"main Meena, sau rupaye bachat"**, **"sahi hai"**. Every step also has a tap-to-say button under *Now say*, so it works without a mic too.
5. Open the **Ledger** tab, or watch a whole meeting play itself in the offline demo (website → *Offline demo* → *Play a full demo meeting*), where **Try tampering** turns the ledger red at the exact entry changed.

**Try to break it:** open **[bolta-khata.onrender.com/#/parkho](https://bolta-khata.onrender.com/#/parkho)** and type or say anything ("not approved", "haan ruko ek minute", "Sunita 300 bachat"). The real engine shows the words it heard, what it understood, which safety rule decided, its reply, and the hash-chained entry. One button changes an old amount, and the chain check catches it. It runs on a sample group in memory; nothing is saved.

**Judging criteria, one page:** [`docs/EVALUATION.md`](docs/EVALUATION.md) maps every Round 1 and Round 2 criterion to the proof you can check.

**Two-screen live demo:** in the group's ☰ menu, copy the 6-letter code. In a second browser, sign up, choose *Follow a group with a code*, and open it: it shows **LIVE**, and every entry made on the first screen appears within seconds, coins flying into the pot.

---

## Submission rules checklist

| Rule | Status |
|---|---|
| Public GitHub project | ✅ |
| `docker-compose.yml` starts the app with one command | ✅ `docker compose up --build` |
| App on a port in `docker-compose.yml`, showing the app (not a default page) | ✅ `3000:3000`, serves the website and the app |
| Starts and shows its main screen **without any secret keys** | ✅ no keys exist anywhere in the project |
| `.env.example` if environment variables are used; starts without `.env` | ✅ every variable is optional with a default ([`.env.example`](.env.example)) |
| Own code written during the hackathon (about 300+ lines) | ✅ **6,826 lines** of app and server code plus **992 lines of tests**, in **62 commits** from 27 to 28 Nov 2026 |
| Demo video ≤ 3 min, pitch deck PDF | ✅ [`docs/Saakshi-Pitch-Deck.pdf`](docs/Saakshi-Pitch-Deck.pdf): a cover plus 19 slides covering problem and solution, competition and moat, addressable market, third-party dependencies with cost and availability risks, risks and challenges, and go-to-market, video script in [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md), form text in [`docs/SUBMISSION.md`](docs/SUBMISSION.md) |
| Main task done by speaking | ✅ the whole meeting (attendance, money, questions, loans, corrections, cash count, closing) runs by voice |

---

## The pain point being solved

Over **9 crore** rural women in India save and borrow through about **90 lakh Self-Help Groups (SHGs)**. Every week, 10 to 15 members sit together and hand over money, and **one member writes it into a paper register that often only she can read**.

- Members **cannot check** what was written against their own name.
- Mistakes and misuse surface **months later**, as fights or missing money.
- When the bookkeeper is absent or leaves, the **records stop**.
- **Cash in the box rarely matches the register**, and audits catch it late.
- Banks want clean books before lending, so a messy register **costs the whole group credit**.
- Today's apps (such as the government's LokOS) are typed by the bookkeeper, so **the same one woman stays in control**.

The meeting already happens out loud. **Saakshi makes the record happen out loud too.**

## Impact in real-world India

| Who | What changes |
|---|---|
| **SHG members** (9 crore+) | Each woman hears her own entry read back before it is saved, and can ask *"mera kitna jama hai?"* at any meeting. Trust no longer depends on one person's handwriting. |
| **Group leaders and bookkeepers** | No writing the register twice, no carrying it alone; the meeting summary, bank report and every member's receipt are produced automatically. |
| **NGO workers and CRPs** | Follow every group they support with a 6-letter code, live, on one dashboard: cash, savings, loans out, last meeting, and whether the ledger is intact. |
| **Banks and federations** | Records that cannot be quietly changed, with the cash count checked at every meeting: cleaner books before a loan. |

**How we would measure it** (pilot: 30 groups, 2 districts, 3 months alongside the paper register): 80% of members can state their own balance without help; under 2% mismatch with the paper register; a 15-member meeting recorded in under 30 minutes; 70% of groups still using it by choice after three months.

---

## How it meets each judging criterion

### Build depth (50%): the logic, data and fallbacks built beyond the APIs
The only outside API is the browser's speech-to-text. Everything after the words arrive is our own code, on the phone, with no AI model and no key.
- **Spoken money, as villages say it:** *dedh hazaar, dhai sau, saade teen hazaar, paune do hazaar, sava sau*, all 99 irregular Hindi numbers, Marathi *पाचशे / दीड हजार / शंभर*, English words, digits and Indian grouping (1,25,000). The last *do* in "Sunita ko do hazaar do" is a verb, not ₹2. Tested on **91,000 spoken amounts**. [`numbers.ts`](src/lib/numbers.ts)
- **Names as recognisers hear them:** phonetic keys make Sunita = Suneeta = Sunitha = सुनीता and Laxmi = Lakshmi; Marathi case endings (*राधाला*); with two Sunitas it asks which one instead of guessing. [`phonetic.ts`](src/lib/phonetic.ts)
- **Devanagari and Hinglish in one sentence**, folded to one Roman form with Hindi schwa deletion (*कितना → kitnaa*). [`translit.ts`](src/lib/translit.ts)
- **Intent rules and a meeting state machine:** `step(state, heard, ledger) → (state, reply, entries)` is a pure function, so whole meetings are replayed in tests. It handles attendance, savings, repayments, loans with the leader's approval and a cash check, overpaid loans (closed, rest to savings), corrections by reversal, balance questions, the cash count and closing. [`intent.ts`](src/lib/intent.ts) · [`meeting.ts`](src/lib/meeting.ts)
- **Safety rules on top of the words:** only a clean yes saves (*ruko, ek minute, haan lekin…, not approved* never move money), large amounts are confirmed twice, and every decision can be inspected live on the [try-to-break-it page](https://bolta-khata.onrender.com/#/parkho). [`xray.ts`](src/lib/xray.ts)
- **Data that proves itself:** an append-only SHA-256 hash chain on the phone, re-verified field by field by the server on every sync; one changed rupee is caught at the exact entry. [`ledger.ts`](src/lib/ledger.ts) · [`server/app.ts`](server/app.ts)
- **Fallbacks at every layer:** no mic or no recognition → every spoken step has a button; no network → the ledger lives on the phone and syncs later; no Marathi voice → the Hindi voice with text on screen; the server lost its data → the phone puts the group back (below); face check fails → PIN; voice match unsure → it asks the name.
- **253 automated tests**, including 600 random noisy meetings checked after every sentence (chain valid, cash never negative, nothing saved without a yes), whole spoken meetings in three languages, 98 off-script sentences, and API tests over real HTTP. [Proof below](#proof-it-works-stress-tested-not-demo-tested).

### Live reliability (20%): mentors use it off-script and it holds up
- **Built for off-script use:** 98 sentences a mentor might say ("not approved", "haan ruko ek minute", English and Marathi wordings) each have a tested answer, and the 600-meeting stress test feeds in half-sentences, silence and gibberish.
- **Survives a server restart:** the free host can restart with an empty disk. The phone keeps every group it owns, and when the server no longer knows it, the phone **puts the same group back with the same hash chain**, re-verified by the server. A guest trial even gets its session back by itself, so a mentor who returns the next day finds their meeting where they left it. This also runs mid-meeting if the server restarts during it. [`recover.ts`](src/lib/recover.ts) · [tests](server/__tests__/recover.test.ts)
- **Awake when opened:** the server pings its own public address every 10 minutes (Render sets it automatically), with a scheduled GitHub ping as a second line, so the link does not open on a one-minute cold start.
- **Says up front when a browser cannot hear:** Firefox (no recognition) and iPhone, Safari or Brave (unreliable recognition) get a banner before anyone presses the mic, pointing to Chrome or Edge and to the tap-to-say buttons that work everywhere. [`BrowserNotice.tsx`](src/components/BrowserNotice.tsx)
- **Offline first:** a meeting under a tree with no signal still works; the app opens as the last account on the phone and syncs when signal returns.
- **Two quick taps never clash:** turns are queued, and a view-only follower's phone cannot write.

### Voice-first flow (15%): how much of the core task runs on voice
- **The whole meeting runs by voice, hands-free:** tap once and it listens, answers and listens again from "meeting shuru karo" to "meeting band karo", including attendance, money, loans, corrections, balance questions, the cash count and adding a new member. [`useBoltaKhata.ts`](src/useBoltaKhata.ts)
- **Voice is the safety mechanism:** every entry is read back to the whole group and saved only after *"sahi hai"*; only the leader's *"manzoor"* releases a loan.
- **The speaker's own words light up** as they are understood: name underlined, amount in green, *bachat/kist/loan* in red. [`Understood.tsx`](src/components/Understood.tsx)
- **Clear voice:** picks the most natural voice on the device (Edge's neural Hindi voices, Google हिन्दी), one sentence at a time, with a per-phone voice and speed. [`speech.ts`](src/lib/speech.ts)
- **No training:** a coach under every reply says the exact words to say next (a test proves every suggested phrase works in its state), help cards read themselves aloud, and **Sakhi Didi** tours each screen by voice. [`coach.ts`](src/lib/coach.ts) · [`Tour.tsx`](src/components/Tour.tsx)

### User fit for voice: a clear user, a real pain, and why voice wins
- **The user:** the 10 to 15 women at a weekly Self-Help Group meeting (9 crore+ women, about 90 lakh groups), most of whom cannot read the register written about their money.
- **The pain:** one bookkeeper writes everything and the rest must trust her; errors surface months later, cash rarely matches the book, and messy books cost the group bank credit. Typed apps such as LokOS keep the same one woman in control.
- **Why voice wins:** the meeting already happens out loud. Reading each entry aloud turns a private notebook into a record the whole group checks together, in its own language; a screen or keyboard cannot do that for women who do not read. Any member can ask *"mera kitna jama hai?"* and hear her own balance, and with an invite link from the leader she can open her own passbook on her own phone.
- **Fits how SHGs work:** the weekly meeting order, the leader's approval for loans, the cash box counted at the end, a bank-ready report and a receipt per member. Hindi first, with Marathi and English everywhere.

---

## A real meeting, spoken

<p align="center"><img src="docs/screens/meeting-en.gif" width="900" alt="Animated: a whole meeting playing by itself in English. Attendance fills the circle of members, two Sunitas are told apart, a savings entry is read back with its words highlighted, a repayment and a loan are approved, coins move in and out of the group pot, and the meeting closes with a summary and marigold petals">

<br><sub>A whole meeting playing by itself (built-in demo, English). Hindi and Marathi work the same way; the screenshots below are mostly Hindi, the product's first language.</sub></p>

```
 👩 Leader   मीटिंग शुरू करो
 📒 Khata    मीटिंग शुरू। हाज़िरी के लिए सब अपना नाम बोलिए।
 👩 Meena    मैं मीना हूँ                              → 🟢 Meena's seat fills in
 👩 …        सुनीता
 📒 Khata    सुनीता कुमारी या सुनीता यादव?            ← two Sunitas: it asks, never guesses
 👩 Meena    मैं मीना, दो सौ रुपये बचत
 📒 Khata    मीना देवी: बचत ₹200। सही है?             ← read back to the whole group
 👥 Group    हाँ सही है                                → 🟩 सही stamp, 🪙 coins fly into the pot, 🔒 hash-locked
 👩 Rekha    रेखा की किस्त दो हज़ार
 📒 Khata    किस्त ₹1,500, बचत ₹500 …                 ← only ₹1,500 was owed: loan closed, rest to savings
 👩 Leader   राधा को ढाई हज़ार लोन
 📒 Khata    ग्रुप के पास ₹22,700 से ₹20,200 बचेंगे। नेता जी, मंज़ूर?
 👩 Leader   मंज़ूर                                    ← only the leader's word releases a loan
 👩 Radha    मेरा कितना जमा है?
 📒 Khata    राधा, आपकी कुल बचत ₹3,000। बाकी लोन ₹5,500।
 👩 Leader   मीटिंग बंद करो  …  हाथ में बीस हज़ार एक सौ है
 📒 Khata    खाते के हिसाब से ₹20,200 होने चाहिए। ₹100 कम है। यह गिनती खाते में दर्ज हो गई।
 👥 Group    सही है                                    → 🌼 petals · 📄 bank report · 🧾 a receipt for every member
```

This exact meeting is the built-in demo, and it runs through the real engine in the test suite **in Hindi, Marathi and English**.

---

## Screens

<table>
<tr>
<td width="50%"><img src="docs/screens/website.jpg" alt="Website in Hindi: headline, a meeting playing live in the hero with highlighted words, one-click trial button"></td>
<td width="50%"><img src="docs/screens/website-en.jpg" alt="The same website in English: The Self-Help Group meeting, run by voice; Try it in one click"></td>
</tr>
<tr><td align="center"><b>Website in Hindi</b> (default)</td><td align="center">The <b>same site in English</b>, one tap away (Marathi too)</td></tr>
<tr>
<td><img src="docs/screens/sakhi-site.jpg" alt="Sakhi Didi spotlights the live meeting on the website and explains it aloud"></td>
<td><img src="docs/screens/sabha.jpg" alt="The meeting screen on a laptop: the spoken summary on a stitched register page and the members seated in a circle around a durrie, with coins on their seats and the group's cash in the middle"></td>
</tr>
<tr><td align="center"><b>Sakhi Didi</b> walks through the site aloud</td><td align="center">The <b>meeting</b>: register page and the circle of members</td></tr>
<tr>
<td><img src="docs/screens/coach.jpg" alt="Meeting: the reply read back with sahi/galat buttons, the coach line with the exact words to say, Meena glowing in the circle"></td>
<td><img src="docs/screens/sakhi-meeting.jpg" alt="Sakhi spotlights the reply area on the meeting screen"></td>
</tr>
<tr><td align="center"><b>Read-back</b> and the <b>next-step coach</b></td><td align="center">Sakhi's <b>meeting tour</b> after one click</td></tr>
<tr>
<td><img src="docs/screens/tamper.jpg" alt="Ledger after a secret edit: red at exactly the changed entry"></td>
<td><img src="docs/screens/report.jpg" alt="Bank-ready meeting report with the cash count showing 100 rupees short"></td>
</tr>
<tr><td align="center"><b>Tamper-proof ledger</b>: one changed rupee turns it red</td><td align="center"><b>Bank report</b> with the cash count</td></tr>
<tr>
<td><img src="docs/screens/dashboard.jpg" alt="Groups dashboard with live figures and join code"></td>
<td><img src="docs/screens/help.jpg" alt="Help cards that read themselves aloud, and a learning ladder"></td>
</tr>
<tr><td align="center"><b>Dashboard</b> of every group you run or follow</td><td align="center"><b>Help that talks</b>, and what you have learned</td></tr>
</table>

---

## Proof it works: stress-tested, not demo-tested

```
 253 tests · all passing · npm test
 ├─ 91,000  spoken Hindi amounts (10 → 99,999) parsed back exactly
 ├─  2,000  random amounts × 3 formats (₹, rs, Indian digit grouping)
 ├─    600  seeded random meetings × 45 noisy utterances each
 │          (Hinglish, Devanagari, half-sentences, silence, gibberish,
 │           new members, cash counts, "which Sunita?")
 │          invariants: hash chain valid · cash never negative · loans never below zero ·
 │          no money written without a "yes" · no member added twice
 ├─      3  full demo meetings (Hindi, Marathi, English) through the real engine
 ├─      3  coach walks: every suggested phrase, in every state, in every language
 ├─      5  server wiped mid-trial: the phone restores the same group and chain over real HTTP
 ├─     12  API tests over real HTTP: sign-up, PIN lockout, guest trial and claim, groups,
 │          sync, tampered or nonsensical entries refused, stale copies refused,
 │          read-only followers, JSON-only writes, safe headers
 └─     …   phone ↔ server merge, voice ranking, every on-screen example in every language
```

**Bugs the stress tests found, all fixed and now guarded by tests:**

| Found | Fix |
|---|---|
| *tees* (30) was saved as ₹23 | Number table cleaned; a test fails if any spoken word maps to two numbers |
| *पचहत्तर* (75) not understood | Schwa deletion before another schwa |
| An overpaid loan went below zero | Loan closes, the extra goes to savings |
| No answer to "मंज़ूर?" froze the meeting | An unapproved loan lapses when the group moves on |
| "Which Sunita?" could ask forever | Stops asking when the group moves on |
| After "naya sadasya", *"Rekha 500 bachat"* became a member | Only a real name is accepted |
| *Suman Sharma* and *सुमन शर्मा* became two members | Duplicates matched across scripts |
| Two quick taps could overwrite each other's entry | Conversation turns are queued |
| A view-only follower's phone could record entries locally | Writes blocked for followers, role remembered offline |

---

## How it works

```mermaid
flowchart LR
  MIC["🎙️ Speech<br/>hi-IN · mr-IN · en-IN<br/>+ alternative guesses"] --> TR["Devanagari → Roman<br/>schwa deletion"]
  TR --> NUM["Money parser<br/>dedh · saade · paune · -she"]
  TR --> NAME["Name matcher<br/>phonetic keys · ambiguity"]
  NUM --> INT["Intent<br/>start · attendance · entry · yes/no<br/>manzoor · question · undo · cash · close · new member"]
  NAME --> INT
  INT --> SM["Meeting state machine<br/>pure function, fully tested"]
  SM --> SAY["🔊 Reply in Hindi / Marathi / English<br/>+ big buttons + coach + sound cues"]
  SM --> LED["🔒 Hash-chained ledger<br/>SHA-256 · reversals · cash counts"]
  LED --> DB[("📱 IndexedDB<br/>on the phone")]
  LED --> OUT["📄 Report · CSV · 🧾 receipts"]
  DB <-->|"sync: append-only,<br/>chain + fields re-verified"| API["☁️ Node API<br/>accounts · groups · roles · live view"]
  API --> SQL[("SQLite<br/>Docker volume")]
```

The heart is `step(state, heard, ledger) → (state, reply, entries)`: a pure function with no timers, audio or storage, which is why a whole meeting can be replayed in a test. Understanding is **rule-based on purpose**: it runs offline, in milliseconds, costs nothing, and never invents an amount.

| Path | What it does |
|---|---|
| [`src/lib/numbers.ts`](src/lib/numbers.ts) · [`translit.ts`](src/lib/translit.ts) · [`phonetic.ts`](src/lib/phonetic.ts) | Spoken money, Devanagari, Indian names |
| [`src/lib/intent.ts`](src/lib/intent.ts) · [`meeting.ts`](src/lib/meeting.ts) | What a sentence means; the meeting as a state machine |
| [`src/lib/ledger.ts`](src/lib/ledger.ts) · [`sync.ts`](src/lib/sync.ts) | Hash chain, balances, reversals; phone ↔ server merge |
| [`src/lib/speech.ts`](src/lib/speech.ts) · [`phrases.ts`](src/lib/phrases.ts) · [`coach.ts`](src/lib/coach.ts) | Listening and speaking; every reply in 3 languages; next-step coach |
| [`src/useBoltaKhata.ts`](src/useBoltaKhata.ts) | Hands-free loop, queued turns, demo player, cloud sync, live view |
| [`src/pages/`](src/pages) · [`src/screens/`](src/screens) · [`src/components/`](src/components) | Website, sign-in, dashboard; meeting, ledger, report; Sakhi, circle, coach |
| [`server/`](server) | API, auth, SQLite schema: Node built-ins only |

---

## New for the finale: features, each behind its own switch

Turn them on in **☰ → ✨ नई सुविधाएँ (New features)**. Every switch is **off by default**, and with all of them off the app behaves exactly as before. Voice and face data stay in a separate database on the phone, are never sent anywhere, need consent, and can be deleted from settings. The ledger's hash format and the server sync are unchanged.

| Feature | What it does | Tested so far |
|---|---|---|
| **Only a clean yes saves** (always on) | *Ruko / ek minute / wait* never confirm; any *nahi / galat* rejects; "manzoor nahi hai" never approves | 28 automated cases, 98 off-script sentences (this found and fixed "not approved" being read as an approval), plus the 600-meeting stress test |
| **Awaaz ki Raseed** | Keeps the group's own "sahi hai" / "manzoor" with the entries it confirmed; ▶ play on the Ledger page | Chrome with a fake microphone; not yet on a real Android phone |
| **Meri Passbook** | One page per member, built only from the ledger, read aloud on request. Not a credit score | Unit tests and Chrome |
| **Face check before a loan** | After "manzoor", the leader's face must match and blink, on the phone; PIN after 2 misses; entry labelled face or PIN | Gate, PIN and blink logic tested; **not yet tested with a real face** (the test camera has none) |
| **Voice differentiation** | A nameless entry ("do sau bachat") can be matched to an enrolled member's voice, then is always read back and needs "sahi hai"; otherwise it asks "aapka naam?" | Measured in Chrome on 5 voices: right for a clearly different voice, asks for similar voices, **can mistake an unenrolled voice**, which is why it never saves on its own |
| **Invite members** | The leader sends each member her own link on WhatsApp (or a QR to scan, or an 8-letter code). She opens it, hears what she will see, says yes, and lands on **her own passbook** on her own phone, read-only. The leader sees "joined" live, and can cancel a link or remove access; a member can leave any time | 5 server tests over real HTTP plus 3 for the WhatsApp link and message (accept, decline, a new link replacing the old, expiry, the leader cannot accept her own invite, guessing cut off after 60 tries) and a two-browser Chrome run |
| **Govt records sandbox (LokOS-style, simulated)** | One tap on **Connect** registers the group in a pretend government SHG register with fictional codes (`SBX-…`) and sends every money entry. After that, each entry the group confirms with "sahi hai" is sent on its own, only once. The dashboard at `/#/lokos-sandbox` shows the SHG profile, member codes, vouchers, a sync log and a check that its totals match the Saakshi ledger. It carries a permanent "SIMULATION, not LokOS" banner, and it is **not connected to the real LokOS or any government system** (that would need State Mission access) | 8 server tests over real HTTP (one-click link, auto-sync, reversals, a broken chain is never sent, kept across a restart; duplicates refused on repeat taps, a lost cursor, a replayed batch and five syncs at once) and a Chrome run |

Details, measured results and how to test each one on a phone: [`docs/FINALE_FEATURES.md`](docs/FINALE_FEATURES.md).

> **About the name.** The project was first called *Bolta Khata*. Many teams used similar "bolta / khata" names, so it is now **Saakshi**. The 3-minute demo video and a few older screenshots still show the first name; the live address (`bolta-khata.onrender.com`) and the GitHub repository keep it so existing links keep working.

## Security and privacy

- **PINs** are stored only as scrypt hashes; **sessions** are random tokens stored only as SHA-256 hashes, in `HttpOnly`, `SameSite=Lax` cookies.
- **Five wrong PINs** lock a number for ten minutes; sign-ups and guest trials are rate-limited per address.
- **Write routes accept only JSON**; every synced entry is checked field by field (known type, amount between ₹0 and ₹1 crore, real hashes) **and** against the hash chain.
- **Followers are read-only** on the server and on their phone.
- The **offline demo never leaves the phone**; groups in an account are saved to the server you run. Guest trials are deleted after 3 days unless claimed.
- **New features (off by default):** voice clips, the leader's face descriptor (128 numbers, not a photo) and members' voice profiles are kept only on the phone, in a separate database, after consent, and can be deleted from settings. The leader's backup PIN is kept only as a salted PBKDF2 hash.

## What it depends on, and what happens if it gets costly or stops

| Dependency | Used for | If it gets costly or stops working |
|---|---|---|
| Browser speech recognition (Chrome, Edge, Android) | Speech → text | Free today, needs internet. The engine only needs text, so an on-device model or an Indian speech API (Bhashini, Sarvam) can be dropped in behind `listen()`. Typing and buttons always work offline. |
| Browser speech synthesis | Speaking replies | Free and on-device. Without a Marathi voice it uses the Hindi voice and still shows the text. |
| Our own Node server + SQLite | Accounts, groups, cloud copy, live view | Built-in modules only, one container. If it is down, meetings carry on offline and sync later. |
| `@vladmandic/face-api` (MIT), models served from this app | Optional face check before a loan | Free, on-device. Loaded only when the switch is on. If it fails, the leader's PIN still works. |
| `@huggingface/transformers` (Apache-2.0) and the free `Xenova/wavlm-base-plus-sv` model | Optional voice differentiation | Runtime served from this app; the ~100 MB model is fetched once from the Hugging Face hub (no key) and cached. If unavailable, the app simply asks the member's name. |
| **Nothing paid** | | **No AI API, no paid speech, no external database: ₹0 per meeting.** |

## Honest limitations

- Speech recognition quality depends on the browser and the room; that is why every entry is read back and confirmed, and every question has a button.
- Browser recognition needs internet; the rest of the app does not.
- A view-only follower sees updates by polling every few seconds, not instant push.
- If two phones write to the same group while offline, the server's copy is kept and the other phone is told; real groups use one leader's phone.
- The free live link keeps its database on a disk that a restart can wipe. The phone restores each group it owns, but an account made with a mobile number and PIN must be created again after a wipe (the PIN is never stored on the phone), and a follower must enter the group's new code. A paid disk in [`render.yaml`](render.yaml), or any Docker host with a volume, removes this.

## Run without Docker

```bash
npm install
npm run dev:api   # API + SQLite on :8787 (Node 22.18+ runs the TypeScript directly)
npm run dev       # website on http://localhost:3000, /api proxied to :8787
npm test          # 253 tests
```

Production without Docker: `npm run build && npm start` serves everything on port 3000. All settings in [`.env.example`](.env.example) are optional.

## Built by voice with Wispr Flow

Every instruction, feature idea and bug report for this build was spoken to an AI coding assistant through Wispr Flow, in Hinglish. Sakhi Didi, the clearer voice, the redesigned sign-up form and the stress tests that found nine bugs all started as spoken requests. Speaking everything out loud meant describing the product the way an SHG member experiences it, and switching between Hindi and English mid-sentence, exactly what Saakshi has to handle. The full note is in [`docs/SUBMISSION.md`](docs/SUBMISSION.md).

## What comes next

- On-device speech recognition for fully offline meetings, and Bhashini for more Indian languages
- Missed-call / IVR mode so members with feature phones hear their own balance
- Real-phone tuning of the face check and voice differentiation, with real SHG members
- A persistent database for the hosted version, encrypted backup and LokOS-format export

## License

MIT
