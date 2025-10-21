const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mysql = require('mysql2');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

// Setup session
app.use(session({
  secret: 'secret_chat_app',
  resave: false,
  saveUninitialized: true
}));

// Koneksi MySQL
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '', // sesuaikan password
  database: 'chat_app'
});

db.connect((err) => {
  if (err) throw err;
  console.log('Connected to MySQL');
});

// === ROUTES ===

// Register
app.post('/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).send('Username & password required');

  const hashed = bcrypt.hashSync(password, 10);
  db.query('INSERT INTO users (username, password) VALUES (?, ?)', [username, hashed], (err, result) => {
    if (err) return res.status(400).send('Username sudah dipakai');
    res.send('Register berhasil');
  });
});

// Login
app.post('/login', (req, res) => {
  const { username, password } = req.body;
  db.query('SELECT * FROM users WHERE username = ?', [username], (err, results) => {
    if (err) return res.status(500).send('Server error');
    if (results.length === 0) return res.status(400).send('Username tidak ditemukan');

    const user = results[0];
    if (!bcrypt.compareSync(password, user.password)) {
      return res.status(400).send('Password salah');
    }

    req.session.userId = user.id;
    req.session.username = user.username;
    res.send('Login berhasil');
  });
});

// Middleware cek login
function isLoggedIn(req, res, next) {
  if (req.session.userId) return next();
  res.redirect('/login.html');
}

// Serve chat page jika login
app.get('/chat', isLoggedIn, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'chat.html'));
});

// Logout
app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login.html');
});

// === SOCKET.IO ===
io.on('connection', (socket) => {
  console.log('User connected');

  socket.on('chat message', ({ username, message }) => {
    if (!username || !message) return;
    io.emit('chat message', { user: username, message });
  });

  socket.on('disconnect', () => {
    console.log('User disconnected');
  });
});

// Start server
server.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});
