const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const cors = require('cors');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Database connection pool
const pool = mysql.createPool({
  host: 'localhost',
  user: 'escape_user',
  password: 'escape_password',
  database: 'escape_room',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Challenge definitions
const CHALLENGES = {
  networking: {
    id: 1,
    title: 'Network Configuration Mystery',
    description: 'Fix the misconfigured network to reveal the code',
    validation: async (answer) => {
      // Custom validation logic
      return answer.toLowerCase().trim() === 'subnet255';
    },
    code: 'NET-7894'
  },
  database: {
    id: 2,
    title: 'Database Corruption',
    description: 'Restore the corrupted database query to find the hidden code',
    validation: async (answer) => {
      // Validate SQL query or result
      return answer.toLowerCase().includes('select') && answer.includes('encrypted_code');
    },
    code: 'DB-3421'
  },
  webdev: {
    id: 3,
    title: 'Broken Web Application',
    description: 'Fix the frontend bugs to unlock the next stage',
    validation: async (answer) => {
      // Check if specific elements are fixed
      return answer === 'FIXED-CORS-XSS';
    },
    code: 'WEB-9012'
  },
  cybersecurity: {
    id: 4,
    title: 'Security Breach',
    description: 'Identify and patch the vulnerability',
    validation: async (answer) => {
      // Validate security fix
      return answer.toLowerCase().includes('sql injection') || answer.includes('SQLi');
    },
    code: 'SEC-5678'
  }
};

// Initialize database tables
async function initDB() {
  const connection = await pool.getConnection();
  try {
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        end_time TIMESTAMP NULL,
        completed BOOLEAN DEFAULT FALSE,
        total_time INT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS progress (
        id INT AUTO_INCREMENT PRIMARY KEY,
        session_id INT NOT NULL,
        challenge_id INT NOT NULL,
        completed BOOLEAN DEFAULT FALSE,
        completion_time TIMESTAMP NULL,
        attempts INT DEFAULT 0,
        FOREIGN KEY (session_id) REFERENCES sessions(id)
      )
    `);

    await connection.query(`
      CREATE TABLE IF NOT EXISTS leaderboard (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        completion_time INT NOT NULL,
        completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )
    `);

    console.log('Database initialized successfully');
  } finally {
    connection.release();
  }
}

// API Routes

// User registration
app.post('/api/register', async (req, res) => {
  const { username, email, password } = req.body;
  
  try {
    const hash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
      [username, email, hash]
    );
    
    res.json({ 
      success: true, 
      userId: result.insertId,
      message: 'Registration successful' 
    });
  } catch (err) {
    res.status(400).json({ 
      success: false, 
      error: err.code === 'ER_DUP_ENTRY' ? 'Username or email already exists' : 'Registration failed' 
    });
  }
});

// User login
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;
  
  try {
    const [users] = await pool.query(
      'SELECT * FROM users WHERE username = ?',
      [username]
    );
    
    if (users.length === 0) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }
    
    const user = users[0];
    const match = await bcrypt.compare(password, user.password_hash);
    
    if (!match) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }
    
    res.json({ 
      success: true, 
      userId: user.id,
      username: user.username 
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Login failed' });
  }
});

// Start new session
app.post('/api/session/start', async (req, res) => {
  const { userId } = req.body;
  
  try {
    const [result] = await pool.query(
      'INSERT INTO sessions (user_id) VALUES (?)',
      [userId]
    );
    
    const sessionId = result.insertId;
    
    // Initialize progress for all challenges
    for (const key in CHALLENGES) {
      await pool.query(
        'INSERT INTO progress (session_id, challenge_id) VALUES (?, ?)',
        [sessionId, CHALLENGES[key].id]
      );
    }
    
    res.json({ success: true, sessionId });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to start session' });
  }
});

// Get challenge details
app.get('/api/challenge/:type', (req, res) => {
  const { type } = req.params;
  const challenge = CHALLENGES[type];
  
  if (!challenge) {
    return res.status(404).json({ success: false, error: 'Challenge not found' });
  }
  
  // Don't send the code or validation function
  res.json({
    success: true,
    challenge: {
      id: challenge.id,
      title: challenge.title,
      description: challenge.description
    }
  });
});

// Submit challenge answer
app.post('/api/challenge/submit', async (req, res) => {
  const { sessionId, challengeType, answer } = req.body;
  
  try {
    const challenge = CHALLENGES[challengeType];
    
    if (!challenge) {
      return res.status(404).json({ success: false, error: 'Invalid challenge' });
    }
    
    // Increment attempts
    await pool.query(
      'UPDATE progress SET attempts = attempts + 1 WHERE session_id = ? AND challenge_id = ?',
      [sessionId, challenge.id]
    );
    
    // Validate answer
    const isCorrect = await challenge.validation(answer);
    
    if (isCorrect) {
      // Mark as completed
      await pool.query(
        'UPDATE progress SET completed = TRUE, completion_time = NOW() WHERE session_id = ? AND challenge_id = ?',
        [sessionId, challenge.id]
      );
      
      res.json({ 
        success: true, 
        correct: true,
        code: challenge.code,
        message: 'Challenge completed!' 
      });
    } else {
      res.json({ 
        success: true, 
        correct: false,
        message: 'Incorrect answer. Try again!' 
      });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: 'Submission failed' });
  }
});

// Complete session
app.post('/api/session/complete', async (req, res) => {
  const { sessionId } = req.body;
  
  try {
    // Get session start time
    const [sessions] = await pool.query(
      'SELECT user_id, start_time FROM sessions WHERE id = ?',
      [sessionId]
    );
    
    if (sessions.length === 0) {
      return res.status(404).json({ success: false, error: 'Session not found' });
    }
    
    const session = sessions[0];
    const totalTime = Math.floor((Date.now() - new Date(session.start_time)) / 1000);
    
    // Update session
    await pool.query(
      'UPDATE sessions SET end_time = NOW(), completed = TRUE, total_time = ? WHERE id = ?',
      [totalTime, sessionId]
    );
    
    // Add to leaderboard
    await pool.query(
      'INSERT INTO leaderboard (user_id, completion_time) VALUES (?, ?)',
      [session.user_id, totalTime]
    );
    
    res.json({ 
      success: true, 
      totalTime,
      message: 'Congratulations! You escaped!' 
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to complete session' });
  }
});

// Get leaderboard
app.get('/api/leaderboard', async (req, res) => {
  try {
    const [results] = await pool.query(`
      SELECT u.username, l.completion_time, l.completed_at
      FROM leaderboard l
      JOIN users u ON l.user_id = u.id
      ORDER BY l.completion_time ASC
      LIMIT 10
    `);
    
    res.json({ success: true, leaderboard: results });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch leaderboard' });
  }
});

// Get session progress
app.get('/api/session/:sessionId/progress', async (req, res) => {
  const { sessionId } = req.params;
  
  try {
    const [progress] = await pool.query(
      'SELECT * FROM progress WHERE session_id = ?',
      [sessionId]
    );
    
    res.json({ success: true, progress });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to fetch progress' });
  }
});

// Docker container management for challenges
app.post('/api/vm/create/:challengeType', async (req, res) => {
  const { challengeType } = req.params;
  const { sessionId } = req.body;
  
  try {
    // Create Docker container for specific challenge
    const containerName = `escape_${challengeType}_${sessionId}`;
    
    let dockerImage;
    switch(challengeType) {
      case 'networking':
        dockerImage = 'escape-network-challenge';
        break;
      case 'database':
        dockerImage = 'escape-database-challenge';
        break;
      case 'webdev':
        dockerImage = 'escape-webdev-challenge';
        break;
      case 'cybersecurity':
        dockerImage = 'escape-security-challenge';
        break;
      default:
        return res.status(400).json({ success: false, error: 'Invalid challenge type' });
    }
    
    // Run Docker container
    const { stdout } = await execPromise(
      `docker run -d --name ${containerName} -p 0:80 ${dockerImage}`
    );
    
    const containerId = stdout.trim();
    
    // Get assigned port
    const { stdout: portInfo } = await execPromise(
      `docker port ${containerId} 80`
    );
    
    const port = portInfo.split(':')[1].trim();
    
    res.json({ 
      success: true, 
      containerId,
      accessUrl: `http://localhost:${port}`,
      message: 'Challenge environment ready' 
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to create challenge environment' });
  }
});

// Clean up Docker container
app.delete('/api/vm/destroy/:containerId', async (req, res) => {
  const { containerId } = req.params;
  
  try {
    await execPromise(`docker stop ${containerId}`);
    await execPromise(`docker rm ${containerId}`);
    
    res.json({ success: true, message: 'Challenge environment cleaned up' });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Failed to destroy container' });
  }
});

// Start server
initDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Escape Room server running on http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});