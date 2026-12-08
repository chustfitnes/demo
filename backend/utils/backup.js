const zlib = require('zlib');

/**
 * To'liq baza zaxirasi (versiya 2).
 *
 * Avvalgi haftalik zaxirada faqat mahsulot/mijoz/buyurtma/to'lov bor edi — omborlar, xodimlar,
 * qaytarishlar, transferlar va hisoblagichlar yo'qligi sababli to'liq tiklab bo'lmasdi.
 * Endi tizimni qayta tiklash uchun kerak bo'lgan hamma narsa saqlanadi.
 *
 * Saqlanmaydi: AuditLog, AiReport, PushSubscription (katta hajmli / qayta yaratiladigan).
 * Xodimlarning paroli va refresh tokeni saqlanmaydi — tiklangandan keyin parol qayta o'rnatiladi.
 */

const BACKUP_VERSION = '2.0';

// Tartib muhim: tiklashda ham shu tartibda yoziladi (avval bog'lanadigan hujjatlar)
const BACKUP_COLLECTIONS = [
  { key: 'warehouses', model: 'Warehouse' },
  { key: 'users', model: 'User', select: '-password -refreshToken +pin +pinEnc' },
  { key: 'settings', model: 'Settings' },
  { key: 'telegramSubscribers', model: 'TelegramSubscriber' },
  { key: 'products', model: 'Product' },
  { key: 'customers', model: 'Customer' },
  { key: 'orders', model: 'Order' },
  { key: 'payments', model: 'Payment' },
  { key: 'returns', model: 'Return' },
  { key: 'transfers', model: 'Transfer' },
  { key: 'shifts', model: 'Shift' },
  { key: 'counters', model: 'Counter' },
];

const LAST_BACKUP_COUNTER_ID = 'meta_last_backup_at';

const loadModel = (name) => require(`../models/${name}`);

/** Barcha kolleksiyalarni o'qib, zaxira obyektini qaytaradi. */
const buildBackupData = async () => {
  const data = {};
  for (const { key, model, select } of BACKUP_COLLECTIONS) {
    const query = loadModel(model).find();
    if (select) query.select(select);
    data[key] = await query.lean();
  }
  return { timestamp: new Date().toISOString(), version: BACKUP_VERSION, data };
};

const countsOf = (backup) =>
  Object.fromEntries(Object.entries(backup.data).map(([k, v]) => [k, v.length]));

const dateStamp = () =>
  new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tashkent' }); // YYYY-MM-DD

/** Zaxirani gzip'langan JSON fayl sifatida tayyorlaydi (Telegram 50 MB limitiga sig'ishi uchun). */
const createBackupFile = async () => {
  const backup = await buildBackupData();
  const json = Buffer.from(JSON.stringify(backup), 'utf-8');
  const buffer = zlib.gzipSync(json, { level: 9 });
  return {
    buffer,
    filename: `CRM_Backup_${dateStamp()}.json.gz`,
    counts: countsOf(backup),
    rawSizeMB: json.length / 1024 / 1024,
    sizeMB: buffer.length / 1024 / 1024,
  };
};

/** Oxirgi muvaffaqiyatli zaxira vaqti (Date yoki null). */
const getLastBackupAt = async () => {
  const doc = await loadModel('Counter').findById(LAST_BACKUP_COUNTER_ID).lean();
  return doc && doc.seq ? new Date(doc.seq) : null;
};

const setLastBackupAt = async (date) => {
  await loadModel('Counter').updateOne(
    { _id: LAST_BACKUP_COUNTER_ID },
    { $set: { seq: date.getTime() } },
    { upsert: true }
  );
};

module.exports = {
  BACKUP_VERSION,
  BACKUP_COLLECTIONS,
  LAST_BACKUP_COUNTER_ID,
  buildBackupData,
  createBackupFile,
  getLastBackupAt,
  setLastBackupAt,
};
