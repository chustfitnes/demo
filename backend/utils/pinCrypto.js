const crypto = require('crypto');

/**
 * Xodim PIN kodlarini saqlash.
 *
 * PIN bazada ochiq matnda SAQLANMAYDI:
 *   - `pin`    — HMAC-SHA256 (deterministik): PIN orqali login qidiruvi va unique index uchun.
 *   - `pinEnc` — AES-256-GCM bilan shifrlangan nusxa: admin xodimlar ro'yxatida PIN'ni ko'ra olishi
 *                va PDF chiqarishi uchun (bu funksiya saqlab qolingan).
 *
 * Kalit: PIN_SECRET (tavsiya etiladi) yoki JWT_SECRET.
 * DIQQAT: kalit almashtirilsa, mavjud PIN'lar ishlamay qoladi — xodimlarga yangi PIN berish kerak.
 */

const getSecret = () => {
  const secret = process.env.PIN_SECRET || process.env.JWT_SECRET;
  if (!secret) throw new Error('PIN_SECRET yoki JWT_SECRET o\'rnatilmagan');
  return secret;
};

const PIN_HASH_RE = /^[a-f0-9]{64}$/;
const PIN_FORMAT_RE = /^\d{4,8}$/;

const isPinHash = (value) => typeof value === 'string' && PIN_HASH_RE.test(value);
const isValidPinFormat = (value) => PIN_FORMAT_RE.test(String(value));

const hashPin = (pin) =>
  crypto.createHmac('sha256', getSecret()).update(`pin:${String(pin)}`).digest('hex');

const getEncKey = () => crypto.createHash('sha256').update(`${getSecret()}:pin-enc`).digest();

const encryptPin = (pin) => {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(String(pin), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, ciphertext].map((b) => b.toString('base64')).join('.');
};

const decryptPin = (payload) => {
  if (!payload || typeof payload !== 'string') return null;
  try {
    const [iv, tag, ciphertext] = payload.split('.').map((p) => Buffer.from(p, 'base64'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    return null; // Kalit almashgan yoki ma'lumot buzilgan
  }
};

/**
 * Bazadagi eski (ochiq matndagi) PIN'larni hash + shifrlangan ko'rinishga o'tkazadi.
 * Idempotent: allaqachon hash qilinganlarni o'tkazib yuboradi.
 * @returns {Promise<number>} o'tkazilgan xodimlar soni
 */
const migratePlaintextPins = async () => {
  const User = require('../models/User'); // circular require'dan qochish uchun lazy
  const users = await User.find({ pin: { $exists: true, $nin: [null, ''] } }).select('+pin +pinEnc');
  let migrated = 0;
  for (const user of users) {
    if (isPinHash(user.pin)) continue;
    user.markModified('pin'); // pre-save hook ochiq PIN'ni hash + shifrlaydi
    await user.save();
    migrated++;
  }
  return migrated;
};

module.exports = {
  hashPin,
  encryptPin,
  decryptPin,
  isPinHash,
  isValidPinFormat,
  migratePlaintextPins,
};
