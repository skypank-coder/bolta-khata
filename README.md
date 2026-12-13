<div align="center">

# बोलता खाता · Bolta Khata

### The Self-Help Group meeting, run by voice.
*बोलता खाता means **the ledger that speaks**. In an SHG meeting the whole group is the witness: what everyone heard is what the ledger holds.*
**Every member speaks her own entry. The phone reads it back to the whole group. Nothing is written until the group says *"sahi hai"*, and after that nobody can quietly change it.**

![Voice-first](https://img.shields.io/badge/voice--first-Hindi%20%C2%B7%20Marathi%20%C2%B7%20English-9E1B1F?style=for-the-badge)
![Tests](https://img.shields.io/badge/tests-275%20passing-1C7A48?style=for-the-badge)
![Cost](https://img.shields.io/badge/cost%20per%20meeting-%E2%82%B90-1C7A48?style=for-the-badge)
![API keys](https://img.shields.io/badge/API%20keys-none-1D2766?style=for-the-badge)
![Run](https://img.shields.io/badge/docker%20compose%20up-port%203000-E0A100?style=for-the-badge)
![Phone first](https://img.shields.io/badge/works%20on-any%20phone%20%C2%B7%20offline-9E1B1F?style=for-the-badge)

### ▶ Try it live: **[bolta-khata.onrender.com](https://bolta-khata.onrender.com)** · 🎬 [3-minute demo video](https://youtu.be/O0-KN264s1s)

*India Runs on Voice* (Scaler × Wispr Flow) · Theme: **Livelihoods and small business**

<img src="docs/screens/website.jpg" width="900" alt="The Bolta Khata website in Hindi: the headline, a meeting playing live in the hero with the member's words highlighted, the one-click trial button and key numbers">

<table>
<tr>
<td align="center"><h2>10 crore</h2>women in 90.9 lakh SHGs</td>
<td align="center"><h2>58 lakh</h2>groups save with a bank<br/>but have no bank loan</td>
<td align="center"><h2>1 → 12</h2>from one woman who can read the register<br/>to every member checking her own entry</td>
<td align="center"><h2>₹0</h2>per meeting: no paid API,<br/>no keys, works offline</td>
</tr>
</table>

| 🎙️ **Speak it** | 🔊 **Hear it back** | ✅ **Group says *"sahi hai"*** | 🔒 **Locked forever** | 🏛 **Into official records** |
|:---:|:---:|:---:|:---:|:---:|
| *"Meena, paanch sau bachat"* | *"मीना देवी: बचत ₹500। सही है?"* | Only a clean yes saves; a loan also needs the leader's *"manzoor"* | SHA-256 hash chain, re-checked by the server on every sync | Sent once to a LokOS-style register, totals reconciled ([simulated](#straight-into-government-style-records-lokos-sandbox-simulated)) |

</div>

---

## Contents
[60-second review](#for-reviewers-the-60-second-path) · [Rules checklist](#submission-rules-checklist) · [Pain point](#the-pain-point-being-solved) · [Impact](#impact-in-real-world-india) · [Scorecard](#how-it-meets-each-finale-judging-area-25-each) · [A meeting, spoken](#a-real-meeting-spoken) · [Screens](#screens) · [New for the finale](#new-for-the-finale-features-each-behind-its-own-switch) · [Proof it works](#proof-it-works-stress-tested-not-demo-tested) · [How it works](#how-it-works) · [Security](#security-and-privacy) · [Dependencies](#what-it-depends-on-and-what-happens-if-it-gets-costly-or-stops) · [Limits](#honest-limitations) · [Run without Docker](#run-without-docker)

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

**Two-screen live demo:** in the group's ☰ menu, copy the 6-letter code. In a second browser, sign up, choose *Follow a group with a code*, and open it: it shows **LIVE**, and every entry made on the first screen appears within seconds, coins flying into the pot.

---

## Submission rules checklist

| Finale Round 1 | Status |
|---|---|
| GitHub link | ✅ [github.com/skypank-coder/bolta-khata](https://github.com/skypank-coder/bolta-khata) |
| PowerPoint presentation | ✅ submitted through the form, built on the four judging areas below |
| Live app (optional) | ✅ [bolta-khata.onrender.com](https://bolta-khata.onrender.com) |

| Earlier rounds | Status |
|---|---|
| Public GitHub project | ✅ |
| `docker-compose.yml` starts the app with one command | ✅ `docker compose up --build` |
| App on a port in `docker-compose.yml`, showing the app (not a default page) | ✅ `3000:3000`, serves the website and the app |
| Starts and shows its main screen **without any secret keys** | ✅ no keys exist anywhere in the project |
| `.env.example` if environment variables are used; starts without `.env` | ✅ every variable is optional with a default ([`.env.example`](.env.example)) |
| Own code written during the hackathon (about 300+ lines) | ✅ **10,538 lines** of app and server code in 72 files, plus **1,990 lines of tests** in 23 files (275 tests), in **111 commits** by two team members from 27 Nov to 13 Dec 2026 (non-blank lines, counted with `git ls-files`) |
| Demo video ≤ 3 min, pitch deck PDF | ✅ [`docs/Bolta-Khata-Pitch-Deck.pdf`](docs/Bolta-Khata-Pitch-Deck.pdf): 16 pages covering problem and solution, addressable market, third-party dependencies with cost and availability risks, and go-to-market, video script in [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md), form text in [`docs/SUBMISSION.md`](docs/SUBMISSION.md) |
| Main task done by speaking | ✅ the whole meeting (attendance, money, questions, loans, corrections, cash count, closing) runs by voice |

---

## The pain point being solved

About **10 crore** rural women in India save and borrow through **90.9 lakh Self-Help Groups (SHGs)** ([PIB, 2025](https://pib.gov.in/PressReleasePage.aspx?PRID=2154249)). Every week, 10 to 15 members sit together and hand over money, and **one member writes it into a paper register that often only she can read**.

- Members **cannot check** what was written against their own name.
- Mistakes and misuse surface **months later**, as fights or missing money.
- When the bookkeeper is absent or leaves, the **records stop**.
- **Cash in the box rarely matches the register**, and audits catch it late.
- Banks want clean books before lending, so a messy register **costs the whole group credit**.
- Today's apps (such as the government's LokOS) are typed by the bookkeeper, so **the same one woman stays in control**.

The meeting already happens out loud. **Bolta Khata makes the record happen out loud too.**

<table><tr>
<td width="50%"><img src="docs/charts/1-shg-savings-vs-credit.png" alt="Bar chart from Sa-Dhan and NABARD 2025 data: 143.3 lakh SHGs save with a bank, 84.9 lakh have a bank loan outstanding (about 58 lakh save but have no loan), and 55.6 lakh got a new bank loan in 2024-25"></td>
<td width="50%"><img src="docs/charts/2-today-vs-bolta-khata.png" alt="Comparison of a meeting today, written by one person in a paper register, with a Bolta Khata meeting, where every entry is read back to the group and confirmed before it is saved"></td>
</tr><tr>
<td align="center"><sub>Savings reach far more groups than bank credit (Sa-Dhan / NABARD 2025)</sub></td>
<td align="center"><sub>Today's meeting vs a Bolta Khata meeting</sub></td>
</tr></table>

## Impact in real-world India

| Who | What changes |
|---|---|
| **SHG members** (10 crore) | Each woman hears her own entry read back before it is saved, and can ask *"mera kitna jama hai?"* at any meeting. Trust no longer depends on one person's handwriting. |
| **Group leaders and bookkeepers** | No writing the register twice, no carrying it alone; the meeting summary, bank report and every member's receipt are produced automatically. |
| **NGO workers and CRPs** | Follow every group they support with a 6-letter code, live, on one dashboard: cash, savings, loans out, last meeting, and whether the ledger is intact. |
| **Banks and federations** | Records that cannot be quietly changed, with the cash count checked at every meeting: cleaner books before a loan. |

**How we would measure it** (pilot: 30 groups, 2 districts, 3 months alongside the paper register): 80% of members can state their own balance without help; under 2% mismatch with the paper register; a 15-member meeting recorded in under 30 minutes; 70% of groups still using it by choice after three months.

---

## How it meets each finale judging area (25% each)

### 1 · Problem and market opportunity
- **Who exactly:** the leader and 10 to 15 women of a rural Self-Help Group in Hindi- and Marathi-speaking districts, who meet every week or month to save, repay and lend. Many cannot read the register kept in their name.
- **The pain, every meeting:** one member writes, nobody else can check; errors surface months later; an SHG may pay its bookkeeper up to ₹300 a month ([Tripura SRLM](https://trlm.tripura.gov.in/sites/default/files/2024-04/Grading%20Instrucction%20of%20SHG%20VO%20CLF%20on%20monthly%20quarterly%20and%20annual%20basis.pdf)); messy books cost the group bank credit.
- **Market:** 10 crore women in 90.9 lakh SHGs ([PIB, 2025](https://pib.gov.in/PressReleasePage.aspx?PRID=2154249)). 143.3 lakh SHGs save with a bank but only 84.9 lakh have a loan outstanding ([Sa-Dhan / NABARD 2025](https://www.sa-dhan.net/BMR/2025/5.php)): about **58 lakh groups save but have no bank loan**, while bad loans on SHG lending are only 1.74%.
- **Evidence:** NABARD built e-Shakti because poor bookkeeping blocks bank credit decisions ([Business Standard](https://www.business-standard.com/article/government-press-release/e-shakti-initiative-of-nabard-117080800983_1.html)); a study found better-kept records go with more credit linkage ([i-scholar](https://i-scholar.in/index.php/Microfinance/article/view/203246)). **Not yet:** a field test with a real SHG; that is the pilot below.

### 2 · Competitive edge and adoption potential
- **Today:** paper register (one reader), LokOS (typed by the bookkeeper later), e-Shakti and bank apps (records for banks, not the meeting), khata apps (built for shopkeepers). In all of them the group never hears or confirms an entry.
- **Why switch, and why voice:** the meeting already happens out loud, and every woman can speak and listen even if she cannot read. Each entry is read back to the group and saved only after *"sahi hai"*. Free for groups, ₹0 per meeting, no training: a coach shows the next words and **Sakhi Didi** tours each screen by voice.
- **Hard to copy:** *trust* (group-confirmed, hash-chained records nobody can quietly change), *distribution* (community resource persons who already attend these meetings), *data* (months of verified meeting history per group, shared only with consent).
- **Realistic adoption:** 30 groups in a 3-month pilot → 2,000 in year 1 → 10,000 in year 2 → 50,000 in year 3 (about 0.5% of SHGs), through NGO and SRLM partners. Institutions pay ₹600 per group a year (proposed); groups never pay.

### 3 · Technical depth and relevance
- **What we built on top of the APIs** (the only outside service is the browser's free speech recognition and voice):
  - **Money parser:** *dedh hazaar, dhai sau, saade teen hazaar*, all 99 irregular Hindi numbers, Marathi *पाचशे / दीड हजार*, digits and ₹. Tested on **91,000 spoken amounts**. [`numbers.ts`](src/lib/numbers.ts)
  - **Name matcher:** Sunita = Suneeta = सुनीता; two Sunitas → it asks which. [`phonetic.ts`](src/lib/phonetic.ts) · Devanagari and Hinglish in one sentence. [`translit.ts`](src/lib/translit.ts)
  - **Meeting engine:** a pure state machine (attendance, savings, repayments, loans with *"manzoor"* and a cash check, corrections, cash count, close). No LLM decides money, so no invented amounts. [`meeting.ts`](src/lib/meeting.ts)
  - **Tamper-evident ledger:** every entry stores the SHA-256 of the one before; the server re-verifies the chain on every sync. [`ledger.ts`](src/lib/ledger.ts) · [`server/app.ts`](server/app.ts)
- **The main task, end to end by voice:** *"meeting shuru karo" → "sab aa gaye" → "Meena 500 bachat" → "sahi hai" → "Radha ko 2000 ka loan chahiye" → "manzoor" → "meeting band karo" → "haan"*. Bank report, receipts and passbooks are produced automatically. [A real meeting, spoken](#a-real-meeting-spoken)
- **In their language:** Hindi first, Marathi and English, in speech, screens, receipts and the website.
- **Proof:** **275 automated tests**, including 600 random noisy meetings and 98 off-script sentences. [Details](#proof-it-works-stress-tested-not-demo-tested)

### 4 · Risks and challenges
| Risk | Fallback |
|---|---|
| Speech service fails or gets limited | Every step has a big button and typing; the engine only needs text, so an on-device model or Bhashini can replace it behind one function |
| Speech becomes paid | Worst case about ₹5–15 a meeting (assumed ₹0.5–1.5 per audio minute); on-device speech brings it back to ₹0 |
| Wrong number or name heard | Read back to all; only *"sahi hai"* saves; it asks when unsure; corrections are reversals, never silent edits |
| Consent and privacy | Voice and face features are off by default, need a yes, stay on the phone and can be deleted in settings |
| No internet | Offline-first: the ledger lives on the phone and syncs later |
| Groups do not adopt | Onboard through trusted CRPs; paper register side by side in the pilot |

**What we do not know yet:** accuracy in a noisy room with many voices; whether quieter members speak up; whether missions and NGOs will pay; speech quality on the cheapest phones. The 30-group pilot measures it: 80% of members state their own balance without help, under 2% mismatch with paper, a 15-member meeting in under 30 minutes, 70% still using it by choice after 3 months.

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
 275 tests · all passing · npm test
 ├─ 91,000  spoken Hindi amounts (10 → 99,999) parsed back exactly
 ├─  2,000  random amounts × 3 formats (₹, rs, Indian digit grouping)
 ├─    600  seeded random meetings × 45 noisy utterances each
 │          (Hinglish, Devanagari, half-sentences, silence, gibberish,
 │           new members, cash counts, "which Sunita?")
 │          invariants: hash chain valid · cash never negative · loans never below zero ·
 │          no money written without a "yes" · no member added twice
 ├─      3  full demo meetings (Hindi, Marathi, English) through the real engine
 ├─      3  coach walks: every suggested phrase, in every state, in every language
 ├─     12  API tests over real HTTP: sign-up, PIN lockout, guest trial and claim, groups,
 │          sync, tampered or nonsensical entries refused, stale copies refused,
 │          read-only followers, JSON-only writes, safe headers
 ├─      8  LokOS-style sandbox tests: register, idempotent batches, reversals, reconciliation, access
 ├─      5  recovery tests: a wiped server is restored from the phone, chain re-verified
 ├─      5  member-invite tests over real HTTP (accept, decline, expiry, guessing cut off)
 ├─     98  off-script sentences a real meeting throws at it ("not approved", "ruko")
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

**Passbook, invites and the govt records sandbox are on from the start; voice receipts, face check and voice ID start off.** Each has its own switch in **☰ → ✨ नई सुविधाएँ (New features)**; with all of them off the app behaves exactly as before. Being on does not mean recording: the face check waits until the leader agrees and adds her face, voice ID waits until each member agrees and records her voice, and voice receipts wait until the group says yes once on the meeting screen. Voice and face data stay in a separate database on the phone, are never sent anywhere, need consent, and can be deleted from settings. The ledger's hash format and the server sync are unchanged.

| Feature | What it does | Tested so far |
|---|---|---|
| **Only a clean yes saves** (always on) | *Ruko / ek minute / wait* never confirm; any *nahi / galat* rejects; "manzoor nahi hai" never approves | 28 automated cases, 98 off-script sentences (this found and fixed "not approved" being read as an approval), plus the 600-meeting stress test |
| **Awaaz ki Raseed** | Keeps the group's own "sahi hai" / "manzoor" with the entries it confirmed; ▶ play on the Ledger page | Chrome with a fake microphone; not yet on a real Android phone |
| **Meri Passbook** | One page per member, built only from the ledger, read aloud on request. Not a credit score | Unit tests and Chrome |
| **Face check before a loan** | After "manzoor", the leader's face must match and blink, on the phone; PIN after 2 misses; entry labelled face or PIN | Gate, PIN and blink logic tested; **not yet tested with a real face** (the test camera has none) |
| **Voice differentiation** | A nameless entry ("do sau bachat") can be matched to an enrolled member's voice, then is always read back and needs "sahi hai"; otherwise it asks "aapka naam?" | Measured in Chrome on 5 voices: right for a clearly different voice, asks for similar voices, **can mistake an unenrolled voice**, which is why it never saves on its own |
| **Invite members** | The leader sends each member her own link on WhatsApp (or a QR to scan, or an 8-letter code). She opens it, hears what she will see, says yes, and lands on **her own passbook** on her own phone, read-only. The leader sees "joined" live, and can cancel a link or remove access; a member can leave any time | 5 server tests over real HTTP plus 3 for the WhatsApp link and message (accept, decline, a new link replacing the old, expiry, the leader cannot accept her own invite, guessing cut off after 60 tries) and a two-browser Chrome run. From the offline demo, one tap makes an online group and opens this list; each member's passbook has a "send her own link" button |
| **Share the passbook** | Each passbook has 💬 WhatsApp, 📤 share and 📋 copy: a short text with savings, loans, repayments, attendance and whether the ledger is intact, in Hindi, Marathi or English. A member can send her own to family or a bank officer | Checked in Chrome on a 390 px phone |
| **Govt records sandbox (simulated)** | On from the start. One click links the group to a pretend LokOS-style register with a fictional SHG code; after that every entry confirmed with "sahi hai" is sent there once, in idempotent batches, and a live dashboard (/#/lokos-sandbox) checks its totals against the ledger. Clearly labelled: not LokOS, not a government system | 8 server tests (register, idempotent batches, reversals, reconciliation, access) and a Chrome run with a live meeting |

Details, measured results and how to test each one on a phone: [`docs/FINALE_FEATURES.md`](docs/FINALE_FEATURES.md).

### Straight into government-style records (LokOS sandbox, simulated)

Today a bookkeeper types the paper register into LokOS days later, which is a second chance for mistakes. Here the entries the group already confirmed out loud go across on their own, with nobody typing them again.

<table><tr>
<td width="30%" valign="top"><img src="docs/screens/lokos-panel.jpg" alt="On the phone: the Govt records panel says Linked: SBX code, Totals match the ledger, 19 transactions sent, 0 new entries waiting, with Sync now and Open sandbox dashboard buttons"></td>
<td width="70%" valign="top"><img src="docs/screens/lokos-dashboard.jpg" alt="The sandbox dashboard: a yellow SIMULATION banner, the SHG profile with a fictional SBX code, and a check against the Bolta Khata ledger where cash ₹21,000, savings ₹31,000 and loans ₹10,000 match on both sides"></td>
</tr></table>

- **One click to link:** tap 🏛 in the top bar → *Connect in one click*. It is on from the start; nothing to switch on. The group gets a fictional SHG code and each member a member code.
- **Only confirmed entries go**, and only after Bolta Khata re-checks the hash chain. A broken chain sends nothing.
- **Each entry is stored once, ever:** the connector remembers how far it sent, every batch has an idempotency key, and the register keeps one row per entry. A double tap or a retry never makes a duplicate.
- **Corrections stay honest:** a reversal is its own voucher that cancels the original, never an edit.
- **Reconciled live:** the dashboard sums cash, savings and loans on both sides and shows ✓ Matches.
- **Private by design:** voice clips, faces and phone numbers are never sent.
- **Honest label:** this is a simulation built by us. It is **not LokOS** and is not connected to any government system; every code is fictional. Connecting for real needs State Livelihood Mission access, and only the connector's records interface would change. Code: [`server/lokos.ts`](server/lokos.ts), tested in [`server/__tests__/lokos.test.ts`](server/__tests__/lokos.test.ts) (8 tests).


## Security and privacy

- **PINs** are stored only as scrypt hashes; **sessions** are random tokens stored only as SHA-256 hashes, in `HttpOnly`, `SameSite=Lax` cookies.
- **Five wrong PINs** lock a number for ten minutes; sign-ups and guest trials are rate-limited per address.
- **Write routes accept only JSON**; every synced entry is checked field by field (known type, amount between ₹0 and ₹1 crore, real hashes) **and** against the hash chain.
- **Followers are read-only** on the server and on their phone.
- The **offline demo never leaves the phone**; groups in an account are saved to the server you run. Guest trials are deleted after 3 days unless claimed.
- **New features (voice and face ones off by default, nothing recorded without a yes):** voice clips, the leader's face descriptor (128 numbers, not a photo) and members' voice profiles are kept only on the phone, in a separate database, after consent, and can be deleted from settings. The leader's backup PIN is kept only as a salted PBKDF2 hash.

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

## Run without Docker

```bash
npm install
npm run dev:api   # API + SQLite on :8787 (Node 22.18+ runs the TypeScript directly)
npm run dev       # website on http://localhost:3000, /api proxied to :8787
npm test          # 275 tests
```

Production without Docker: `npm run build && npm start` serves everything on port 3000. All settings in [`.env.example`](.env.example) are optional.

## Built by voice with Wispr Flow

Every instruction, feature idea and bug report for this build was spoken to an AI coding assistant through Wispr Flow, in Hinglish. Sakhi Didi, the clearer voice, the redesigned sign-up form and the stress tests that found nine bugs all started as spoken requests. Speaking everything out loud meant describing the product the way an SHG member experiences it, and switching between Hindi and English mid-sentence, exactly what Bolta Khata has to handle. The full note is in [`docs/SUBMISSION.md`](docs/SUBMISSION.md).

## Roadmap after the finale

- A 30-group pilot in two districts alongside the paper register (targets in [Impact](#impact-in-real-world-india))
- Real LokOS access through a State Livelihood Mission, replacing the sandbox's records interface
- On-device speech recognition for full offline use, and Bhashini for more Indian languages
- Missed-call / IVR mode so members with feature phones hear their own balance
- Real-phone tuning of the face check and voice differentiation built for this round (see above)
- Encrypted backup

## License

MIT
