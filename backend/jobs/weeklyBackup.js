const cron = require('node-cron');
const { createBackupFile, getLastBackupAt, setLastBackupAt } = require('../utils/backup');
const { sendDocumentToAdmin, getAdminDocumentChatIds } = require('../utils/telegramBot');

/**
 * Avtomatik zaxira — KUNLIK va o'tkazib yuborilmaydigan.
 *
 * Avval: faqat yakshanba 19:00 da ishlardi. Render bepul tarifida server o'sha paytda
 * uxlab yotsa, zaxira umuman olinmasdi va hech kim bilmasdi.
 *
 * Endi:
 *   - Har soatda va server ishga tushgandan 2 daqiqa o'tib tekshiriladi.
 *   - Oxirgi MUVAFFAQIYATLI zaxiradan 24 soatdan ko'p o'tgan bo'lsa — zaxira olinadi.
 *   - Vaqt faqat Telegramga haqiqatan yetkazilganda belgilanadi; yetkazilmasa keyingi soatda qayta urinadi.
 */

const BACKUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
const TELEGRAM_FILE_LIMIT_MB = 49; // Bot API limiti 50 MB

let running = false;

const formatCounts = (counts) =>
  [
    ['Omborlar', counts.warehouses],
    ['Xodimlar', counts.users],
    ['Mahsulotlar', counts.products],
    ['Mijozlar', counts.customers],
    ['Buyurtmalar', counts.orders],
    ["To'lovlar", counts.payments],
    ['Qaytarishlar', counts.returns],
    ['Transferlar', counts.transfers],
  ]
    .map(([label, n]) => `• ${label}: ${n ?? 0}`)
    .join('\n');

/**
 * Zaxirani yaratib Telegramga yuboradi.
 * @param {{ force?: boolean }} options force — 24 soat o'tmagan bo'lsa ham
 * @returns {Promise<'sent'|'skipped'|'no_recipients'|'too_large'|'failed'|'busy'>}
 */
const runBackupIfDue = async ({ force = false } = {}) => {
  if (running) return 'busy';
  running = true;
  try {
    if (!force) {
      const last = await getLastBackupAt();
      if (last && Date.now() - last.getTime() < BACKUP_INTERVAL_MS) return 'skipped';
    }

    // Qabul qiluvchi bo'lmasa — og'ir zaxirani yaratib o'tirmaymiz
    if (!process.env.TELEGRAM_BOT_TOKEN || (await getAdminDocumentChatIds()).length === 0) {
      console.warn(
        "⚠️ [Auto-Backup] Zaxira YUBORILMADI: TELEGRAM_BOT_TOKEN yoki TELEGRAM_ADMIN_CHAT_ID o'rnatilmagan " +
        "va tasdiqlangan obunachi yo'q. Ma'lumotlaringiz himoyalanmagan!"
      );
      return 'no_recipients';
    }

    console.log('📦 [Auto-Backup] Zaxira yaratilmoqda...');
    const file = await createBackupFile();

    if (file.sizeMB > TELEGRAM_FILE_LIMIT_MB) {
      console.error(
        `❌ [Auto-Backup] Zaxira juda katta (${file.sizeMB.toFixed(1)} MB) — Telegram limiti ${TELEGRAM_FILE_LIMIT_MB} MB. ` +
        "Boshqa saqlash joyi (S3/Google Drive) kerak."
      );
      return 'too_large';
    }

    const sizeText = file.sizeMB >= 1
      ? `${file.sizeMB.toFixed(1)} MB`
      : `${Math.max(1, Math.round(file.sizeMB * 1024))} KB`;
    const caption =
      `🛡 <b>Avtomatik zaxira</b>\n📅 ${file.filename.replace('CRM_Backup_', '').replace('.json.gz', '')}\n` +
      `${formatCounts(file.counts)}\n` +
      `📦 Hajmi: ${sizeText}\n\n` +
      `♻️ Tiklash: <code>node restoreBackup.js ${file.filename}</code>`;

    const sent = await sendDocumentToAdmin(file.buffer, file.filename, caption, 'application/gzip');
    if (!sent) {
      console.warn('⚠️ [Auto-Backup] Telegramga yuborib bo\'lmadi — keyingi soatda qayta uriniladi.');
      return 'failed';
    }

    await setLastBackupAt(new Date());
    console.log(`✅ [Auto-Backup] ${file.filename} (${sizeText}) Telegramga yuborildi.`);
    return 'sent';
  } catch (error) {
    console.error('❌ [Auto-Backup] Zaxira xatosi:', error.message);
    return 'failed';
  } finally {
    running = false;
  }
};

const scheduleBackup = () => {
  // Har soatning 20-daqiqasida tekshirish (zaxira faqat 24 soat o'tgan bo'lsa olinadi)
  cron.schedule('20 * * * *', () => runBackupIfDue(), { timezone: 'Asia/Tashkent' });

  // Server uyg'onganda/ishga tushganda o'tkazib yuborilgan zaxirani darhol olish
  setTimeout(() => runBackupIfDue(), 2 * 60 * 1000).unref();
};

module.exports = scheduleBackup;
module.exports.runBackupIfDue = runBackupIfDue;
