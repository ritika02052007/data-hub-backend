const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  content: { type: String, required: true, trim: true },
  createdAt: { type: Date, default: Date.now },
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  thumbnail: String, // sirf Cloudinary URL, image MongoDB me save nahi hoti
});

module.exports = mongoose.model('Post', postSchema);
