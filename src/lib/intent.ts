import { findAmounts, tokenize, type NumberSpan } from './numbers';
import { matchMember, type MatchResult, type NamedMember } from './phonetic';
import { fold, hasDevanagari, transliterate } from './translit';

/**
 * Turns one spoken sentence (Hindi, Marathi, English or a mix, in Devanagari or Roman)
 * into what the speaker wants. Rule-based on purpose: it runs offline, in milliseconds,
 * and never invents an amount.
 */

export type MoneyType = 'savings' | 'repayment' | 'loan';

export interface MoneyItem {
  type: MoneyType;
  amount: number;
}

export type Intent =
  | { kind: 'start' }
  /** "Haziri poori" closes attendance; "sab aa gaye" / "everyone is present" also marks every member present. */
  | { kind: 'attendanceDone'; everyone?: boolean }
  | { kind: 'end' }
  | { kind: 'confirm' }
  | { kind: 'reject'; correction?: EntryIntent }
  /** "ruko", "ek minute", "wait": hold on, never a yes. */
  | { kind: 'wait' }
  | { kind: 'approve' }
  | { kind: 'undo' }
  | { kind: 'help' }
  | { kind: 'repeat' }
  | { kind: 'queryGroup' }
  | { kind: 'cashCount'; amount: number }
  | { kind: 'addMember'; name: string }
  | { kind: 'querySelf'; member: MatchResult; selfRef: boolean }
  | EntryIntent
  | { kind: 'name'; member: MatchResult }
  | { kind: 'amountOnly'; amount: number }
  | { kind: 'unknown' };

export interface EntryIntent {
  kind: 'entry';
  member: MatchResult;
  /** Speaker said "main", "mera", "mi": the entry is about herself. */
  selfRef: boolean;
  items: MoneyItem[];
  /** Amounts heard without a type word ("Meena 500"). */
  unassigned: number[];
  /** Type words heard without an amount ("Meena ki bachat"). */
  missingAmount: MoneyType[];
}

const w = (list: string[]) => new Set(list.map(fold));

const KEYWORDS: Record<MoneyType, Set<string>> = {
  savings: w(['bachat', 'bachaat', 'bachatt', 'jama', 'saving', 'savings', 'deposit', 'bachhat', 'bacht', 'deposited', 'deposits',
    'saved', 'jamaa']),
  repayment: w(['kist', 'kisht', 'kishti', 'kisth', 'qist', 'kistt', 'emi', 'installment', 'instalment', 'hapta', 'hafta',
    'repay', 'repayment', 'chukaya', 'chukayi', 'chukaye', 'chukana', 'wapas', 'vapas', 'lautaya', 'parat', 'repaid', 'repays',
    'repaying', 'returned', 'chukai', 'chukti', 'installments', 'instalments']),
  loan: w(['loan', 'lon', 'lone', 'rin', 'karj', 'karz', 'karja', 'udhaar', 'udhar', 'borrow', 'credit']),
};

const CONFIRM = w(['sahi', 'sahee', 'haan', 'han', 'ha', 'haa', 'hanji', 'haanji', 'theek', 'thik', 'yes', 'ok', 'okay', 'bilkul',
  'barobar', 'ho', 'correct', 'right', 'ji', 'jee', 'hoy', 'sach', 'yeah', 'yep', 'yup', 'ya', 'yah', 'sure', 'haa ji']);
const REJECT = w(['galat', 'galath', 'nahi', 'nahin', 'nai', 'na', 'no', 'nako', 'chuk', 'chuki', 'wrong', 'mat', 'galti',
  'not', 'dont', 'nope', 'never', 'reject', 'rejected', 'deny', 'denied', 'incorrect', 'mana', 'nakar']);
/** Words that ask the app to hold on. They never count as a yes, even next to "haan" or "ji". */
const WAIT = w(['ruko', 'rukiye', 'rukie', 'ruk', 'ruka', 'rukna', 'rukho', 'rukjao', 'rukiyega', 'thamba', 'thamb', 'thambaa',
  'thaamba', 'thamb', 'thambva', 'thanba', 'thaanbaa', 'thanbaa', 'thanb', 'thaanb', 'wait', 'hold', 'thehro', 'thehriye', 'tehro', 'theharo', 'thairo']);
const WAIT_PHRASES = ['ek minute', 'ek minat', 'ek mint', 'ek min', 'ek second', 'ek sekand', 'ek sec', 'do minute', 'do minat',
  'one minute', 'one second', 'just a minute', 'just a second', 'ek minit', 'zara ruko', 'abhi ruko', 'ek kshan'];
/** Words that may sit next to a clean yes ("haan ji, bilkul sahi hai didi") without making it chatter. */
const YES_FILLER = w(['hai', 'he', 'hain', 'h', 'ahe', 'aahe', 'aaahe', 'bilkul', 'ekdum', 'ekdam', 'bas', 'to', 'toh', 'hi', 'sab',
  'sabhi', 'didi', 'behen', 'bahan', 'tai', 'mausi', 'is', 'its', 'it', 'thats', 'that', 'all', 'everything', 'sir', 'madam',
  'bhai', 'ekdam', 'pakka', 'absolutely', 'perfect', 'fine', 'good', 'theek', 'thik', 'aahe', 'hota', 'hoti',
  // "likh lo", "likh dijiye", "save it", "that's right", "go ahead": still a clean yes.
  'likh', 'lo', 'lijiye', 'likhiye', 'likho', 'dijiye', 'kar', 'karo', 'kariye', 'save', 's', 'go', 'ahead', 'write', 'liya', 'lena', 'please',
  // "yes, close it" when asked whether to close the meeting.
  'close']);
const APPROVE = w(['manzoor', 'manjoor', 'manjur', 'manzur', 'approve', 'approved', 'sweekar', 'svikar', 'mangoor', 'pass']);
const SELF = w(['main', 'mai', 'mein', 'mera', 'meri', 'mere', 'mujhe', 'maine', 'mi', 'majha', 'majhi', 'mazha', 'mazi', 'my', 'i', 'me', 'mine']);
const QUESTION = w(['kitna', 'kitni', 'kitne', 'kiti', 'kevdha', 'how', 'much', 'kya', 'batao', 'bataiye', 'sangaa', 'sanga', 'balance', 'hisab', 'hisaab']);
const GROUP = w(['group', 'samuh', 'samooh', 'sabha', 'gat', 'sangh', 'gataakde', 'gatakade', 'gatakde', 'gataat', 'gatat',
  'gataache', 'gatache', 'gataachya', 'gatachya', 'gatala', 'groupkade', 'samuhkade']);
/** Words used when the cash box is counted: "haath mein 20,100 hai", "nakad gina 20100", "rokh 20100". */
const CASH = w(['haath', 'hath', 'haat', 'nakad', 'nakd', 'nakdi', 'cash', 'rokad', 'rokh', 'rok', 'ginti', 'gina', 'gini',
  'ginkar', 'counted', 'count', 'hand', 'galla', 'peti', 'dabba', 'bakse', 'baksa']);

/** "naya sadasya jodo: Pushpa Devi", "नया सदस्य पुष्पा देवी", "नवीन सदस्य", "add member Pushpa". */
const ADD_MEMBER = ['naya sadasya', 'nayi sadasya', 'naye sadasya', 'naya member', 'nayi member', 'new member', 'add member',
  'sadasya jodo', 'sadasya jodiye', 'member jodo', 'member add', 'navin sadasya', 'nava sadasya', 'navin member', 'sadasya joda',
  'naya sadasy', 'sadasy jodo', 'nayi sadasy', 'naye sadasy', 'navin sadasy', 'nava sadasy', 'sadasy joro', 'sadasya joro',
  'member joro', 'sadasy joda', 'sadasy jodi'];
const NAME_FILLER = w(['naya', 'nayi', 'naye', 'navin', 'nava', 'new', 'sadasya', 'sadasy', 'member', 'add', 'jodo', 'jodiye',
  'joro', 'joriye', 'jora', 'jodi', 'joriyega',
  'joda', 'jodna', 'karo', 'kariye', 'kara', 'naam', 'name', 'hai', 'he', 'ka', 'ki', 'ke', 'ko', 'is', 'aahe', 'ahe', 'please',
  'unka', 'unki', 'inka', 'inki', 'group', 'mein', 'me', 'samooh', 'samuh', 'gat', 'madhe', 'a', 'an', 'the', 'to', 'jodi']);

/** The new member's name, in the script it was spoken in, with command words removed. */
export function extractNewName(text: string): string {
  return text
    .split(/[\s,:;।.!?]+/)
    .filter((word) => word && !NAME_FILLER.has(fold(transliterate(word))))
    .join(' ')
    .trim();
}

/** "पुष्पा देवी" -> "Pushpa Devi": a readable Roman spelling for reports and CSV. */
export function romanName(name: string): string {
  if (!hasDevanagari(name)) return name.replace(/\b\w/g, (c) => c.toUpperCase());
  return transliterate(name)
    .split(/\s+/)
    .map((p) => p.replace(/aa$/, 'a').replace(/ee$/, 'i').replace(/oo$/, 'u'))
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

const PHRASES = {
  start: ['meeting shuru', 'meeting suru', 'sabha shuru', 'baithak shuru', 'baithak suru', 'shuru karo', 'shuru kare', 'suru kara',
    'start meeting', 'start the meeting', 'meeting start', 'meeting chalu', 'begin meeting', 'begin the meeting', 'open the meeting',
    'open meeting', 'lets start', 'let us start'],
  end: ['meeting sanplee', 'meeting sanpli', 'meeting sampli', 'meeting sampali', 'baithak sanpli', 'sabha sanpli', 'meeting band', 'meeting khatam', 'meeting khatm', 'baithak khatm', 'baithak khatam', 'sabha khatm', 'khatm karo', 'khatam karo', 'meeting samapt', 'sabha band', 'baithak band', 'band karo', 'band kara', 'end meeting',
    'end the meeting', 'close meeting', 'close the meeting', 'meeting close', 'meeting end', 'meeting sampli', 'stop meeting',
    'stop the meeting', 'finish meeting', 'finish the meeting', 'meeting over', 'meeting stop', 'meeting finish',
    'yahin khatm', 'yahin khatam', 'yahi khatm', 'yahi khatam', 'sanpva', 'sampva', 'sanpava', 'baithak samapt', 'sabha samapt',
    'meeting puri', 'meeting poori', 'meeting complete', 'meeting done', 'meeting ho gayi', 'meeting ho gai', 'bas itna hi', 'bas itnaa hi',
    'bas evdhanch', 'bas evdhach', 'thats all', 'that s all', 'that is all', 'thats it for today', 'end of meeting', 'meeting ended'],
  attendanceWord: ['haziri', 'hajiri', 'hajri', 'haazri', 'hajeri', 'attendance', 'upasthiti'],
  attendanceDone: ['puri', 'puri hui', 'done', 'complete', 'khatam', 'khatm', 'purn', 'ho gayi', 'ho gai'],
  everyoneHere: ['sab aa gaye', 'sab aa gayi', 'sab aagaye', 'everyone is here', 'everyone is present', 'all present', 'all are present',
    'everybody is here', 'sab log aa gaye', 'sabhi aa gaye', 'sab hazir', 'sab haazir', 'sagle aale',
    'sab aa gae', 'sab aa gai', 'sabhi aa gae', 'sabhi aa gai', 'sab log aa gae', 'saglya aalya', 'sagli aali', 'sarv aale', 'sagle aale aahet',
    'sab aaye', 'sab aye', 'sabhi aaye', 'sab log aaye', 'sab aayi', 'sab aai', 'sab upasthit', 'sabhi upasthit', 'sab upsthit', 'sabhi upsthit', 'sab ae', 'sabhi ae', 'sab log ae', 'sab present', 'everyone present', 'everybody present', 'all here'],
  undo: ['pichli entry hatao', 'pichhli entry hatao', 'pichli entry', 'last entry hatao', 'entry hatao', 'hatao', 'mitao', 'undo',
    'cancel karo', 'radd karo', 'kaat do', 'magil nond kadha', 'cancel last entry', 'cancel the last entry', 'delete last entry',
    'remove last entry', 'undo last', 'last entry cancel'],
  help: ['madad', 'help', 'kya bolna', 'kaise bolna', 'kya bolu', 'kaise bolu', 'samjhao', 'madat', 'what can i say',
    'what should i say', 'what do i say', 'how to use', 'how does this work', 'kya bol sakte'],
  repeat: ['phir se bolo', 'fir se bolo', 'phir se', 'fir se', 'dobara bolo', 'repeat', 'kya bola', 'kya kaha', 'punha sanga'],
  groupMoney: ['group ke paas', 'group ke pas', 'samooh ke paas', 'samuh ke pas', 'kul paisa', 'total kitna', 'total paisa',
    'cash kitna', 'gat kade', 'group me kitna', 'group mein kitna', 'how much cash', 'cash do we have', 'money do we have',
    'total cash', 'cash in the group', 'money in the group'],
  attendanceClose: ['thats everyone', 'that s everyone', 'that is everyone', 'thats all for attendance', 'that s all for attendance', 'attendance over', 'attendance finished',
    'bas itne hi', 'bas itni hi', 'itne hi log', 'bas itkich'],
};

function hasPhrase(joined: string, list: string[]): boolean {
  return list.some((p) => joined.includes(` ${p.split(' ').map(fold).join(' ')} `));
}

const PAY = w(['pay', 'pays', 'paid', 'paying', 'towards', 'toward', 'bhara', 'bharla', 'bharle', 'bharli']);

function classifyKeyword(f: string): MoneyType | null {
  for (const t of ['repayment', 'savings', 'loan'] as MoneyType[]) if (KEYWORDS[t].has(f)) return t;
  return null;
}

/** Pair amounts with their type words, following the speaker's own order. */
function pairItems(tokens: string[], spans: NumberSpan[]) {
  const folded = tokens.map(fold);
  let kws = folded
    .map((f, i) => ({ type: classifyKeyword(f), pos: i }))
    .filter((k): k is { type: MoneyType; pos: number } => k.type !== null);

  // "pays 200 towards her loan" / "loan madhe bharle": paying into a loan is a repayment.
  kws = kws.map((k) => (k.type === 'loan' && folded.slice(Math.max(0, k.pos - 4), k.pos).some((f) => PAY.has(f))
    ? { ...k, type: 'repayment' as MoneyType } : k));
  // "loan ki kist" / "loan chukaya" is a repayment, not a new loan.
  kws = kws.filter((k) => !(k.type === 'loan' && kws.some((o) => o.type === 'repayment'
    && ((o.pos > k.pos && o.pos - k.pos <= 2) || (o.pos < k.pos && k.pos - o.pos <= 4)))));
  // "jama" right after a question word is a question ("kitna jama"), handled elsewhere.

  const items: MoneyItem[] = [];
  const usedNum = new Set<number>();
  const usedKw = new Set<number>();
  const numbersFirst = spans.length > 0 && (kws.length === 0 || spans[0].start < kws[0].pos);

  if (numbersFirst) {
    // "100 bachat, 500 kist": each amount takes the next type word after it.
    spans.forEach((s, si) => {
      const k = kws.findIndex((k, ki) => !usedKw.has(ki) && k.pos > s.end && (si + 1 >= spans.length || k.pos < spans[si + 1].start));
      if (k >= 0) { items.push({ type: kws[k].type, amount: s.value }); usedNum.add(si); usedKw.add(k); }
    });
  } else {
    // "bachat 100, kist 500": each type word takes the next amount after it.
    kws.forEach((k, ki) => {
      const s = spans.findIndex((s, si) => !usedNum.has(si) && s.start > k.pos && (ki + 1 >= kws.length || s.start < kws[ki + 1].pos));
      if (s >= 0) { items.push({ type: k.type, amount: spans[s].value }); usedNum.add(s); usedKw.add(ki); }
    });
  }
  // Leftovers: an amount with a type word on the "wrong" side still belongs to it.
  spans.forEach((s, si) => {
    if (usedNum.has(si)) return;
    const k = kws.findIndex((_, ki) => !usedKw.has(ki));
    if (k >= 0) { items.push({ type: kws[k].type, amount: s.value }); usedNum.add(si); usedKw.add(k); }
  });

  return {
    items,
    unassigned: spans.filter((_, si) => !usedNum.has(si)).map((s) => s.value),
    missingAmount: [...new Set(kws.filter((_, ki) => !usedKw.has(ki)).map((k) => k.type))],
  };
}

export function parseIntent(text: string, members: NamedMember[]): Intent {
  const tokens = tokenize(text).filter((t, i, all) => !(fold(t) === 'do' && i > 0 && i === all.length - 1
    && ['likh', 'kar', 'de', 'likho', 'save'].includes(fold(all[i - 1]))));
  if (!tokens.length) return { kind: 'unknown' };
  const folded = tokens.map(fold);
  const joined = ` ${folded.join(' ')} `;
  const short = tokens.length <= 4;

  if (hasPhrase(joined, ADD_MEMBER)) return { kind: 'addMember', name: extractNewName(text) };
  if (hasPhrase(joined, PHRASES.start)) return { kind: 'start' };
  if (hasPhrase(joined, PHRASES.end)) return { kind: 'end' };
  if (hasPhrase(joined, PHRASES.everyoneHere)) return { kind: 'attendanceDone', everyone: true };
  if ((hasPhrase(joined, PHRASES.attendanceWord) && hasPhrase(joined, PHRASES.attendanceDone)) || hasPhrase(joined, PHRASES.attendanceClose)) {
    return { kind: 'attendanceDone' };
  }
  if (hasPhrase(joined, PHRASES.undo)) return { kind: 'undo' };
  if (hasPhrase(joined, PHRASES.help)) return { kind: 'help' };
  if (hasPhrase(joined, PHRASES.repeat)) return { kind: 'repeat' };

  const spans = findAmounts(tokens);
  const numberTokens = new Set(spans.flatMap((s) => Array.from({ length: s.end - s.start + 1 }, (_, k) => s.start + k)));
  const nameTokens = tokens.map((t, i) => (numberTokens.has(i) ? '' : t));
  const member = matchMember(nameTokens, members);
  const selfRef = folded.some((f) => SELF.has(f));
  const isQuestion = folded.some((f) => QUESTION.has(f));

  if (spans.length === 1 && !member.best && folded.some((f) => CASH.has(f)) && !folded.some((f) => classifyKeyword(f))) {
    return { kind: 'cashCount', amount: spans[0].value };
  }
  if (hasPhrase(joined, PHRASES.groupMoney) || (isQuestion && folded.some((f) => GROUP.has(f)) && !member.best)) {
    return { kind: 'queryGroup' };
  }
  // A question is a balance question only if it is about a person or money ("kya haal hai" is small talk).
  const aboutMoney = member.best || member.ambiguous || selfRef || folded.some((f) => classifyKeyword(f)
    || ['balance', 'hisab', 'hisaab', 'paisa', 'paise', 'rupaye', 'rupees', 'kitna', 'kitni', 'kitne', 'kiti', 'kevdha', 'much'].includes(f));
  if (isQuestion && !spans.length && aboutMoney) {
    return { kind: 'querySelf', member, selfRef };
  }

  // Safety first: "ruko", "ek minute" or any "nahi/galat" means this is not a yes or an approval.
  const hasReject = folded.some((f) => REJECT.has(f));
  const hasWait = folded.some((f) => WAIT.has(f)) || hasPhrase(joined, WAIT_PHRASES);
  if (hasWait && !hasReject) return { kind: 'wait' };

  if (folded.some((f) => APPROVE.has(f)) && !spans.length && !hasReject) return { kind: 'approve' };

  const { items, unassigned, missingAmount } = pairItems(tokens, spans);
  const entry: EntryIntent = { kind: 'entry', member, selfRef, items, unassigned, missingAmount };
  const hasMoney = items.length > 0 || unassigned.length > 0 || missingAmount.length > 0;

  const leadsWithReject = REJECT.has(folded[0]) || (short && hasReject) || (hasReject && hasWait)
    || (hasReject && folded.some((f) => APPROVE.has(f) || CONFIRM.has(f)));
  if (leadsWithReject) return hasMoney && !hasWait ? { kind: 'reject', correction: entry } : { kind: 'reject' };
  // Only a clean yes saves: every word is a yes-word or a harmless filler, nothing else.
  const cleanYes = folded.every((f) => CONFIRM.has(f) || YES_FILLER.has(f) || APPROVE.has(f));
  if (!hasMoney && cleanYes && folded.some((f) => CONFIRM.has(f)) && !member.best) {
    return { kind: 'confirm' };
  }

  if (hasMoney && (items.length || missingAmount.length || member.best || member.ambiguous)) return entry;
  if (member.best || member.ambiguous) return { kind: 'name', member };
  if (spans.length === 1) return { kind: 'amountOnly', amount: spans[0].value };
  return { kind: 'unknown' };
}

export type Mark = 'name' | 'amount' | MoneyType | 'yes' | 'no' | 'cash' | null;

/**
 * Which words of a sentence were understood as what, so the screen can colour
 * the speaker's own words: the name, the amount, bachat/kist/loan, sahi/galat.
 */
export function annotate(text: string, members: NamedMember[]): Array<{ word: string; mark: Mark }> {
  const words = text.split(/(\s+)/);
  const flat: string[] = [];
  const owner: number[] = [];
  words.forEach((w, wi) => {
    if (!w.trim()) return;
    for (const t of tokenize(w)) { flat.push(t); owner.push(wi); }
  });
  const marks = new Map<number, Mark>();
  for (const s of findAmounts(flat)) for (let i = s.start; i <= s.end; i++) marks.set(owner[i], 'amount');
  flat.forEach((t, i) => {
    if (marks.has(owner[i])) return;
    const f = fold(t);
    const type = classifyKeyword(f);
    if (type) marks.set(owner[i], type);
    else if (APPROVE.has(f) || (CONFIRM.has(f) && f.length > 2)) marks.set(owner[i], 'yes');
    else if (REJECT.has(f) && f.length > 2) marks.set(owner[i], 'no');
    else if (CASH.has(f)) marks.set(owner[i], 'cash');
  });
  const m = matchMember(flat.map((t, i) => (marks.has(owner[i]) ? '' : t)), members);
  for (const c of [m.best, ...(m.ambiguous ?? [])]) if (c) marks.set(owner[c.start], 'name');
  return words.map((word, wi) => ({ word, mark: marks.get(wi) ?? null }));
}
