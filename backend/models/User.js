const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { hashPin, encryptPin, decryptPin, isPinHash, isValidPinFormat } = require('../utils/pinCrypto');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true, select: false },
  // pin — HMAC hash (ochiq PIN saqlanmaydi), pinEnc — admin ko'rishi uchun shifrlangan nusxa. utils/pinCrypto.js ga qarang.
  pin: { type: String, unique: true, sparse: true, select: false },
  pinEnc: { type: String, select: false },
  role: {
    type: String,
    enum: ['superadmin', 'admin', 'manager', 'cashier', 'warehouse'],
    default: 'cashier'
  },
  permissions: [{
    type: String,
    enum: ['manage_products', 'manage_orders', 'manage_customers', 'manage_returns', 'manage_finances']
  }],
  warehouse: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Warehouse',
    default: null
  },
  refreshToken: { type: String, select: false },
  isActive: { type: Boolean, default: true }
}, { timestamps: true });

// PIN: ochiq qiymat kelganda — hash (qidiruv uchun) + shifrlangan nusxa (admin ko'rishi uchun)
userSchema.pre('save', async function () {
  if (!this.isModified('pin')) return;

  if (this.pin === null || this.pin === undefined || this.pin === '') {
    // undefined — sparse unique index'da bir nechta "PIN'siz" xodim to'qnashmasligi uchun
    this.pin = undefined;
    this.pinEnc = undefined;
    return;
  }

  if (isPinHash(this.pin)) return; // allaqachon hash

  const plain = String(this.pin).trim();
  if (!isValidPinFormat(plain)) {
    throw new Error("PIN kod 4–8 ta raqamdan iborat bo'lishi kerak");
  }
  this.pinEnc = encryptPin(plain);
  this.pin = hashPin(plain);
});

userSchema.pre('save', async function () {
  if (!this.isModified('password')) {
    return;
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

/** Admin uchun ochiq PIN (pinEnc '+pinEnc' bilan tanlangan bo'lishi kerak). */
userSchema.methods.getPlainPin = function () {
  return decryptPin(this.pinEnc);
};

/** PIN bo'yicha qidiruv uchun hash. */
userSchema.statics.hashPin = function (pin) {
  return hashPin(pin);
};

module.exports = mongoose.model('User', userSchema);
