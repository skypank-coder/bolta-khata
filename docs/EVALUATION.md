# Bolta Khata against the judging criteria

Two rounds, two rubrics. **Round 1 (live product) comes first; Round 2 (pitch) second.** Each criterion below says where it stands, the proof a judge can check, and what is still open.

Status key: ✅ strong · 🟡 covered, with a known gap · ❌ missing

---

## Round 1: the product (priority 1)

| Criterion | Weight | Status | One-line verdict |
|---|---|---|---|
| Build depth | 50% | ✅ | Everything after speech-to-text is our own engine, data and fallbacks, with 275 tests |
| Live reliability | 20% | ✅ | Off-script phrases tested; survives a server wipe; awake when opened; honest about weak browsers |
| Voice-first flow | 15% | ✅ | The whole meeting runs by voice; sign-up and group setup are still typed |
| User fit for voice | 15% | ✅ | Women who cannot read the register; voice makes the group the checker |

### Build depth (50%) ✅
**The only outside API is the browser's speech-to-text.** Everything after the words arrive is ours, on the phone, with no AI model and no key.

| What we built | Proof |
|---|---|
| Spoken money: *dedh hazaar, dhai sau, saade teen hazaar, paune do hazaar*, all 99 irregular Hindi numbers, Marathi, English, digits, Indian grouping | 91,000 amounts round-trip in tests · [`numbers.ts`](../src/lib/numbers.ts) |
| Names as recognisers hear them (Sunita = Suneeta = सुनीता), and asks when two sound alike | [`phonetic.ts`](../src/lib/phonetic.ts) |
| Devanagari and Hinglish in one sentence, with schwa deletion | [`translit.ts`](../src/lib/translit.ts) |
| Intent rules and a pure meeting state machine (`step(state, heard, ledger)`) | [`intent.ts`](../src/lib/intent.ts) · [`meeting.ts`](../src/lib/meeting.ts) |
| Safety rules: only a clean yes saves, no means no, wait is never yes, large amounts confirmed twice, no loan beyond the cash box, the leader's "manzoor" | 98 off-script sentences · [try-to-break-it page](https://bolta-khata.onrender.com/#/parkho) shows the rule that decided |
| Hash-chained ledger, re-verified by the server on every sync | [`ledger.ts`](../src/lib/ledger.ts) · [`server/app.ts`](../server/app.ts) |
| Fallbacks: buttons for every spoken step, offline ledger, Hindi voice for Marathi, phone restores a wiped server, PIN after face, "aapka naam?" when the voice match is unsure | [`recover.ts`](../src/lib/recover.ts) and the README |
| 275 tests: 600 random noisy meetings checked after every sentence, whole meetings in 3 languages, API over real HTTP | `npm test` |

**Open:** nothing blocking. On-device speech (so recognition also works offline) is on the roadmap.

### Live reliability (20%) ✅
Mentors will use it themselves, off-script. What holds up, checked against the real engine:

| A mentor says | Bolta Khata does |
|---|---|
| "not approved" / "manzoor nahi hai" after a loan | Not saved; asks again |
| "haan ruko ek minute" during a read-back | Waits; nothing saved |
| "haan lekin Rekha ka bhi" | "First tell me: right or wrong?" Nothing saved |
| "nahi 600 hai" | Reads back the corrected ₹600; still waits for yes |
| "Sunita 300 bachat" (two Sunitas) | "Sunita Kumari or Sunita Yadav?" |
| "do sau rupaye bachat" (no name) | "Your name? Whose money is this?" |
| "Priya 500 bachat" (not a member) | Asks whose money it is; never invents a member |
| "Radha ko pachaas hazaar loan" | "The group only has ₹20,500. It cannot give this loan." |
| "Meena 20000 bachat" | Read back with "This is a large amount" |
| "Meena deposited five hundred" / "मी मीना, शंभर रुपये बचत" | Understood in English and Marathi |
| "what is the weather today" / silence | "I did not understand…" / "I could not hear clearly…" Nothing written |

Built this round:
- **Survives a server restart.** The free host can come back with an empty disk; the phone puts back every group it owns with the same hash chain, and a guest trial gets its session back by itself, even mid-meeting. Tested over real HTTP and in the browser.
- **Awake when opened.** The server pings its own public address every 10 minutes on Render; the GitHub ping is a backup.
- **Honest about weak browsers.** Firefox (no recognition) and iPhone, Safari or Brave (unreliable) get a banner before the mic is pressed, pointing to Chrome or Edge and the tap-to-say buttons.

**Open (known, say it if asked):**
- "galti ho gayi, wapas lo" is not read as undo ("wapas" means repayment to the engine); it asks for a name instead. Use **"pichli entry hatao"** or **"undo"**.
- A phone-and-PIN account must be made again after a server wipe (the PIN is never kept on the phone); its groups then come back. A paid disk removes this.
- Recognition quality in a real, noisy village room has not been measured yet; that is a pilot target.

### Voice-first flow (15%) ✅
- The **whole meeting** runs by voice, hands-free from "meeting shuru karo" to "meeting band karo": attendance, savings, repayments, loans with approval, corrections, balance questions, the cash count, a new member.
- **Voice is the safety step**: every entry is read back to the group and saved only after "sahi hai".
- The coach shows the next words to say; Sakhi Didi explains each screen aloud; help cards read themselves.

**Open:** sign-up, group creation and the invite flow are typed or tapped. They happen once; the weekly task is voice.

### User fit for voice (15%) ✅
- **User:** the 10–15 women at a weekly Self-Help Group meeting (9 crore+ women, about 90 lakh groups); many cannot read the register written about their money.
- **Pain:** one bookkeeper writes; everyone else must trust her; errors surface months later; messy books cost bank credit.
- **Why voice wins:** the meeting already happens out loud. Reading each entry aloud makes the whole group the checker; a screen cannot do that for women who do not read. Any member can ask "mera kitna jama hai?", and with an invite she has her own passbook on her own phone.

**Open:** no quotes from real SHG members or NGO staff yet (see Round 2).

---

## Round 2: the pitch (priority 2)

| Criterion | Weight | Status | Where in the deck |
|---|---|---|---|
| Problem and market opportunity | 25% | 🟡 | Slides 1–4, 11–12 |
| Competitive edge and adoption potential | 25% | ✅ | Slides 4, 8, 9, 12, 17–18 |
| Technical depth and relevance | 25% | ✅ | Slides 5–8, 10 |
| Risks and challenges | 25% | ✅ | Slides 13–16 |

### Problem and market opportunity 🟡
- Clear problem (slide 1), five people with five pains (slide 2), why voice (slide 4).
- Market in groups **and rupees** (slide 11): ~₹540 crore a year total, ₹210–270 crore in the Hindi and Marathi states, ~₹3 crore at the 3-year target, at ₹600 per group per year paid by institutions.
- **Gap:** no field evidence. Two or three short quotes from SHG members, a bookkeeper or an NGO worker on slide 1 or 2 would lift this criterion more than anything else left.

### Competitive edge and adoption potential ✅
- Slide 9 compares paper, LokOS and bank apps, a general voice AI app and Bolta Khata on who records, who checks and what decides the amount.
- Moat: the "sahi hai" habit in the meeting, a locked history that grows into the record banks read, distribution through resource persons, the Indian-speech test corpus, ₹0 per meeting. It says honestly that code alone is not the moat.
- Adoption: one-click trial, Sakhi onboarding, one phone per group, pilot with clear targets (slides 17–18).

### Technical depth and relevance ✅
- The engine, the safety rules, the hash chain, offline sync and the try-to-break-it page (slides 5–8, 10), with 275 tests (slide 7).

### Risks and challenges ✅
- Third-party dependencies with cost and fallbacks (slides 13–14).
- People and market risks (slide 15): bookkeeper resistance, shy members, no phone or data, slow institutions, LokOS, no field use yet.
- Product, data and law (slide 16): mishearing, overlapping voices, a wrong yes, DPDP Act 2023, server data loss, lost phone, loan misuse.

---

## Before the finale

1. **Merge `fix/live-reliability` into `main`** so the live site gets the restart recovery, the banner and the self-ping.
2. Open the live link 10 minutes early in Chrome or Edge, once, to wake it.
3. If you can, add 2–3 real quotes to slides 1–2 and regenerate the PDF.
4. Rehearse with [`FINALE_SCRIPT.md`](FINALE_SCRIPT.md).
