const mongoose = require('mongoose');

// Agar aapka Sprint 10 wala User.js already hai, to wahi use karo aur ye file ignore karo.
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, trim: true, lowercase: true },
});

module.exports = mongoose.model('User', userSchema);
