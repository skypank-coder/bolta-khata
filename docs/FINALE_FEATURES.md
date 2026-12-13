# Finale features: what works, what is not yet tested, and how to test on a phone

All five features are **on from the start** and each sits behind its own switch in **☰ menu → ✨ नई सुविधाएँ (New features)**. Nothing personal is recorded until someone says yes: the leader agrees before her face is added, each member agrees before her voice is recorded, and the group is asked once on the meeting screen before any voice receipt is kept. With all switches off, the app behaves exactly as before (checked in Chrome: a full spoken meeting saves the same entries and stores no audio). Voice and face data stay in a separate on-phone database (`bolta-khata-media`), linked to ledger entries only by entry id. The ledger's hash format and the server sync are unchanged. Every new screen and spoken line is in Hindi, Marathi and English.

Plus one safety fix that is always on (step 0): **only a clean yes saves.**

---

## 0. Only a clean yes saves (always on)

**What changed.** A read-back is confirmed only when every word is a yes-word or a harmless filler ("haan ji, bilkul sahi hai didi"). Any *nahi / galat* anywhere rejects. *Ruko, wait, ek minute, thamba* never confirm or approve; the app says "ठीक है, रुकते हैं" and the question stays open. A yes heard only in the recogniser's *other guesses* no longer confirms chatter.

**Tested (automated, 28 cases):** "ek minute ruko ji", "haan ruko galat hai" and "manzoor nahi hai" do not save; "मंज़ूर नहीं है", "ruko manzoor", "थांबा", "रुको जी" do not save; clean yeses in Hindi, Marathi and English still save; the 600 random noisy meetings in the stress test still pass.

**On a phone:** start a meeting, say "Meena do sau bachat", then "ek minute ruko". It should wait. Then say "haan sahi hai": saved.

## 1. Awaaz ki Raseed (voice receipt)

**What it does.** While the group gives the final "sahi hai" or the leader says "manzoor", the phone records a few seconds of audio (at most 8 s). If that answer saves entries, the clip is kept with those entries. The Ledger page shows **▶ आवाज़ की रसीद** on each of them. Delete all clips from settings.

**Safety for recognition.** Recording runs next to speech recognition only for that one answer. If recognition fails while recording (seen on some Android phones), the app stops recording for the rest of the session and listens again, silently.

**Tested in Chrome (fake microphone, scripted recogniser):** a full meeting stored 2 clips (Meena's "हाँ सही है", the leader's "मंज़ूर"), each linked to its entry, and the play button works. With the switch off, no audio is recorded.

**Not yet tested:** a real Android phone. Whether the recorder and Chrome's recogniser share the microphone there is the main unknown; the fallback above is built for it.

**On a phone:** turn on *आवाज़ की रसीद* (accept the consent), run a meeting by voice, confirm one entry, open **खाता**, press ▶.

## 2. Meri Passbook

**What it does.** A **पासबुक** tab: one page per member, built only from the ledger. Months in the group, meetings attended of meetings held, total savings, loans taken and repaid in full, amount repaid, loan outstanding, recent entries (with voice receipts and face/PIN labels when those switches are on), and whether the ledger chain is intact. Demo groups are marked **डेमो डेटा**. A 🔊 button reads the passbook aloud. It says plainly that it is **not a credit score**, and it does not claim any bank accepts it.

**Tested:** unit tests (reversed entries left out, months counted, loans repaid in full, carried-over register figures marked); in Chrome, the page shows the demo label and the voice-receipt button for Radha's loan.

**On a phone:** turn on *मेरी पासबुक*, open the tab, pick a member, press 🔊.

## 3. Face check before a loan

**What it does.** With the switch on **and the leader enrolled**, the leader's "manzoor" no longer releases a loan. The camera opens; the loan is written only when her face matches on 3 frames **and** she blinks once (a basic liveness check), within 12 seconds. After 2 failed attempts, her PIN (4–6 digits, kept only as a salted PBKDF2 hash) is offered; 3 wrong PINs cancel. A failed or cancelled check moves no money. The loan entry is labelled **🙂 चेहरे से पक्का** or **🔢 PIN से पक्का**. The demo player is never gated.

Face matching uses `@vladmandic/face-api` with models served from this app (`/models/face`, about 6.8 MB, downloaded only when the face check is first used). Only a 128-number face descriptor is kept, never a photo.

**Tested:** unit tests (nothing spoken can release a gated loan, a failed check leaves the money, "nahi" cancels, PIN hashing and weak-PIN refusal, blink detection needs open → closed → open and a still photo never blinks). In Chrome with a fake camera: "मंज़ूर" opened the camera instead of saving, all six model files loaded from our server, two failed attempts led to the PIN, a wrong PIN was refused, the right PIN released the loan, and the ledger showed "PIN से पक्का".

**Not yet tested:** **a real face.** Chrome's fake camera has no face in it, so enrolment, matching and the blink check have not been tried with a person. The match distance (0.5) and the blink thresholds may need tuning on the phone you will use; turn on the debug switch to see the distance and eye values live.

**On a phone:** turn on *लोन से पहले चेहरे की जाँच*, press **📷 नेता का चेहरा जोड़िए**, tick consent, look at the camera, then set a PIN. In a meeting: "Radha ko dhai hazaar loan", "manzoor", look and blink. Try with another person's face (should fail), then use the PIN.

## 4. Voice differentiation

**What it does.** Enrol members with 30 seconds of reading each (consent per member). In a meeting, every sentence is recorded on the phone. When a money entry is said **without a name** ("do sau rupaye bachat"), the voice is compared on the phone with `Xenova/wavlm-base-plus-sv` (`@huggingface/transformers`). A name is filled only when the best score is at least 0.80 **and** at least 0.10 ahead of the next member; the app then says *"नाम नहीं बोला, आवाज़ से लगा: मीना देवी।"*, reads the entry back, and waits for "sahi hai". Otherwise it asks *"आपका नाम?"*. A spoken name always wins. **Nothing is ever saved on a voice match alone.** The debug switch shows every member's score and lets you change both thresholds.

The ONNX runtime is served from this app (`/models/ort`). The model weights (about 100 MB) come once from the free Hugging Face hub (no key) and are then cached by the browser; audio never leaves the phone.

**Measured (5 voices, nameless phrases, in Chrome through the real enrolment screen and a WAV file as the microphone):**

| Spoken by | Decision | Best score, lead over next |
|---|---|---|
| Enrolled woman (Aarohi as Meena) | filled "Meena", read back | 0.95, +0.42 |
| Enrolled man (Manohar as Radha) | asked the name | 0.92, +0.02 (too close) |
| Enrolled man (Madhur as Rekha) | asked the name | 0.93, +0.03 (too close) |
| **Not enrolled** woman (Swara) | **filled "Meena" (wrong)** | 0.97, +0.41 |
| Not enrolled real recorded voice | asked the name | 0.64 (too low) |

Each decision took 0.9 to 1.5 seconds. **Two limits, stated plainly:** similar voices (here two male synthetic voices) are not told apart, so the app asks; and a voice that was never enrolled can be mistaken for an enrolled one. That is exactly why the guess is always said out loud and needs "sahi hai". These were synthetic (TTS) voices plus one real recording; real members need to be tested.

**On a phone:** turn on *आवाज़ से पहचान* and the debug switch, enrol 3 members, then in a meeting say "do sau rupaye bachat" without a name, once per member, and watch the scores. Raise *minMargin* if it guesses wrong, lower *minScore* if it never fills.

## 5. Invite members (सदस्यों को बुलाइए)

The leader turns on *सदस्यों को बुलाइए* and opens the member list (📲 in the top bar). Each member has an **Invite** button that makes her own link, valid for 7 days. The leader can:

- send it on **WhatsApp** (straight to her chat if her number is typed in; the number is not saved),
- show a **QR code** she scans with her phone camera,
- or read out the **8-letter code**, which she can type on the sign-in page.

The member opens the link without needing an account, sees which group invited her and what she will see, and can press 🔊 to hear it. She then says **yes** (making a mobile + PIN account if she has none) or **no**. After joining she lands on **her own passbook**, view-only: she cannot write to the ledger or invite anyone, and she can leave from the menu.

The leader's list shows each member's status live: not invited, invite sent, joined, said no, cancelled, expired. **Remove** takes her access away. Making a new link cancels the old one, so a forwarded link stops working.

Kept apart from the ledger: invites live in their own server tables (`member_invites`, `member_links`); the hash format and sync are unchanged. Codes are 8 characters (about a trillion possibilities) and one address gets 60 wrong tries per 10 minutes.

**Tested:** 5 server tests over real HTTP plus 3 for the WhatsApp link and message (the full flow, decline, a new link replacing the old one, expiry, the leader cannot accept her own invite, a member already joined from another account, outsiders refused, a member leaving, guessing cut off). In Chrome, with two separate browsers: the leader invites, the member accepts on a 390 px phone screen and lands on her passbook, and the leader's list turns to "joined" within 5 seconds. **Not yet tested** on a real phone's WhatsApp.

---

## How these were checked

- `npm test`: 244 tests (was 159), including 98 off-script sentences, whole meetings in natural Hindi, Marathi and English, and 8 tests for the try-to-break-it page.
- `npm run build`, and `docker compose up --build`: the container serves the app, the face models, and the speech runtime with the right content types (`.mjs` as JavaScript, `.wasm` as WebAssembly; this was a real bug found while testing and fixed).
- Chrome end-to-end runs: live meeting with switches off (unchanged), voice receipts, passbook, face check to PIN, voice enrolment and identification, and the built-in demo player with every switch on (plays through, no camera).
- The new face and voice code loads only when used: the offline pre-download is 450 KB (it was 386 KB).
