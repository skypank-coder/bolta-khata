import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { appendEntries, computeBalances, verifyChain, type ChainReport, type LedgerEntry } from './lib/ledger';
import { completeVerification, initialState, resumeState, step, type Draft, type MeetingState, type Reply, type StepResult } from './lib/meeting';
import { DEMO_SCRIPT, render, SPEECH_LANG, type Rendered } from './lib/phrases';
import { milestoneOf } from './lib/coach';
import {
  cueError, cueListen, cueSaved, cueStamp, listen, micLevel, sharedMicOk, speak, stopSpeaking, sttSupported,
  type Heard, type ListenError, type ListenHandle,
} from './lib/speech';
import { buildDemoData, buildNewGroup, loadData, saveData, type AppData, type Lang } from './lib/store';
import { api, type Role } from './lib/api';
import { mergeLedgers } from './lib/sync';
import { reconnect } from './lib/recover';
import { isEcho } from './lib/echo';
import { getDeviceLang, setDeviceLang } from './lib/prefs';
import { getFeatures, getReceiptConsent } from './lib/features';
import { startClip, type Clip } from './lib/recorder';
import { getFace, saveReceipt, setMark, voicesOf, type Verified } from './lib/media';
import { parseIntent } from './lib/intent';
import { decideSpeaker, getTune, type VoiceDecision } from './lib/speakerMath';
import { newId } from './lib/ledger';
import type { Pending } from './lib/meeting';

export type Status = 'idle' | 'listening' | 'thinking' | 'speaking';
export type SyncStatus = 'local' | 'saved' | 'syncing' | 'offline' | 'error';

export interface KhataOptions {
  /** Where this group's copy lives on the phone. */
  storageKey?: string;
  /** A group saved in the cloud for a signed-in account. Without it, a local demo group. */
  remoteId?: string;
}

const SAVED_KEYS = new Set<Reply['key']>(['saved', 'loanSaved', 'present', 'closed', 'undone']);
const ERROR_KEYS = new Set<Reply['key']>(['notHeard', 'notUnderstood', 'loanNoCash', 'noLoanToRepay']);
/** In hands-free mode, silent turns before the app stops listening on its own. */
const MAX_SILENT_TURNS = 4;
const MONEY_TYPES = new Set(['savings', 'repayment', 'loan']);

/** The next answer will be the final "sahi hai" or the leader's "manzoor": worth keeping as a voice receipt. */
function awaitingYes(p: Pending | null): 'confirm' | 'approve' | null {
  if (!p) return null;
  if (p.kind === 'approveLoan') return 'approve';
  if (p.kind === 'confirm' && (!p.doubleCheck || p.stage === 2)) return 'confirm';
  return null;
}

export interface Exchange {
  id: number;
  heard: string;
  reply: Reply;
  rendered: Rendered;
}

export function useBoltaKhata(opts: KhataOptions = {}) {
  const storageKey = opts.storageKey ?? 'app';
  const remoteId = opts.remoteId;
  const [data, setData] = useState<AppData | null>(null);
  const [mstate, setMstate] = useState<MeetingState>(initialState);
  const [status, setStatus] = useState<Status>('idle');
  const [interim, setInterim] = useState('');
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [error, setError] = useState<ListenError | null>(null);
  const [level, setLevel] = useState(0);
  const [chain, setChain] = useState<ChainReport>({ ok: true, brokenAt: null, checked: 0 });
  const [stampKey, setStampKey] = useState(0);
  const [petalKey, setPetalKey] = useState(0);
  const [demoPlaying, setDemoPlaying] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(remoteId ? 'syncing' : 'local');
  const [role, setRole] = useState<Role>('owner');
  const [joinCode, setJoinCode] = useState<string | undefined>();
  /** Which member this account is, when she joined through her own invite. */
  const [memberId, setMemberId] = useState<string | undefined>();
  const [loadError, setLoadError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  /** Bumped when a voice receipt is saved, so the ledger screen shows its play button. */
  const [receiptsVersion, setReceiptsVersion] = useState(0);
  /** A loan waiting for the leader's face (or PIN): the camera screen is open while this is set. */
  const [verifyReq, setVerifyReq] = useState<{ draft: Draft } | null>(null);
  const verifyResolveRef = useRef<((r: { ok: true; method: Verified } | { ok: false }) => void) | null>(null);
  /** Last voice-match scores, for the debug view (thresholds can be tuned from settings). */
  const [voiceDebug, setVoiceDebug] = useState<(VoiceDecision & { heard: string; ms: number; error?: string }) | null>(null);

  const dataRef = useRef<AppData | null>(null);
  const stateRef = useRef<MeetingState>(initialState);
  const loopRef = useRef(false);
  const listenRef = useRef<ListenHandle | null>(null);
  const exchangeId = useRef(0);
  const demoRef = useRef(false);
  /** Recording got in the way of recognition on this phone: stop trying until the page reloads. */
  const recorderBrokenRef = useRef(false);

  const syncedRef = useRef(0);
  const membersRef = useRef('');
  const pushingRef = useRef(false);
  const pushAgainRef = useRef(false);
  const reconnectTriedRef = useRef(false);
  /** What the app last said aloud and when it finished, so its own voice coming back through the mic is ignored. */
  const lastSpokenRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const roleRef = useRef<Role>('owner');

  const commitData = useCallback((next: AppData) => {
    dataRef.current = next;
    setData(next);
    void saveData(next, storageKey);
  }, [storageKey]);

  /** Bring in the server's copy; keep anything this phone wrote that the server has not seen. */
  const pull = useCallback(async (local: AppData | null): Promise<AppData | null> => {
    if (!remoteId) return local;
    const r = await api.group(remoteId);
    roleRef.current = r.role;
    setRole(r.role);
    setJoinCode(r.joinCode);
    setMemberId(r.memberId);
    const settings = local?.settings ?? { lang: getDeviceLang(), handsFree: true, welcomed: true };
    const serverSeq = r.entries.at(-1)?.seq ?? 0;
    syncedRef.current = serverSeq;
    if (!local) {
      membersRef.current = JSON.stringify(r.group.members);
      return { group: r.group, ledger: r.entries, settings, syncedSeq: serverSeq, role: r.role };
    }
    const m = mergeLedgers(local.ledger, r.entries);
    setConflict(m.conflict);
    const keepLocalMembers = m.toPush.length > 0 || local.group.members.length > r.group.members.length;
    membersRef.current = JSON.stringify(r.group.members);
    return {
      ...local,
      group: { ...r.group, members: keepLocalMembers ? local.group.members : r.group.members },
      ledger: m.ledger,
      syncedSeq: serverSeq,
      role: r.role,
      tamperBackup: undefined,
    };
  }, [remoteId]);

  /** Send new entries (and member changes) to the server. Append-only; the server re-checks the chain. */
  const push = useCallback(async (): Promise<void> => {
    const d = dataRef.current;
    if (!remoteId || !d || roleRef.current !== 'owner' || d.tamperBackup) return;
    if (pushingRef.current) { pushAgainRef.current = true; return; }
    const entries = d.ledger.filter((e) => e.seq > syncedRef.current);
    const members = JSON.stringify(d.group.members);
    if (!entries.length && members === membersRef.current) { setSyncStatus('saved'); return; }
    pushingRef.current = true;
    setSyncStatus('syncing');
    try {
      const r = await api.sync(remoteId, syncedRef.current, d.group.members, entries);
      syncedRef.current = r.lastSeq;
      membersRef.current = members;
      const latest = dataRef.current;
      if (latest) { latest.syncedSeq = r.lastSeq; void saveData(latest, storageKey); }
      setSyncStatus('saved');
    } catch (e) {
      const err = e as { status?: number };
      if (err.status === 409) {
        // Another phone wrote first: take its entries, then try again.
        const merged = await pull(dataRef.current).catch(() => null);
        if (merged) { commitData(merged); pushAgainRef.current = true; }
      } else if ((err.status === 401 || err.status === 404) && !reconnectTriedRef.current) {
        // The server lost this session or group (a restart with an empty disk): put the phone's copy back, once.
        reconnectTriedRef.current = true;
        if (await reconnect(remoteId).catch(() => false)) {
          const merged = await pull(dataRef.current).catch(() => null);
          if (merged) { commitData(merged); pushAgainRef.current = true; }
          reconnectTriedRef.current = false;
        } else {
          setSyncStatus('error');
        }
      } else {
        setSyncStatus(err.status === 0 ? 'offline' : 'error');
      }
    } finally {
      pushingRef.current = false;
      if (pushAgainRef.current) { pushAgainRef.current = false; void push(); }
    }
  }, [commitData, pull, remoteId, storageKey]);

  // Load this group: the phone's copy first (works offline), then the server's.
  useEffect(() => {
    (async () => {
      let d = await loadData(storageKey);
      if (remoteId) {
        syncedRef.current = d?.syncedSeq ?? 0;
        // Until the server answers, trust the role this phone saw last time (offline followers stay view-only).
        if (d?.role) { roleRef.current = d.role; setRole(d.role); }
        try {
          d = await pull(d);
        } catch (e) {
          const code = (e as { code?: string }).code ?? 'error';
          if (!d) { setLoadError(code); return; }
          setSyncStatus(code === 'offline' ? 'offline' : 'error');
        }
      }
      d ??= await buildDemoData(getDeviceLang());
      d = { ...d, settings: { ...d.settings, lang: getDeviceLang(), ...(remoteId ? { welcomed: true } : {}) } };
      dataRef.current = d;
      const resumed = resumeState(d.ledger);
      stateRef.current = resumed;
      setMstate(resumed);
      setData(d);
      void saveData(d, storageKey);
      if (remoteId) void push();
    })();
  }, [pull, push, remoteId, storageKey]);

  // Every change is sent shortly after it is written; and again when the phone comes back online.
  useEffect(() => {
    if (!remoteId || !data) return;
    const t = setTimeout(() => void push(), 600);
    return () => clearTimeout(t);
  }, [data, push, remoteId]);
  // Followers (NGO, bank) watch live: new entries appear every few seconds, coins and all.
  useEffect(() => {
    if (!remoteId || role !== 'viewer') return;
    const tick = async () => {
      const before = dataRef.current;
      const merged = await pull(before).catch(() => null);
      if (!merged || !before || merged.ledger.length === before.ledger.length) return;
      const fresh = merged.ledger.slice(before.ledger.length);
      commitData(merged);
      const resumed = resumeState(merged.ledger);
      stateRef.current = resumed;
      setMstate(resumed);
      if (fresh.some((e) => ['savings', 'repayment', 'loan'].includes(e.type))) setStampKey((k) => k + 1);
      if (fresh.some((e) => e.type === 'meeting_close' || e.type === 'member_join')) setPetalKey((k) => k + 1);
    };
    const every = setInterval(() => void tick(), 4000);
    return () => clearInterval(every);
  }, [commitData, pull, remoteId, role]);

  useEffect(() => {
    if (!remoteId) return;
    const on = () => void push();
    window.addEventListener('online', on);
    const every = setInterval(on, 20000);
    return () => { window.removeEventListener('online', on); clearInterval(every); };
  }, [push, remoteId]);

  // Speaker ID: warm the voice model in the background, so the first nameless entry is not slow.
  useEffect(() => {
    if (!getFeatures().voiceId) return;
    let live = true;
    void voicesOf(storageKey).then((v) => {
      if (live && v.length && getFeatures().voiceId) void import('./lib/speaker').then((m) => m.loadSpeakerModel()).catch(() => {});
    });
    return () => { live = false; };
  }, [storageKey]);

  // Re-check the hash chain whenever the khata changes.
  useEffect(() => {
    if (!data) return;
    let live = true;
    verifyChain(data.ledger).then((r) => live && setChain(r));
    return () => { live = false; };
  }, [data]);

  // Show the live mic level only while listening.
  useEffect(() => {
    // The demo only pretends to listen: never ask for the microphone during it.
    if (status !== 'listening' || demoPlaying) { setLevel(0); return; }
    // On phones a second mic stream would take the mic away from speech recognition: the ring pulses on heard words instead.
    if (!sharedMicOk()) { setLevel(0.15); return; }
    let stop: (() => void) | null = null;
    let live = true;
    micLevel((l) => live && setLevel(l)).then((s) => { if (live) stop = s; else s(); });
    return () => { live = false; stop?.(); };
  }, [status, demoPlaying]);

  // Phones: no second mic stream, so the ring jumps whenever new words are heard, then settles.
  useEffect(() => {
    if (status !== 'listening' || demoPlaying || sharedMicOk() || !interim) return;
    setLevel(0.75);
    const t = setTimeout(() => setLevel(0.15), 220);
    return () => clearTimeout(t);
  }, [interim, status, demoPlaying]);

  const lang: Lang = data?.settings.lang ?? 'hi';

  /**
   * Understand and write one turn. Turns are queued one after another: two quick taps
   * must never both read the same ledger and overwrite each other's entry.
   */
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const understand = useCallback((heard: { text: string; alternatives?: string[]; confidence?: number }, voiceBlob?: Blob | null) => {
    const run = queueRef.current.then(async () => {
      const current = dataRef.current;
      if (!current) return null;
      if (remoteId && roleRef.current === 'viewer') return null; // view-only: never write
      // Voice differentiation: only for a money entry with no name said, and only as a hint.
      let speakerHint: string | undefined;
      if (voiceBlob) {
        const it = parseIntent(heard.text, current.group.members);
        const nameless = it.kind === 'entry' && !it.member.best && !it.member.ambiguous
          && (it.items.length > 0 || it.unassigned.length > 0 || it.missingAmount.length > 0);
        if (nameless) {
          const t0 = performance.now();
          try {
            const { embedClip } = await import('./lib/speaker');
            const enrolled = await voicesOf(storageKey);
            const result = await Promise.race([
              embedClip(voiceBlob),
              new Promise<never>((_, rej) => setTimeout(() => rej(new Error('model-not-ready')), 4000)),
            ]);
            const d = decideSpeaker(result.embedding, enrolled, getTune());
            speakerHint = d.memberId ?? undefined;
            setVoiceDebug({ ...d, heard: heard.text, ms: Math.round(performance.now() - t0) });
          } catch (e) {
            setVoiceDebug({ memberId: null, scores: [], top: 0, margin: 0, reason: 'none', heard: heard.text, ms: Math.round(performance.now() - t0), error: (e as Error).message });
          }
        }
      }
      // Face check gates loans only when it is switched on and the leader is enrolled (never in the demo player).
      const verifyLoans = getFeatures().faceCheck && !demoRef.current && !!(await getFace(storageKey));
      const r = step(stateRef.current, heard, { members: current.group.members, ledger: current.ledger, verifyLoans, speakerHint });
      stateRef.current = r.state;
      setMstate(r.state);
      let next = current;
      if (r.newMember) {
        next = { ...next, group: { ...next.group, members: [...next.group.members, r.newMember] } };
      }
      if (r.drafts.length) {
        next = { ...next, ledger: await appendEntries(next.ledger, r.drafts) };
      }
      const ms = milestoneOf(r.reply);
      if (ms && !demoRef.current && !next.settings.learned?.includes(ms)) {
        next = { ...next, settings: { ...next.settings, learned: [...(next.settings.learned ?? []), ms] } };
      }
      if (next !== current) commitData(next);
      return { r, next, added: next.ledger.slice(current.ledger.length) };
    });
    queueRef.current = run.catch(() => undefined);
    return run;
  }, [commitData, remoteId, storageKey]);

  /** The camera's answer, applied in the same queue as spoken turns. Only this can release a gated loan. */
  const applyVerification = useCallback((ok: boolean) => {
    const run = queueRef.current.then(async () => {
      const current = dataRef.current;
      if (!current) return null;
      const r: StepResult = completeVerification(stateRef.current, { members: current.group.members, ledger: current.ledger }, ok);
      stateRef.current = r.state;
      setMstate(r.state);
      let next = current;
      if (r.drafts.length) next = { ...next, ledger: await appendEntries(next.ledger, r.drafts) };
      if (next !== current) commitData(next);
      return { r, next, added: next.ledger.slice(current.ledger.length) };
    });
    queueRef.current = run.catch(() => undefined);
    return run;
  }, [commitData]);

  /** Called by the camera screen when it is done. */
  const resolveVerify = useCallback((res: { ok: true; method: Verified } | { ok: false }) => {
    const resolve = verifyResolveRef.current;
    verifyResolveRef.current = null;
    setVerifyReq(null);
    resolve?.(res);
  }, []);

  /** One turn of the conversation: understand, write, answer out loud. */
  const process = useCallback(async (
    heard: { text: string; alternatives?: string[]; confidence?: number },
    shownAs?: string,
    clip?: { blob: Blob; kind: 'confirm' | 'approve' } | null,
    voiceBlob?: Blob | null,
  ) => {
    setStatus('thinking');
    const done = await understand(heard, voiceBlob);
    if (!done) return null;
    let { r, next, added } = done;
    let verified: Verified | undefined;
    if (r.reply.key === 'faceAsk' && r.state.pending?.kind === 'verifyLoan' && !verifyResolveRef.current) {
      // Show what was heard, then open the camera. Listening pauses until the check is done.
      const askRendered = render(r.reply, next.settings.lang, next.group.members);
      const askId = ++exchangeId.current;
      setExchanges((xs) => [...xs.slice(-30), { id: askId, heard: shownAs ?? heard.text, reply: r.reply, rendered: askRendered }]);
      setStatus('thinking');
      const draft = r.reply.draft;
      const res = await new Promise<{ ok: true; method: Verified } | { ok: false }>((resolve) => {
        verifyResolveRef.current = resolve;
        setVerifyReq({ draft });
      });
      const after = await applyVerification(res.ok);
      if (!after) return null;
      ({ r, next, added } = after);
      if (res.ok) verified = res.method;
      shownAs = '📷';
    }
    // Awaaz ki Raseed: the group's own "sahi hai" / "manzoor", kept with the entries it confirmed.
    if (clip && (r.reply.key === 'saved' || r.reply.key === 'loanSaved')) {
      const entryIds = added.filter((e) => MONEY_TYPES.has(e.type)).map((e) => e.id);
      if (entryIds.length) {
        void saveReceipt({
          id: newId('vr'), group: storageKey, entryIds, blob: clip.blob, mime: clip.blob.type,
          ts: new Date().toISOString(), kind: r.reply.key === 'loanSaved' ? 'approve' : clip.kind, verified,
        }).then(() => setReceiptsVersion((v) => v + 1));
      }
    } else if (verified && r.reply.key === 'loanSaved') {
      // No voice clip (recording off or failed): still label the loan "face" or "PIN".
      const loan = added.find((e) => e.type === 'loan');
      if (loan) void setMark({ entryId: loan.id, group: storageKey, verified, ts: new Date().toISOString() }).then(() => setReceiptsVersion((v) => v + 1));
    }
    const rendered = render(r.reply, next.settings.lang, next.group.members);
    const id = ++exchangeId.current;
    setExchanges((xs) => [...xs.slice(-30), { id, heard: shownAs ?? heard.text, reply: r.reply, rendered }]);
    if (r.reply.key === 'closed' || r.reply.key === 'memberAdded') setPetalKey((k) => k + 1);
    if (SAVED_KEYS.has(r.reply.key)) {
      cueSaved();
      if (r.reply.key === 'saved' || r.reply.key === 'loanSaved') {
        setStampKey((k) => k + 1);
        setTimeout(cueStamp, 260); // lands with the stamp animation
      }
    } else if (ERROR_KEYS.has(r.reply.key)) {
      cueError();
    }
    setStatus('speaking');
    lastSpokenRef.current = { text: rendered.say, at: Date.now() };
    await speak(rendered.say, SPEECH_LANG[next.settings.lang]);
    lastSpokenRef.current = { text: rendered.say, at: Date.now() };
    return r;
  }, [applyVerification, storageKey, understand]);

  const stopLoop = useCallback(() => {
    loopRef.current = false;
    demoRef.current = false;
    setDemoPlaying(false);
    listenRef.current?.abort();
    listenRef.current = null;
    stopSpeaking();
    setInterim('');
    setStatus('idle');
  }, []);

  /** Hands-free conversation: listen, answer, listen again, until stopped. */
  const runLoop = useCallback(async () => {
    let silent = 0;
    while (loopRef.current) {
      const d = dataRef.current;
      if (!d) break;
      // Phones: let the speaker fall quiet before the mic opens, so it does not hear the app's own voice.
      if (!sharedMicOk() && Date.now() - lastSpokenRef.current.at < 700) await new Promise((res) => setTimeout(res, 700));
      if (!loopRef.current) break;
      setStatus('listening');
      setInterim('');
      // "Your turn" note only after the app has spoken, not again after every quiet pause.
      if (silent === 0) cueListen();
      const handle = listen(SPEECH_LANG[d.settings.lang], setInterim);
      listenRef.current = handle;
      // Voice receipt: record alongside recognition only when the answer is the final yes / approval.
      const yesKind = awaitingYes(stateRef.current.pending);
      const feats = getFeatures();
      // Speaker ID needs every sentence, but only when members' voices are enrolled.
      const voiceOn = feats.voiceId && !recorderBrokenRef.current && (await voicesOf(storageKey)).length > 0;
      // Only once the group has said yes to keeping the sound of their reply.
      const wantReceipt = !!yesKind && feats.voiceReceipt && getReceiptConsent(storageKey) === 'yes';
      // Recording alongside recognition is only safe where the mic can be shared (not on phones).
      const clipStart: Promise<Clip | null> | null = (wantReceipt || voiceOn) && !recorderBrokenRef.current && sharedMicOk()
        ? startClip().catch(() => null) : null;
      let heard: Heard;
      try {
        heard = await handle.result;
      } catch (e) {
        const err = e as ListenError;
        const clip = clipStart ? await clipStart : null;
        clip?.cancel();
        // The recorder may have taken the microphone from recognition (seen on some Android phones):
        // stop recording for good and listen again, without bothering anyone.
        if (clip && err !== 'aborted' && err !== 'mic-denied') { recorderBrokenRef.current = true; continue; }
        if (err !== 'aborted') { setError(err); cueError(); }
        loopRef.current = false;
        break;
      }
      const clip = clipStart ? await clipStart : null;
      const blob = clip ? await clip.stop() : null;
      if (!loopRef.current) break;
      setInterim('');
      if (!heard.text) {
        // Silence twice in a row while recording also suggests the recorder is in the way.
        if (clip && silent >= 1) recorderBrokenRef.current = true;
        // Pauses between speakers are normal. Only give up after a long quiet stretch.
        if (++silent >= MAX_SILENT_TURNS) { loopRef.current = false; break; }
        continue;
      }
      // The app's own reply heard back through the mic (common on phones): ignore it, keep listening.
      const last = lastSpokenRef.current;
      if (Date.now() - last.at < 15000 && isEcho(heard.text, last.text)) continue;
      silent = 0;
      setError(null);
      const r = await process(heard, undefined, blob && yesKind && wantReceipt ? { blob, kind: yesKind } : null, voiceOn ? blob : null);
      const handsFree = dataRef.current?.settings.handsFree ?? true;
      if (!r || !handsFree || r.state.phase === 'closed') loopRef.current = false;
    }
    listenRef.current = null;
    setStatus('idle');
  }, [process, storageKey]);

  const toggleTalk = useCallback(() => {
    if (loopRef.current || demoRef.current || status !== 'idle') { stopLoop(); return; }
    if (remoteId && roleRef.current === 'viewer') return;
    if (!sttSupported()) { setError('unsupported'); return; }
    setError(null);
    loopRef.current = true;
    void runLoop();
  }, [remoteId, runLoop, status, stopLoop]);

  /** Typed text or a tapped example: goes through exactly the same engine. */
  const say = useCallback(async (text: string, shownAs?: string) => {
    if (loopRef.current) stopLoop();
    await process({ text }, shownAs);
    setStatus('idle');
  }, [process, stopLoop]);

  const updateSettings = useCallback((patch: Partial<AppData['settings']>) => {
    if (patch.lang) setDeviceLang(patch.lang);
    const d = dataRef.current;
    if (d) commitData({ ...d, settings: { ...d.settings, ...patch } });
  }, [commitData]);

  const resetDemo = useCallback(async () => {
    stopLoop();
    const fresh = await buildDemoData(dataRef.current?.settings.lang);
    stateRef.current = initialState;
    setMstate(initialState);
    setExchanges([]);
    commitData(fresh);
  }, [commitData, stopLoop]);

  /** Start a real group of your own; members are then added by voice. */
  const startNewGroup = useCallback(async (name: string, village: string, openingCash: number) => {
    stopLoop();
    const settings = dataRef.current?.settings ?? { lang: 'hi' as Lang, handsFree: true };
    const fresh = await buildNewGroup(name, village, openingCash, settings);
    stateRef.current = initialState;
    setMstate(initialState);
    setExchanges([]);
    commitData(fresh);
  }, [commitData, stopLoop]);

  /** Show what happens if someone quietly changes an old amount in the khata. */
  const tamper = useCallback((index: number) => {
    const d = dataRef.current;
    if (!d || d.tamperBackup) return;
    const original = d.ledger[index];
    const ledger = d.ledger.map((e, i) => (i === index ? { ...e, amount: Math.max(0, e.amount - 1000) } : e));
    commitData({ ...d, ledger, tamperBackup: { index, entry: original } });
  }, [commitData]);

  const undoTamper = useCallback(() => {
    const d = dataRef.current;
    if (!d?.tamperBackup) return;
    const { index, entry } = d.tamperBackup;
    const ledger: LedgerEntry[] = d.ledger.map((e, i) => (i === index ? entry : e));
    commitData({ ...d, ledger, tamperBackup: undefined });
  }, [commitData]);

  /**
   * Play a whole meeting by itself on a fresh demo group: each member line is typed out
   * and spoken in a higher voice, then answered by the app, exactly as in a live meeting.
   */
  const playDemo = useCallback(async () => {
    stopLoop();
    const lang = dataRef.current?.settings.lang ?? 'hi';
    const fresh = await buildDemoData(lang);
    fresh.settings = { ...fresh.settings, ...dataRef.current?.settings };
    stateRef.current = initialState;
    setMstate(initialState);
    setExchanges([]);
    commitData(fresh);
    demoRef.current = true;
    setDemoPlaying(true);
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    for (const line of DEMO_SCRIPT[lang]) {
      if (!demoRef.current) break;
      setStatus('listening');
      for (let i = 1; i <= line.length && demoRef.current; i += 2) {
        setInterim(line.slice(0, i));
        await wait(28);
      }
      setInterim(line);
      await speak(line, SPEECH_LANG[lang], 1.02, 1.35);
      if (!demoRef.current) break;
      setInterim('');
      await process({ text: line });
      await wait(450);
    }
    demoRef.current = false;
    setDemoPlaying(false);
    setInterim('');
    setStatus('idle');
  }, [commitData, process, stopLoop]);

  const balances = useMemo(() => (data ? computeBalances(data.ledger) : null), [data]);

  return {
    data, lang, mstate, status, interim, exchanges, error, level, chain, balances, stampKey, petalKey,
    toggleTalk, say, updateSettings, resetDemo, tamper, undoTamper, stopLoop, playDemo, demoPlaying, startNewGroup,
    isDemo: !remoteId, syncStatus, role, readOnly: !!remoteId && role === 'viewer', joinCode, memberId, remoteId, loadError, conflict,
    storageKey, receiptsVersion, verifyReq, resolveVerify, voiceDebug,
    syncNow: push,
    lastExchange: exchanges[exchanges.length - 1] ?? null,
  };
}
