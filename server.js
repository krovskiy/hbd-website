const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const helmet = require('helmet');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    path: '/hbd-webpage/socket.io'
});


app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      "script-src": ["'self'", "cdn.socket.io", "'unsafe-inline'"],
      "connect-src": ["'self'", "wss:", "ws:", "https://cdn.socket.io"],
      "img-src": ["'self'", "data:", "blob:"],
      "style-src": ["'self'", "'unsafe-inline'"],
      "font-src": ["'self'", "https://kafeshka.cc"]
    }
  }
}));


const dbPath = process.env.NODE_ENV === 'production' ? '/data/messages.db' : 'messages.db';
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Database connection error:', err);
    process.exit(1);
  }
  console.log('Connected to database:', dbPath);
});

app.use('/hbd-webpage', express.static(path.join(__dirname)));

const cldwn_ms = process.env.NODE_ENV === 'production' ? 15000 : 10000;
const lastMessageAt = new Map();
const maxMessageLength = 200; 
const eventEnd = new Date(2025, 10, 5, 23, 59, 59).getTime(); // Nov 5 2025 23:59:59

let messages = [];

db.run('CREATE TABLE IF NOT EXISTS messages (id TEXT, name TEXT, text TEXT, ts TEXT)');

function countWords(text) {
    if (!text) return 0;
    return text.trim().split(/\s+/).filter(Boolean).length;
}

function sanitizeInput(text) {
    if (typeof text !== 'string') return '';
    return text
        .trim()
        .replace(/[\\<>\x00-\x1F\x7F]/g, '')
        .slice(0, maxMessageLength); 
}

io.on('connection', (socket) => {
    
    db.all('SELECT * FROM messages ORDER BY ts ASC', (err, rows) => {
        if (!err) socket.emit('init', rows);
    });

    socket.on('postMessage', ({name, txt}) =>
    {
        try {
            if (typeof txt !== 'string') return;
            if (Date.now() > eventEnd) {
                socket.emit('errorMsg', 'Event has ended. Messages are closed.');
                return;
            }
            if (txt.length > maxMessageLength) {
                socket.emit('errorMsg', `Message too long (${txt.length} chars). Maximum is ${maxMessageLength}.`);
                return;
            }
            const now = Date.now();
            const last = lastMessageAt.get(socket.id) || 0;
            if (now - last < cldwn_ms) {
                socket.emit('errorMsg', 'Calm down! you are sending messages too fast grr');
                return;
            }
            const cleanTxt = sanitizeInput(txt);
            const w = countWords(cleanTxt);
            if (w == 0){
                socket.emit('errorMsg', 'No words!');
                return;
            }
            if (w > 19){
                socket.emit('errorMsg', 'too many words!');
                return;
            }

            const message = {
                id: Date.now().toString(36) + Math.random().toString(36).slice(2,8),
                name: name || 'anon',
                text: cleanTxt,
                wordsCount: w,
                ts: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
            };
            messages.push(message);
            if (messages.length > 500) messages.shift();
            db.run('INSERT INTO messages VALUES (?, ?, ?, ?)', [message.id, message.name, message.text, message.ts], (err) => {
                if (err) console.error('Database insert error:', err);
            });
            lastMessageAt.set(socket.id, now);
            io.emit('newMessage', message);
            console.log(`[${message.ts}] ${message.name}: ${message.text} (${message.wordsCount} words)`);
        } catch (e) {
            console.error(e);
        }
    });
    
    socket.on('disconnect', () =>{
        lastMessageAt.delete(socket.id);
    });
});
const PORT = process.env.PORT || 3000;
server.listen(PORT);
