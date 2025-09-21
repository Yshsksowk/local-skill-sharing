const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bodyParser = require('body-parser');
const path = require('path');
const { spawn } = require('child_process');

const app = express();
const port = 3000;

// Middleware
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static('public'));

// Initialize database
const db = new sqlite3.Database('database.db');

// Create tables
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    skills TEXT,
    location TEXT,
    lat REAL,
    lng REAL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT,
    rate TEXT,
    location TEXT,
    lat REAL,
    lng REAL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    service_id INTEGER,
    user_id INTEGER,
    rating INTEGER,
    comment TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(service_id) REFERENCES services(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);
  
  // Insert some sample data
  db.get("SELECT COUNT(*) as count FROM services", (err, row) => {
    if (row.count === 0) {
      db.run(`INSERT INTO services (user_id, title, description, category, rate, location, lat, lng) 
              VALUES (1, 'Math Tutoring', 'Experienced math tutor for high school students', 'Tutoring', '$25/hour', 'London', 51.5074, -0.1278)`);
      db.run(`INSERT INTO services (user_id, title, description, category, rate, location, lat, lng) 
              VALUES (1, 'Computer Repair', 'Professional computer and laptop repair services', 'Repair', '$50 fixed', 'London', 51.5112, -0.1196)`);
      db.run(`INSERT INTO services (user_id, title, description, category, rate, location, lat, lng) 
              VALUES (1, 'Guitar Lessons', 'Beginner to advanced guitar lessons', 'Music', '$30/hour', 'London', 51.5090, -0.1300)`);
    }
  });
});

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Get all services
app.get('/api/services', (req, res) => {
  const { lat, lng, radius = 10, category } = req.query;
  
  let query = `
    SELECT s.*, u.name as provider_name, 
    (SELECT AVG(rating) FROM reviews WHERE service_id = s.id) as avg_rating,
    (SELECT COUNT(*) FROM reviews WHERE service_id = s.id) as review_count
    FROM services s
    LEFT JOIN users u ON s.user_id = u.id
  `;
  
  const params = [];
  
  if (lat && lng) {
    query += ` WHERE (s.lat BETWEEN ? AND ?) AND (s.lng BETWEEN ? AND ?)`;
    params.push(parseFloat(lat) - 0.1, parseFloat(lat) + 0.1, 
                parseFloat(lng) - 0.1, parseFloat(lng) + 0.1);
  }
  
  if (category && category !== 'all') {
    query += params.length ? ' AND' : ' WHERE';
    query += ' s.category = ?';
    params.push(category);
  }
  
  db.all(query, params, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

// Get reviews for a service
app.get('/api/services/:id/reviews', (req, res) => {
  const serviceId = req.params.id;
  
  db.all(
    `SELECT r.*, u.name as user_name FROM reviews r 
     LEFT JOIN users u ON r.user_id = u.id 
     WHERE r.service_id = ? ORDER BY r.created_at DESC`,
    [serviceId],
    (err, rows) => {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json(rows);
    }
  );
});

// Add a new service
app.post('/api/services', (req, res) => {
  const { userId, title, description, category, rate, location } = req.body;
  
  // For simplicity, using random coordinates near London
  const lat = (Math.random() * 0.02) + 51.5;
  const lng = (Math.random() * 0.02) - 0.1;
  
  db.run(
    `INSERT INTO services (user_id, title, description, category, rate, location, lat, lng) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [userId, title, description, category, rate, location, lat, lng],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ id: this.lastID, message: 'Service added successfully' });
    }
  );
});

// Add a review
app.post('/api/reviews', (req, res) => {
  const { serviceId, userId, rating, comment } = req.body;
  
  db.run(
    `INSERT INTO reviews (service_id, user_id, rating, comment) 
     VALUES (?, ?, ?, ?)`,
    [serviceId, userId, rating, comment],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ id: this.lastID, message: 'Review added successfully' });
    }
  );
});

// Register a new user
app.post('/api/register', (req, res) => {
  const { name, email, password, skills, location } = req.body;
  
  // In a real app, you would hash the password
  db.run(
    `INSERT INTO users (name, email, password, skills, location) 
     VALUES (?, ?, ?, ?, ?)`,
    [name, email, password, skills, location],
    function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({ id: this.lastID, message: 'User registered successfully' });
    }
  );
});

// Process data with Python
app.get('/api/process-data', (req, res) => {
  const pythonProcess = spawn('python', ['data_processor.py']);
  
  pythonProcess.stdout.on('data', (data) => {
    console.log(`Python output: ${data}`);
    res.json({ message: 'Data processed successfully', output: data.toString() });
  });
  
  pythonProcess.stderr.on('data', (data) => {
    console.error(`Python error: ${data}`);
    res.status(500).json({ error: data.toString() });
  });
});

// Start server
app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});