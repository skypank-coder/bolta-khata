import { describe, expect, it } from 'vitest';
import { isEcho } from '../echo';

const BALANCE = 'मीना देवी, आपकी कुल बचत ₹4,100। कोई लोन बाकी नहीं।';
const READBACK = 'मीना देवी: बचत ₹500। सही है?';
const CLOSE = 'आज 12 सदस्य हाज़िर। बचत ₹500, किस्त ₹0, नया लोन ₹0। ग्रुप के पास ₹21,500 होने चाहिए। मीटिंग बंद करें?';

describe('the phone hearing its own voice', () => {
  it('ignores the balance answer coming back through the mic', () => {
    expect(isEcho('मीना देवी आपकी कुल बचत 4100 बाकी लोन 0', BALANCE)).toBe(true);
    expect(isEcho('मीना देवी 4100', BALANCE)).toBe(true);
    expect(isEcho('Meena Devi aapki kul bachat 4100 koi loan baki nahin', BALANCE)).toBe(true);
    expect(isEcho('आपकी कुल बचत 4100', BALANCE)).toBe(true);
  });
  it('never swallows what a member really says', () => {
    expect(isEcho('sahi hai', READBACK)).toBe(false);
    expect(isEcho('haan sahi hai', READBACK)).toBe(false);
    expect(isEcho('सही है', READBACK)).toBe(false);
    expect(isEcho('nahi 600', READBACK)).toBe(false);
    expect(isEcho('Rekha 300 bachat', READBACK)).toBe(false);
    expect(isEcho('meeting band karo', BALANCE)).toBe(false);
    expect(isEcho('haan', CLOSE)).toBe(false);
    expect(isEcho('haan band karo', CLOSE)).toBe(false);
    expect(isEcho('Radha ko 2000 ka loan chahiye', BALANCE)).toBe(false);
    expect(isEcho('Meena 500 bachat', BALANCE)).toBe(false);
    expect(isEcho('mera balance kitna hai', BALANCE)).toBe(false);
  });
});
