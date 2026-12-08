/**
 * Xodim parolini yangilash (tizimga kira olmay qolganda).
 *
 * Ishlatish (backend papkasida):
 *   node resetPassword.js            → faol xodimlar ro'yxati (login va rol)
 *   node resetPassword.js admin      → "admin" uchun yangi parol so'raydi
 *   node resetPassword.js admin --auto → kuchli parolni o'zi yaratadi va ekranga chiqaradi
 *
 * Parol buyruq qatorida emas, terminalda so'raladi (shell tarixida qolmaydi).
 * .env dagi MONGODB_URI ishlatiladi — qaysi bazaga ulanayotganingizni tekshiring.
 */
const mongoose = require('mongoose');
const readline = require('readline');
require('dotenv').config();
const User = require('./models/User');

const ask = (question) =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });

async function main() {
  if (!process.env.MONGODB_URI) {
    console.error("❌ .env da MONGODB_URI topilmadi");
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  const dbName = mongoose.connection.name;

  const username = process.argv[2];

  if (!username) {
    const users = await User.find({ isActive: true }).select('username name role').sort({ role: 1 }).lean();
    console.log(`\nBaza: ${dbName} — faol xodimlar:\n`);
    users.forEach((u) => console.log(`  ${u.username.padEnd(20)} ${u.role.padEnd(12)} ${u.name}`));
    console.log('\nParolni yangilash: node resetPassword.js <login>\n');
    return;
  }

  const user = await User.findOne({ username });
  if (!user) {
    console.error(`❌ "${username}" logini topilmadi (baza: ${dbName}). Ro'yxat uchun: node resetPassword.js`);
    process.exitCode = 1;
    return;
  }

  console.log(`Xodim: ${user.name} (${user.role}), baza: ${dbName}`);

  let password;
  if (process.argv.includes('--auto')) {
    // Kuchli tasodifiy parol yaratish (16 belgi)
    password = require('crypto').randomBytes(12).toString('base64url');
  } else {
    password = await ask('Yangi parol (kamida 8 belgi): ');
    if (!password || password.length < 8) {
      console.error("❌ Parol kamida 8 belgidan iborat bo'lishi kerak");
      process.exitCode = 1;
      return;
    }
    const confirm = await ask('Parolni qayta kiriting: ');
    if (confirm !== password) {
      console.error('❌ Parollar mos kelmadi');
      process.exitCode = 1;
      return;
    }
  }

  user.password = password; // pre-save hook bcrypt bilan hash qiladi
  user.isActive = true;
  await user.save();
  // Eski sessiyalarni bekor qilish
  await User.updateOne({ _id: user._id }, { $unset: { refreshToken: 1 } });

  console.log(`✅ "${username}" paroli yangilandi. Endi shu login va yangi parol bilan kiring.`);
  if (process.argv.includes('--auto')) {
    console.log(`\n   Login:  ${username}\n   Parol:  ${password}\n\n   Parolni xavfsiz joyga yozib oling.`);
  }
}

main()
  .catch((err) => {
    console.error('❌ Xatolik:', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
