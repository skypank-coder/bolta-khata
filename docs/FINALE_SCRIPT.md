# Finale script

Two parts: **Part 1, the live demo** (Round 1: build depth, live reliability, voice-first flow, user fit) comes first. **Part 2, the pitch** (Round 2: market, edge and moat, technical depth, risks) comes second. Then prepared answers.

*Italics: what you say to the judges. "Quotes": what you say to the app, a little slowly.*

---

## Before you go on (15 minutes before)

- [ ] `fix/live-reliability` is merged into `main`, and the live site shows the new build.
- [ ] Open **https://bolta-khata.onrender.com** in **Chrome or Edge**, once, to wake it. Allow the microphone. Volume up.
- [ ] Open a **second browser** (or a phone) for the live view: you will paste the 6-letter group code there.
- [ ] Have the **try-to-break-it** page ready in a tab: `bolta-khata.onrender.com/#/parkho`.
- [ ] Backup if the mic or network fails: the tap-to-say buttons under *अब बोलिए*, then *बिना इंटरनेट डेमो → पूरी डेमो मीटिंग चलाइए* (plays a whole meeting by itself).
- [ ] Keep the face check and voice hint switches **off** for the live demo (they need tuning on the demo device).

---

## Part 1: the live demo (5 minutes) · Round 1, priority 1

### 0:00–0:30 · Who it is for (user fit)
*"Nine crore women in India save in Self-Help Groups. Every week, 10 to 15 of them sit together and hand over money, and one woman writes it in a register that often only she can read. Everyone else has to trust her. The meeting already happens out loud. Saakshi, which means witness, makes the record happen out loud too: the whole group is the witness."*

### 0:30–0:45 · One click in
Press **▶ एक क्लिक में आज़माइए**, then **छोड़िए** when Sakhi starts.
*"A real group: twelve members, fourteen months of history, saved online. Now only my voice."*

### 0:45–2:45 · The meeting, by voice (voice-first flow)
Press the mic once; it keeps listening.

| Say | It does | You add |
|---|---|---|
| "मीटिंग शुरू करो" | Meeting opens | |
| "मैं मीना हूँ" → "राधा हाज़िर" → "सुनीता" | Seats fill; *"सुनीता कुमारी या सुनीता यादव?"* | *"Two Sunitas. It asks; it never guesses."* |
| "यादव" → "हाज़िरी पूरी" | Attendance closed | |
| "मैं मीना, दो सौ रुपये बचत" | Reads back, words light up | *"Read back to the whole group, before anything is written."* |
| "हाँ रुको एक मिनट" | *"ठीक है, रुकते हैं"*, nothing saved | *"A yes with a wait is not a yes."* |
| "सही है" | सही stamp, coins into the pot | *"Only now is it written and locked to the entry before it."* |
| "राधा को ढाई हज़ार लोन" | Shows cash before and after; asks the leader | |
| "मंज़ूर" | Loan recorded | *"Only the leader's word releases a loan, and only if the cash is there."* |
| "मेरा कितना जमा है?" | Speaks her savings and loan | *"Any member can ask, and hear it herself."* |
| "मीटिंग बंद करो" → "हाथ में अठारह हज़ार एक सौ है" | *"₹100 कम है"*, recorded | *"Cash not matching the book is where SHG money goes missing. Now it is checked every meeting."* |
| "सही है" | Summary, petals, report and receipts | |

The numbers: the trial group starts with ₹20,500; after ₹200 savings and the ₹2,500 loan it holds ₹18,200, so saying 18,100 shows "₹100 short".

### 2:45–3:45 · What is under it (build depth)
Switch to the **try-to-break-it** tab. Type **"not approved"**, then **"Sunita ko do hazaar do"**.
*"The only API we use is the browser's speech-to-text. Everything after that is our own engine, on the phone: spoken money like dedh hazaar and paune do hazaar, 91,000 amounts tested; names as recognisers hear them; Hindi, Marathi and English in one sentence. This page shows the words it heard, what it understood, and which safety rule decided. 'Not approved' moves no money. In 'Sunita ko do hazaar do', it reads ₹2,000, because the last 'do' means 'give', not two rupees; and since this group has two Sunitas, it asks which one before anything else."*
Press the **tamper** button. *"Change one old amount and the chain check stops at exactly that entry. Our server re-checks it on every sync, even from the owner."*

### 3:45–4:30 · Hand it over (live reliability)
*"Please try to break it. Say anything: in Hindi, English or Marathi, a wrong name, a loan bigger than the cash box, 'ruko', silence."*
Let them. If they want something to try, offer from the list below. While they do:
*"275 automated tests, including 600 random noisy meetings checked after every sentence. And it is built for real conditions: it works offline and syncs later; if our free server restarts empty, the phone puts the group back with the same chain; Firefox or iPhone users are told up front to use Chrome or the buttons."*

### 4:30–5:00 · Close
Open the group code (☰ menu) in the second browser. *"An NGO worker or bank officer follows the group live with this code."* Then:
*"Saakshi. Speak, listen, sahi hai."*

**If short on time:** cut the live view (4:30) and the tamper button. **Never cut** the read-back, "ruko" and "sahi hai": that is the product.

### What mentors may try (checked against the engine)

| They say | It answers |
|---|---|
| "not approved" / "manzoor nahi hai" | Not saved, asks again |
| "haan lekin Rekha ka bhi" | "First tell me: right or wrong?" |
| "nahi 600 hai" | Reads back ₹600, waits |
| "do sau rupaye bachat" | "Your name? Whose money is this?" |
| "Priya 500 bachat" (not a member) | Asks whose money it is |
| "Radha ko pachaas hazaar loan" | "The group only has ₹20,500. It cannot give this loan." |
| "Meena 20000 bachat" | "This is a large amount. Is that right?" |
| "Meena deposited five hundred" / "मी मीना, शंभर रुपये बचत" | Understood |
| "group ke paas kitna paisa hai" | Cash, savings and loans out |
| "what is the weather" / silence | "I did not understand…" / "I could not hear clearly…" |

**One known edge:** "galti ho gayi, wapas lo" is not read as undo ("wapas" means repayment here); it asks for a name. To undo, say **"pichli entry hatao"** or **"undo"**. If a mentor finds it, say so plainly: *"Good catch. Nothing was saved, because nothing saves without sahi hai. The undo words are 'pichli entry hatao'."*

### If something fails live
- **Mishears:** say "ग़लत है" and repeat. *"That is the safety net working."*
- **Mic or recognition fails:** tap the lines under *अब बोलिए*; they do the same as speaking.
- **Network fails:** the meeting keeps working on the phone; show the sync label turning back to "सुरक्षित, ऑनलाइन" later.
- **Site will not load:** run the offline demo, or `docker compose up` on the laptop.

---

## Part 2: the pitch (5 minutes) · Round 2, priority 2
About a quarter of the time on each judged area. Slide numbers match `docs/Saakshi-Pitch-Deck.pdf`.

### Problem and market (0:00–1:15) · slides 1, 2, 11
*"In every Self-Help Group meeting, one woman writes the register and everyone else has to trust her. Members cannot check their own entries, mistakes surface months later, cash rarely matches the book, and messy books cost the group bank credit. LokOS, the government app, is typed by the same bookkeeper, so the same one woman stays in control."*
*"Five people feel this at every meeting: the member, the bookkeeper, the leader, the NGO resource person, and the bank."*
*"About 90 lakh groups and 9 crore women. Groups never pay; Missions, NGOs and banks pay ₹600 per group per year for the dashboard, live view and reports. That is a ₹540 crore a year market, ₹210 to 270 crore in the Hindi and Marathi states where it works today, and our 3-year target of 50,000 groups is about ₹3 crore a year."*

### Competitive edge and moat (1:15–2:30) · slides 4, 9
*"Why voice? Most members cannot read a screen, but every woman can speak and listen. Reading each entry aloud makes the whole group the checker. A typing app cannot do that."*
*"Against paper and LokOS, the bookkeeper records and nobody checks until weeks later. Against a general voice AI app, a model can guess an amount and you pay per minute. In Saakshi each member speaks her own entry, the whole group hears it before it is saved, and fixed rules decide, at zero cost per meeting."*
*"What gets harder to copy every week: 'sahi hai' becomes how the group meets; the locked history grows into the record a bank reads before lending; resource persons follow all their groups on one dashboard; and our Indian-speech know-how lives in tests. Honestly, a funded team could rebuild the code in months. The moat is groups using it every week, which is why the pilot comes first."*

### Technical depth (2:30–3:45) · slides 5, 7, 8
*"AI listens, rules decide, the ledger proves it. Speech-to-text is the browser's; everything after it is ours and runs on the phone: spoken money like dedh hazaar and paune do hazaar, names as recognisers hear them, Hindi, Marathi and English in one sentence. Only a clean yes saves. It asks instead of guessing. Every entry is chained to the one before, and the server re-checks the chain."*
*"275 automated tests: 91,000 spoken amounts, 600 random noisy meetings, 98 off-script sentences, whole meetings in three languages. It works offline, and if the server loses its data, the phone puts it back. Try to break it yourself at bolta-khata.onrender.com/#/parkho."*

### Risks and challenges (3:45–4:45) · slides 14, 15, 16
*"The hardest risks are about people, not code. The bookkeeper may resist: she keeps her role by running the phone, and shared checking stops her being blamed for every mismatch. Members may feel shy: every step also has a button, and the resource person runs the first meetings. Institutions buy slowly: we start with NGOs and use pilot numbers as proof. If LokOS adds voice, we work with it: LokOS export, or our engine inside it."*
*"On the product side: speech can mishear in a noisy room, so nothing saves without the group's sahi hai, and real-room accuracy is a pilot measure. Women's money records, voices and faces are personal data under the DPDP Act: voice and face stay on the phone, with consent, and can be deleted. If browser speech becomes paid, it is about ₹5 to 15 a meeting, and on-device models bring it back to zero."*
*"And the biggest one: no real group has used it yet. So the ask is a 30-group pilot next to the paper register, with clear targets: 80% of members know their balance, under 2% mismatch, under 30 minutes a meeting, 70% still using it after three months."*

### Close (4:45–5:00) · slide 19
*"We are asking for an NGO or State Livelihood Mission partner for that pilot, and introductions to banks that lend to Self-Help Groups. Saakshi: speak, listen, sahi hai."*

---

## Prepared answers

**Why not use an LLM?** *"An LLM can invent an amount and costs money per minute. For money we want the same sentence to give the same answer every time, offline, for free. AI is used where it helps: speech-to-text, and an optional on-phone voice hint that never saves on its own."*

**What if LokOS adds voice?** *"Then more women benefit, and we would rather be inside it than against it. What we add is the group read-back and the locked history; we already plan LokOS-format export."*

**Have you tested with real SHGs?** *"Not yet, and we say so on the risks slide. Everything is tested in code and in the browser. That is exactly why the ask is a 30-group pilot with targets."*

**Who pays?** *"Never the group. Missions, NGOs and banks, about ₹600 per group per year, for the dashboard, live view and reports. Cost to serve is near zero: no AI or speech fees."*

**Noisy room, many voices?** *"One entry per turn, read back by name; a wrong one is caught at 'sahi hai'. Every step has a button. Real-room accuracy is something the pilot will measure."*

**Why would the bookkeeper agree?** *"Today she is blamed for every mismatch and writes everything twice. With Saakshi she runs the meeting, the group shares the checking, and the report and receipts are made for her."*

**Privacy?** *"The server keeps only the ledger. Voice clips, face data and voice profiles stay on the phone, need consent and can be deleted. PINs are stored only as hashes."*

**What happens if your server goes down?** *"The meeting carries on; the ledger is on the phone and syncs later. If the server comes back empty, the phone restores the group with the same chain."*

**Why the name change?** *"Many teams used 'bolta khata'-style names. Saakshi means witness: in an SHG meeting the whole group is the witness. The live address still says bolta-khata so existing links keep working."*
