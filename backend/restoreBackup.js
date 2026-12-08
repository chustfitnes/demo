/**
 * Zaxiradan (CRM_Backup_YYYY-MM-DD.json yoki .json.gz) bazani tiklash.
 *
 * Ishlatish (backend papkasida):
 *   node restoreBackup.js <fayl>           → SINOV: nima tiklanishini ko'rsatadi, hech narsa yozmaydi
 *   node restoreBackup.js <fayl> --apply   → haqiqatda tiklaydi
 *   ... --db <nom>                         → boshqa baza nomiga (sinash uchun)
 *
 * Formatlar:
 *   v2 (yangi, utils/backup.js): omborlar, xodimlar, sozlamalar, obunachilar, mahsulotlar, mijozlar,
 *      buyurtmalar, to'lovlar, qaytarishlar, transferlar, smenalar, hisoblagichlar.
 *   v1 (eski haftalik zaxira): faqat mahsulot/mijoz/buyurtma/to'lov. Omborlar asl ID bilan
 *      "Tiklangan filial N" nomi ostida qayta yaratiladi.
 *
 * Xodimlar: parollar zaxirada saqlanmaydi — tiklangan xodimlarga tasodifiy (noma'lum) parol qo'yiladi,
 *   ularni Xodimlar sahifasida yoki `node resetPassword.js <login>` bilan yangilang. PIN kodlar saqlanadi
 *   (agar serverdagi PIN_SECRET/JWT_SECRET o'zgarmagan bo'lsa). Bazada shu login bilan xodim bo'lsa — o'tkazib yuboriladi.
 * Sozlamalar: bazada allaqachon bo'lsa — o'tkazib yuboriladi.
 *
 * Xavfsizlik: biznes ma'lumotlari (mahsulot, mijoz, buyurtma va h.k.) bor bazaga tiklanmaydi —
 * dublikat bo'lmasligi uchun skript to'xtaydi.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
require('dotenv').config({ quiet: true });

const { BACKUP_COLLECTIONS } = require('./utils/backup');

const BATCH_SIZE = 500;
// Bularga mavjud ma'lumot bor bazada ham tiklash mumkin (alohida ishlov beriladi)
const MERGEABLE = new Set(['users', 'settings', 'counters']);

const LABELS = {
  warehouses: 'Omborlar', users: 'Xodimlar', settings: 'Sozlamalar', telegramSubscribers: 'TG obunachilar',
  products: 'Mahsulotlar', customers: 'Mijozlar', orders: 'Buyurtmalar', payments: "To'lovlar",
  returns: 'Qaytarishlar', transfers: 'Transferlar', shifts: 'Smenalar', counters: 'Hisoblagichlar',
};

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const dbFlagIndex = args.indexOf('--db');
const dbName = dbFlagIndex >= 0 ? args[dbFlagIndex + 1] : undefined;
const filePath = args.find((a, i) => !a.startsWith('--') && !(dbFlagIndex >= 0 && i === dbFlagIndex + 1));

const fail = (msg) => {
  console.error(`❌ ${msg}`);
  process.exitCode = 1;
};

const idOf = (value) => (value && typeof value === 'object' && value._id ? value._id : value);
const modelOf = (key) => require(`./models/${BACKUP_COLLECTIONS.find((c) => c.key === key).model}`);

const readBackup = (absPath) => {
  let buf = fs.readFileSync(absPath);
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = zlib.gunzipSync(buf); // .gz
  return JSON.parse(buf.toString('utf8'));
};

async function insertCast(Model, docs, transform) {
  let inserted = 0;
  for (let i = 0; i < docs.length; i += BATCH_SIZE) {
    // castObject: string ID/sanalarni ObjectId/Date ga aylantiradi, save-hook'larni ishlatmaydi
    // (buyurtma summalari zaxiradagidek qoladi, qayta hisoblanmaydi)
    let batch = docs.slice(i, i + BATCH_SIZE).map((d) => Model.castObject(d));
    if (transform) batch = await Promise.all(batch.map(transform));
    if (batch.length) inserted += (await Model.collection.insertMany(batch, { ordered: true })).insertedCount;
  }
  return inserted;
}

async function main() {
  if (!filePath) return fail("Fayl ko'rsatilmagan. Misol: node restoreBackup.js CRM_Backup_2026-11-29.json.gz");
  const absPath = path.resolve(filePath);
  if (!fs.existsSync(absPath)) return fail(`Fayl topilmadi: ${absPath}`);
  if (!process.env.MONGODB_URI) return fail('.env da MONGODB_URI topilmadi');

  // 1. Faylni o'qish va tekshirish
  let backup;
  try {
    backup = readBackup(absPath);
  } catch (e) {
    return fail(`Fayl o'qilmadi (JSON/gzip buzilgan): ${e.message}`);
  }
  const data = backup && backup.data;
  if (!data || !['products', 'customers', 'orders', 'payments'].every((k) => Array.isArray(data[k]))) {
    return fail('Bu CRM zaxira fayli emas (data.products/customers/orders/payments topilmadi)');
  }
  const keys = BACKUP_COLLECTIONS.map((c) => c.key).filter((k) => Array.isArray(data[k]));
  const isV1 = !Array.isArray(data.warehouses);

  console.log(`\n📦 Zaxira: ${path.basename(absPath)} (versiya ${backup.version || '1.0'}, ${backup.timestamp || "sana noma'lum"})`);
  keys.forEach((k) => console.log(`   ${(LABELS[k] || k).padEnd(15)} ${data[k].length}`));
  if (isV1) console.log("   ⚠️  Eski format: omborlar, xodimlar, qaytarishlar va transferlar zaxirada yo'q.");

  // 2. Bazaga ulanish
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000, ...(dbName ? { dbName } : {}) });
  console.log(`\n🔌 Baza: ${mongoose.connection.name}`);

  // 3. Biznes kolleksiyalari bo'shligini tekshirish
  const nonEmpty = [];
  for (const k of keys.filter((k) => !MERGEABLE.has(k))) {
    const count = await modelOf(k).estimatedDocumentCount();
    if (count > 0) nonEmpty.push(`${LABELS[k] || k}: ${count}`);
  }
  if (nonEmpty.length) {
    return fail(`Bazada allaqachon ma'lumot bor (${nonEmpty.join(', ')}). Dublikat bo'lmasligi uchun tiklash to'xtatildi.`);
  }

  // 4. Xodimlar: bazada mavjudlarini o'tkazib yuborish
  const User = modelOf('users');
  let usersToInsert = [];
  let usersSkipped = [];
  if (data.users) {
    const existing = await User.find().select('_id username').lean();
    const ids = new Set(existing.map((u) => String(u._id)));
    const names = new Set(existing.map((u) => u.username));
    for (const u of data.users) {
      if (ids.has(String(u._id)) || names.has(u.username)) usersSkipped.push(u.username);
      else usersToInsert.push(u);
    }
  }

  // 5. Sozlamalar: bazada bo'lsa o'tkazib yuborish
  const Settings = data.settings ? modelOf('settings') : null;
  const settingsExist = Settings ? (await Settings.estimatedDocumentCount()) > 0 : false;

  // 6. v1: yo'qolgan omborlarni aniqlash
  const Warehouse = modelOf('warehouses');
  let missingWarehouses = [];
  const productCountByWh = {};
  if (isV1) {
    const whIds = new Set();
    for (const k of ['products', 'orders', 'payments']) {
      for (const d of data[k]) if (d.warehouse) whIds.add(String(idOf(d.warehouse)));
    }
    const existing = await Warehouse.find({ _id: { $in: [...whIds] } }).select('_id').lean();
    const existingSet = new Set(existing.map((w) => String(w._id)));
    missingWarehouses = [...whIds].filter((id) => !existingSet.has(id));
    for (const p of data.products) {
      const id = String(idOf(p.warehouse));
      productCountByWh[id] = (productCountByWh[id] || 0) + 1;
    }
  }

  // 7. Hisoblagichlar: zaxiradagilar + buyurtma raqamlaridan hisoblangan (v1 uchun)
  const counters = {};
  for (const c of data.counters || []) if (c && c._id) counters[c._id] = Math.max(counters[c._id] || 0, Number(c.seq) || 0);
  for (const o of data.orders) {
    const m = /^ORD-(\d{4})-(\d+)$/.exec(o.orderNumber || '');
    if (m) counters[`order_${m[1]}`] = Math.max(counters[`order_${m[1]}`] || 0, Number(m[2]));
  }

  // Reja
  if (data.users) {
    console.log(`\n👤 Xodimlar: ${usersToInsert.length} ta tiklanadi` +
      (usersSkipped.length ? `, ${usersSkipped.length} ta o'tkazib yuboriladi (bazada bor: ${usersSkipped.join(', ')})` : ''));
  }
  if (Settings) console.log(`⚙️  Sozlamalar: ${settingsExist ? "bazada bor — o'tkazib yuboriladi" : 'tiklanadi'}`);
  if (isV1) {
    console.log(`🏬 Qayta yaratiladigan omborlar: ${missingWarehouses.length}`);
    missingWarehouses.forEach((id, i) =>
      console.log(`   Tiklangan filial ${i + 1}  (ID ${id}, ${productCountByWh[id] || 0} ta mahsulot)`));
  }
  const orderCounters = Object.entries(counters).filter(([k]) => k.startsWith('order_'));
  console.log(`🔢 Buyurtma hisoblagichlari: ${orderCounters.map(([k, s]) => `${k.slice(6)} → ${s}`).join(', ') || "yo'q"}`);

  if (!apply) {
    console.log("\nℹ️  Bu SINOV rejimi edi — hech narsa yozilmadi. Tiklash uchun oxiriga --apply qo'shing.\n");
    return;
  }

  // 8. Tiklash
  console.log('\n⏳ Tiklanmoqda...');
  await Promise.all(BACKUP_COLLECTIONS.map((c) => modelOf(c.key).init())); // indekslar

  if (missingWarehouses.length) {
    await Warehouse.collection.insertMany(missingWarehouses.map((id, i) =>
      Warehouse.castObject({ _id: id, name: `Tiklangan filial ${i + 1}`, location: '—', isActive: true })));
    console.log(`   ✅ ${'Omborlar'.padEnd(15)} ${missingWarehouses.length} (vaqtinchalik nom bilan)`);
  }

  for (const k of keys) {
    if (k === 'counters') continue;
    if (k === 'settings' && settingsExist) continue;
    const Model = modelOf(k);
    let n;
    if (k === 'users') {
      // Parol zaxirada yo'q — tasodifiy (hech kimga noma'lum) parol; refresh token yo'q
      n = await insertCast(Model, usersToInsert, async (doc) => {
        delete doc.refreshToken;
        doc.password = await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10);
        return doc;
      });
    } else {
      n = await insertCast(Model, data[k]);
    }
    console.log(`   ✅ ${(LABELS[k] || k).padEnd(15)} ${n}`);
  }

  const Counter = modelOf('counters');
  for (const [id, seq] of Object.entries(counters)) {
    await Counter.updateOne({ _id: id }, { $max: { seq } }, { upsert: true });
  }
  console.log(`   ✅ ${'Hisoblagichlar'.padEnd(15)} ${Object.keys(counters).length}`);

  console.log('\n✅ Tiklash tugadi.');
  if (usersToInsert.length) {
    console.log("   👤 Tiklangan xodimlarning parollari noma'lum — Xodimlar sahifasida yoki");
    console.log('      `node resetPassword.js <login>` bilan yangi parol bering. PIN kodlar ishlaydi.');
  }
  if (missingWarehouses.length) {
    console.log('   🏬 Omborlar sahifasida "Tiklangan filial" larning nomi va manzilini to\'g\'rilang,');
    console.log("      so'ng xodimlarni omborlarga biriktiring.");
  }
  console.log('');
}

main()
  .catch((err) => fail(`Xatolik: ${err.message}`))
  .finally(() => mongoose.disconnect());
