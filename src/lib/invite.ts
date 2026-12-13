import type { InviteStatus } from './api';
import type { Lang } from './store';

/**
 * Member invites: the leader sends each member her own link (WhatsApp, QR or the 8-letter code).
 * She opens it, accepts, and sees her own passbook on her own phone. Read-only.
 */

export const INVITE_CODE = /^[A-Z2-9]{8}$/;

export const inviteUrl = (origin: string, code: string) => `${origin.replace(/\/$/, '')}/#/invite/${code}`;

/** Indian mobile numbers only: 10 digits starting 6–9 ("+91" or a leading 0 is fine). */
export function cleanPhone(raw: string | undefined): string | null {
  const d = (raw ?? '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

/** WhatsApp's own click-to-chat link: opens her chat if we know the number, else the contact picker. */
export function whatsappUrl(text: string, phone?: string): string {
  const p = cleanPhone(phone);
  return `https://wa.me/${p ? `91${p}` : ''}?text=${encodeURIComponent(text)}`;
}

export function inviteMessage(lang: Lang, member: string, group: string, url: string, code: string): string {
  if (lang === 'mr') {
    return `नमस्कार ${member} ताई! ${group} चं खातं आता बोलता खात्यावर आहे. तुमची बचत, कर्ज आणि हजेरी तुमच्या फोनवर पाहण्यासाठी ही लिंक उघडा:\n${url}\nकोड: ${code} (7 दिवस चालेल)`;
  }
  if (lang === 'en') {
    return `Namaste ${member}! ${group}'s ledger is now on Bolta Khata. Open this link to see your own savings, loans and attendance on your phone:\n${url}\nCode: ${code} (works for 7 days)`;
  }
  return `नमस्ते ${member} जी! ${group} का खाता अब बोलता खाता पर है। अपनी बचत, लोन और हाज़िरी अपने फ़ोन पर देखने के लिए यह लिंक खोलिए:\n${url}\nकोड: ${code} (7 दिन तक)`;
}

export const STATUS: Record<Lang, Record<InviteStatus, string>> = {
  hi: { none: 'अभी नहीं बुलाया', pending: 'बुलावा भेजा', joined: 'जुड़ गईं', accepted: 'छोड़ दिया', declined: 'मना किया', revoked: 'रद्द', expired: 'समय निकल गया' },
  mr: { none: 'अजून बोलावलं नाही', pending: 'निमंत्रण पाठवलं', joined: 'सामील झाल्या', accepted: 'सोडून दिलं', declined: 'नकार दिला', revoked: 'रद्द', expired: 'मुदत संपली' },
  en: { none: 'Not invited yet', pending: 'Invite sent', joined: 'Joined', accepted: 'Left', declined: 'Said no', revoked: 'Cancelled', expired: 'Expired' },
};

export const STATUS_STYLE: Record<InviteStatus, string> = {
  none: 'bg-patra/15 text-patra', pending: 'bg-haldi text-bahi-dark', joined: 'bg-mohar text-patra',
  accepted: 'bg-patra/15 text-patra', declined: 'bg-bahi text-patra', revoked: 'bg-patra/15 text-patra', expired: 'bg-patra/15 text-patra',
};
