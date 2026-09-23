require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();

// 1. Connect to MongoDB (Uses Cloud URI from .env or falls back to local database)
const dbURI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/studygoal';

mongoose.connect(dbURI)
  .then(() => console.log('✅ Connected to MongoDB successfully!'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// 2. Define User Schema & Model
const userSchema = new mongoose.Schema({
  fullname: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});
const User = mongoose.model('User', userSchema);

// 3. Define Goal Schema & Model
const goalSchema = new mongoose.Schema({
  userEmail: { type: String, required: true },
  text: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});
const Goal = mongoose.model('Goal', goalSchema);

// 4. Middleware Setup
app.set('view engine', 'ejs');
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.use(session({
  secret: process.env.SESSION_SECRET || 'studygoal_secret_key',
  resave: false,
  saveUninitialized: true
}));

// 5. Routes
app.get('/', (req, res) => res.redirect('/login'));

app.get('/signup', (req, res) => res.render('signup', { error: null }));

app.get('/login', (req, res) => res.render('login', { error: null }));

// Signup POST Route
app.post('/signup', async (req, res) => {
  const { fullname, email, password } = req.body;

  try {
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.render('signup', { error: 'Email already registered!' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await User.create({
      fullname,
      email,
      password: hashedPassword
    });

    res.redirect('/login');
  } catch (err) {
    console.error(err);
    res.status(500).send("Error creating account");
  }
});

// Login POST Route
app.post('/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const userData = await User.findOne({ email });

    if (!userData) {
      return res.render('login', { error: 'User not found!' });
    }

    const isMatch = await bcrypt.compare(password, userData.password);

    if (isMatch) {
      req.session.user = { fullname: userData.fullname, email: userData.email };
      res.redirect('/dashboard');
    } else {
      res.render('login', { error: 'Invalid password!' });
    }
  } catch (err) {
    console.error(err);
    res.status(500).send("Login error");
  }
});

// Dashboard GET Route
app.get('/dashboard', async (req, res) => {
  if (!req.session.user) return res.redirect('/login');

  try {
    const goals = await Goal.find({ userEmail: req.session.user.email }).sort({ createdAt: -1 });

    res.render('dashboard', { user: req.session.user, goals: goals });
  } catch (err) {
    console.error(err);
    res.render('dashboard', { user: req.session.user, goals: [] });
  }
});

// Add Goal POST Route
app.post('/add-goal', async (req, res) => {
  if (!req.session.user) return res.redirect('/login');
  
  const goalText = req.body.goal;
  const userEmail = req.session.user.email;

  try {
    await Goal.create({
      userEmail,
      text: goalText
    });
    res.redirect('/dashboard');
  } catch (err) {
    res.status(500).send("Error adding goal");
  }
});

// Delete Goal POST Route
app.post('/delete-goal', async (req, res) => {
  if (!req.session.user) return res.redirect('/login');

  const goalId = req.body.goalId;

  try {
    await Goal.findByIdAndDelete(goalId);
    res.redirect('/dashboard');
  } catch (err) {
    res.status(500).send("Error deleting goal");
  }
});

// Logout Route
app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login');
});

// 6. Start Express Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));