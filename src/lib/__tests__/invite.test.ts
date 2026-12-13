import { expect, it } from 'vitest';
import { cleanPhone, inviteMessage, inviteUrl, STATUS, whatsappUrl } from '../invite';

it('builds the invite link from the site address', () => {
  expect(inviteUrl('https://bolta-khata.onrender.com/', 'K7P3QX2M')).toBe('https://bolta-khata.onrender.com/#/invite/K7P3QX2M');
});

it('WhatsApp goes straight to her chat when the number is valid, else to the contact picker', () => {
  expect(whatsappUrl('hi there', '+91 98765 43210')).toBe('https://wa.me/919876543210?text=hi%20there');
  expect(whatsappUrl('hi', '12345')).toBe('https://wa.me/?text=hi');
  expect(whatsappUrl('hi')).toBe('https://wa.me/?text=hi');
  expect(cleanPhone('09876543210')).toBe('9876543210');
});

it('the message carries her name, the group, the link and the code, in all three languages', () => {
  for (const lang of ['hi', 'mr', 'en'] as const) {
    const m = inviteMessage(lang, 'Rekha', 'Durga Samooh', 'https://x/#/invite/AB23CD45', 'AB23CD45');
    expect(m).toContain('Rekha');
    expect(m).toContain('Durga Samooh');
    expect(m).toContain('https://x/#/invite/AB23CD45');
    expect(m).toContain('AB23CD45');
    expect(Object.keys(STATUS[lang])).toHaveLength(7);
  }
});
