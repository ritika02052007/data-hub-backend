require('dotenv').config();
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const express = require('express');

const mongoose = require('mongoose');
const cors = require('cors');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const Post = require('./models/Post');
const User = require('./models/User');

const app = express();

// ---------- CORS ----------
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.FRONTEND_URL || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean),
];

app.use(
  cors({
    origin(origin, callback) {
      // Postman / server-to-server requests me origin nahi hota
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
  })
);
app.use(express.json());

// ---------- CLOUDINARY + MULTER ----------
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter(req, file, cb) {
    if (file.mimetype.startsWith('image/')) return cb(null, true);
    cb(new Error('Sirf image file allowed hai'));
  },
});

const uploadToCloudinary = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: 'data-hub-posts' },
      (err, result) => (err ? reject(err) : resolve(result))
    );
    stream.end(buffer);
  });

// ---------- HEALTH CHECK ----------
app.get('/', (req, res) => res.json({ status: 'ok', message: 'Data Hub API running' }));

// ---------- USER ROUTE ----------
app.post('/api/users', async (req, res) => {
  try {
    const user = await User.create(req.body);
    res.status(201).json(user);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ---------- POST ROUTES ----------
// CREATE (multipart/form-data: title, content, optional image, optional authorId)
app.post('/api/posts', upload.single('image'), async (req, res) => {
  try {
    const data = { ...req.body };
    if (!data.authorId) delete data.authorId;

    if (req.file) {
      const result = await uploadToCloudinary(req.file.buffer);
      data.thumbnail = result.secure_url; // sirf URL string save hoti hai
    }

    const post = await Post.create(data);
    res.status(201).json(post);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// READ ALL
app.get('/api/posts', async (req, res) => {
  try {
    const posts = await Post.find().sort({ createdAt: -1 }).populate('authorId');
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// READ RECENT (3)
app.get('/api/posts/recent', async (req, res) => {
  try {
    const posts = await Post.find().sort({ createdAt: -1 }).limit(3).populate('authorId');
    res.json(posts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE
app.delete('/api/posts/:id', async (req, res) => {
  try {
    const deleted = await Post.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Post not found' });
    res.json({ message: 'Post deleted', id: req.params.id });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ---------- ERROR HANDLER (multer / cors errors) ----------
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Image 5 MB se chhoti honi chahiye' : err.message;
    return res.status(400).json({ error: msg });
  }
  console.error(err.message);
  res.status(400).json({ error: err.message });
});

// ---------- SERVER START ----------
const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => console.error('Connection error:', err.message));
