const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: '*' },
    maxHttpBufferSize: 200 * 1024 * 1024 // 200MB for socket
});

// Ensure uploads dir exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

// Preserved messages file
const preservedFile = path.join(__dirname, 'preserved_messages.json');
function loadPreserved() {
    try {
        if (fs.existsSync(preservedFile)) {
            return JSON.parse(fs.readFileSync(preservedFile, 'utf8'));
        }
    } catch (e) { console.error('Error loading preserved messages:', e); }
    return [];
}
function savePreserved(messages) {
    try {
        fs.writeFileSync(preservedFile, JSON.stringify(messages, null, 2), 'utf8');
    } catch (e) { console.error('Error saving preserved messages:', e); }
}

let preservedMessages = loadPreserved();

// Multer config — increased limit for phone videos
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDir),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname) || guessExtension(file.mimetype);
        cb(null, Date.now() + '_' + Math.random().toString(36).slice(2, 8) + ext);
    }
});

// Guess extension from mimetype when originalname has none (common on mobile)
function guessExtension(mimetype) {
    const map = {
        'video/mp4': '.mp4', 'video/quicktime': '.mov', 'video/webm': '.webm',
        'video/3gpp': '.3gp', 'video/x-matroska': '.mkv', 'video/avi': '.avi',
        'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif',
        'image/webp': '.webp', 'image/heic': '.heic', 'image/heif': '.heif',
        'audio/mpeg': '.mp3', 'audio/wav': '.wav', 'audio/ogg': '.ogg',
        'audio/aac': '.aac', 'audio/mp4': '.m4a',
    };
    return map[mimetype] || '';
}

const upload = multer({
    storage,
    limits: { fileSize: 200 * 1024 * 1024 }, // 200MB — phone videos can be large
    fileFilter: (req, file, cb) => {
        // More permissive filter — accept any image, video, audio type
        const allowed = /^(image|video|audio)\//;
        if (allowed.test(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Only images, videos, and audio files are allowed'));
        }
    }
});

app.use(express.static('public'));
app.use('/uploads', express.static(uploadsDir));

// File upload endpoint — handle errors gracefully for mobile
app.post('/upload', (req, res) => {
    upload.single('media')(req, res, (err) => {
        if (err) {
            if (err instanceof multer.MulterError) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return res.status(413).json({ error: 'File too large. Maximum size is 200MB.' });
                }
                return res.status(400).json({ error: err.message });
            }
            return res.status(400).json({ error: err.message || 'Upload failed' });
        }
        if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

        const fileUrl = '/uploads/' + req.file.filename;
        const fileType = req.file.mimetype.split('/')[0]; // image, video, audio
        res.json({ url: fileUrl, type: fileType, name: req.file.originalname });
    });
});

// --- API for preserved messages ---
app.get('/api/preserved', (req, res) => {
    res.json(preservedMessages);
});

// --- State ---
const users = new Map();
const messageHistory = [];
const MAX_HISTORY = 500;

const COLORS = [
    '#a78bfa','#f472b6','#34d399','#fbbf24','#60a5fa',
    '#f87171','#38bdf8','#c084fc','#fb923c','#4ade80'
];
let colorIndex = 0;
function getNextColor() { return COLORS[colorIndex++ % COLORS.length]; }
function getOnlineUsers() { return Array.from(users.values()); }

io.on('connection', (socket) => {
    console.log(`[+] Connected: ${socket.id}`);

    socket.on('join', ({ username, device }) => {
        const user = { username, color: getNextColor(), device: device || 'unknown', id: socket.id };
        users.set(socket.id, user);
        // Send preserved messages first, then regular history
        socket.emit('preserved', preservedMessages);
        socket.emit('history', messageHistory);
        io.emit('user-joined', { user, onlineUsers: getOnlineUsers() });
        io.emit('online-users', getOnlineUsers());
        console.log(`[JOIN] ${username} (${device})`);
    });

    socket.on('chat-message', (data) => {
        const user = users.get(socket.id);
        if (!user) return;

        const msg = {
            id: Date.now() + '_' + socket.id,
            username: user.username,
            color: user.color,
            device: user.device,
            text: data.text || '',
            media: data.media || null, // { url, type, name }
            timestamp: new Date().toISOString(),
            preserved: false
        };

        messageHistory.push(msg);
        if (messageHistory.length > MAX_HISTORY) messageHistory.shift();
        io.emit('chat-message', msg);
        console.log(`[MSG] ${user.username}: ${data.text || '[media]'}`);
    });

    // Preserve / unpreserve a message
    socket.on('preserve-message', ({ msgId, preserve }) => {
        // Find in message history
        const msg = messageHistory.find(m => m.id === msgId);
        if (msg) {
            msg.preserved = preserve;
        }

        if (preserve) {
            // Add to preserved if not already there
            const exists = preservedMessages.find(m => m.id === msgId);
            if (!exists && msg) {
                preservedMessages.push({ ...msg, preserved: true });
                savePreserved(preservedMessages);
            }
        } else {
            // Remove from preserved
            preservedMessages = preservedMessages.filter(m => m.id !== msgId);
            savePreserved(preservedMessages);
        }

        // Broadcast the change to all clients
        io.emit('message-preserved', { msgId, preserve });
        console.log(`[${preserve ? 'PIN' : 'UNPIN'}] Message ${msgId}`);
    });

    socket.on('typing', (isTyping) => {
        const user = users.get(socket.id);
        if (user) socket.broadcast.emit('typing', { username: user.username, isTyping });
    });

    socket.on('disconnect', () => {
        const user = users.get(socket.id);
        if (user) {
            users.delete(socket.id);
            io.emit('user-left', { username: user.username, onlineUsers: getOnlineUsers() });
            io.emit('online-users', getOnlineUsers());
            console.log(`[-] ${user.username} disconnected`);
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log('\n========================================');
    console.log('   NovaChat — Real-time Messaging');
    console.log('========================================\n');
    console.log(`   Local:   http://localhost:${PORT}`);
    const nets = os.networkInterfaces();
    for (const name of Object.keys(nets)) {
        for (const net of nets[name]) {
            if (net.family === 'IPv4' && !net.internal)
                console.log(`   Network: http://${net.address}:${PORT}  <-- Use this on your PHONE`);
        }
    }
    console.log('\n   Open the Network URL on your phone');
    console.log('   (both devices must be on same WiFi)\n');
    console.log('========================================\n');
});
