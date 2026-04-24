// NovaChat Client
const socket = io({
    // Increase timeout for large video uploads
    timeout: 120000,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 10
});

const $ = id => document.getElementById(id);
const joinScreen = $('joinScreen');
const chatScreen = $('chatScreen');
const joinForm = $('joinForm');
const usernameInput = $('usernameInput');
const chatForm = $('chatForm');
const msgInput = $('msgInput');
const sendBtn = $('sendBtn');
const messagesEl = $('messages');
const messagesInner = $('messagesInner');
const onlineCount = $('onlineCount');
const usersBtn = $('usersBtn');
const usersPanel = $('usersPanel');
const usersList = $('usersList');
const typingBar = $('typingBar');
const attachBtn = $('attachBtn');
const mediaInput = $('mediaInput');
const mediaPreview = $('mediaPreview');
const mediaPreviewInner = $('mediaPreviewInner');
const mediaRemoveBtn = $('mediaRemoveBtn');
const uploadProgress = $('uploadProgress');

let myUsername = '';
let typingTimeout = null;
let pendingMedia = null; // { url, type, name }
let isUploading = false;

function getDevice() {
    const ua = navigator.userAgent;
    if (/Mobi|Android|iPhone|iPad/i.test(ua)) return '📱 Phone';
    return '💻 PC';
}

// --- Join ---
joinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = usernameInput.value.trim();
    if (!name) return;
    myUsername = name;
    socket.emit('join', { username: name, device: getDevice() });
    joinScreen.classList.add('hidden');
    chatScreen.classList.remove('hidden');
    msgInput.focus();
});

// --- Media Upload ---
attachBtn.addEventListener('click', () => mediaInput.click());

mediaInput.addEventListener('change', async () => {
    const file = mediaInput.files[0];
    if (!file) return;

    // Validate file size on client side (200MB)
    const maxSize = 200 * 1024 * 1024;
    if (file.size > maxSize) {
        showToast('File too large! Maximum size is 200MB.', 'error');
        mediaInput.value = '';
        return;
    }

    // Show local preview
    showMediaPreview(file);
    showUploadProgress(true);
    isUploading = true;

    // Upload to server with XHR for progress tracking
    const formData = new FormData();
    formData.append('media', file);

    try {
        const result = await uploadWithProgress(formData);
        pendingMedia = { url: result.url, type: result.type, name: result.name };
        showUploadProgress(false);
        showToast('Upload complete ✓', 'success');
        updateSendBtn();
    } catch (err) {
        showToast('Upload failed: ' + (err.message || 'Unknown error'), 'error');
        clearMediaPreview();
        showUploadProgress(false);
    }

    isUploading = false;
    mediaInput.value = '';
});

function uploadWithProgress(formData) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();

        xhr.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
                const percent = Math.round((e.loaded / e.total) * 100);
                updateProgressBar(percent);
            }
        });

        xhr.addEventListener('load', () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    resolve(JSON.parse(xhr.responseText));
                } catch (e) {
                    reject(new Error('Invalid server response'));
                }
            } else {
                try {
                    const err = JSON.parse(xhr.responseText);
                    reject(new Error(err.error || 'Upload failed'));
                } catch (e) {
                    reject(new Error('Upload failed (status ' + xhr.status + ')'));
                }
            }
        });

        xhr.addEventListener('error', () => reject(new Error('Network error during upload')));
        xhr.addEventListener('timeout', () => reject(new Error('Upload timed out')));
        xhr.timeout = 300000; // 5 minute timeout for large videos

        xhr.open('POST', '/upload');
        xhr.send(formData);
    });
}

function showUploadProgress(show) {
    if (uploadProgress) {
        uploadProgress.classList.toggle('hidden', !show);
        if (show) updateProgressBar(0);
    }
}

function updateProgressBar(percent) {
    const bar = document.getElementById('progressBar');
    const text = document.getElementById('progressText');
    if (bar) bar.style.width = percent + '%';
    if (text) text.textContent = percent + '%';
}

function showMediaPreview(file) {
    mediaPreviewInner.innerHTML = '';
    const type = file.type.split('/')[0];

    if (type === 'image') {
        const img = document.createElement('img');
        img.src = URL.createObjectURL(file);
        mediaPreviewInner.appendChild(img);
    } else if (type === 'video') {
        const vid = document.createElement('video');
        vid.src = URL.createObjectURL(file);
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = 'metadata';
        mediaPreviewInner.appendChild(vid);
    } else {
        const label = document.createElement('div');
        label.className = 'audio-label';
        label.textContent = '🎵 ' + file.name;
        mediaPreviewInner.appendChild(label);
    }

    mediaPreview.classList.remove('hidden');
}

function clearMediaPreview() {
    pendingMedia = null;
    mediaPreviewInner.innerHTML = '';
    mediaPreview.classList.add('hidden');
    mediaInput.value = '';
    showUploadProgress(false);
    updateSendBtn();
}

mediaRemoveBtn.addEventListener('click', clearMediaPreview);

function updateSendBtn() {
    sendBtn.disabled = !(msgInput.value.trim() || pendingMedia) || isUploading;
}

// --- Send Message ---
chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = msgInput.value.trim();
    if ((!text && !pendingMedia) || isUploading) return;

    socket.emit('chat-message', { text, media: pendingMedia });
    socket.emit('typing', false);
    msgInput.value = '';
    msgInput.style.height = 'auto';
    clearMediaPreview();
    sendBtn.disabled = true;
});

msgInput.addEventListener('input', () => {
    updateSendBtn();
    msgInput.style.height = 'auto';
    msgInput.style.height = Math.min(msgInput.scrollHeight, 120) + 'px';
    socket.emit('typing', true);
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => socket.emit('typing', false), 1500);
});

msgInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        chatForm.dispatchEvent(new Event('submit'));
    }
});

// --- Receive ---
socket.on('chat-message', (msg) => {
    appendMessage(msg);
    scrollBottom();
});

socket.on('history', (messages) => {
    messages.forEach(m => appendMessage(m, false));
    scrollBottom();
});

socket.on('preserved', (messages) => {
    if (messages.length > 0) {
        // Add a divider for preserved messages
        const divider = document.createElement('div');
        divider.className = 'preserved-divider';
        divider.innerHTML = '<span>📌 Preserved Messages</span>';
        messagesInner.appendChild(divider);

        messages.forEach(m => {
            m.preserved = true;
            appendMessage(m, false);
        });

        // End divider
        const endDivider = document.createElement('div');
        endDivider.className = 'preserved-divider end';
        endDivider.innerHTML = '<span>Recent Messages</span>';
        messagesInner.appendChild(endDivider);
    }
});

socket.on('user-joined', ({ user }) => {
    appendSystem(`${user.username} joined the chat ${user.device}`);
    scrollBottom();
});

socket.on('user-left', ({ username }) => {
    appendSystem(`${username} left the chat`);
    scrollBottom();
});

socket.on('online-users', (users) => {
    onlineCount.textContent = `${users.length} online`;
    renderUsers(users);
});

socket.on('message-preserved', ({ msgId, preserve }) => {
    const msgEl = document.querySelector(`[data-msg-id="${msgId}"]`);
    if (msgEl) {
        if (preserve) {
            msgEl.classList.add('preserved');
            const pinIcon = msgEl.querySelector('.pin-indicator');
            if (!pinIcon) {
                const indicator = document.createElement('div');
                indicator.className = 'pin-indicator';
                indicator.innerHTML = '📌';
                msgEl.querySelector('.msg-body').prepend(indicator);
            }
        } else {
            msgEl.classList.remove('preserved');
            const pinIcon = msgEl.querySelector('.pin-indicator');
            if (pinIcon) pinIcon.remove();
        }
        // Update pin button state
        const pinBtn = msgEl.querySelector('.pin-btn');
        if (pinBtn) {
            pinBtn.classList.toggle('pinned', preserve);
            pinBtn.title = preserve ? 'Unpin message' : 'Pin message';
            pinBtn.innerHTML = preserve
                ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5v6l1 1 1-1v-6h5v-2l-2-2z"/></svg>'
                : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5v6l1 1 1-1v-6h5v-2l-2-2z"/></svg>';
        }
    }
});

const typingUsers = new Set();
socket.on('typing', ({ username, isTyping }) => {
    if (username === myUsername) return;
    if (isTyping) typingUsers.add(username); else typingUsers.delete(username);
    if (typingUsers.size > 0) {
        const names = Array.from(typingUsers);
        typingBar.textContent = names.length === 1 ? `${names[0]} is typing...` : `${names.join(', ')} are typing...`;
    } else {
        typingBar.textContent = '';
    }
});

// --- DOM ---
function appendMessage(msg, animate = true) {
    const isMine = msg.username === myUsername;
    const div = document.createElement('div');
    div.className = `msg${isMine ? ' mine' : ''}${msg.preserved ? ' preserved' : ''}`;
    div.setAttribute('data-msg-id', msg.id);
    if (!animate) div.style.animation = 'none';

    const initial = msg.username.charAt(0).toUpperCase();
    const time = new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    let mediaHTML = '';
    if (msg.media) {
        if (msg.media.type === 'image') {
            mediaHTML = `<div class="msg-media"><img src="${esc(msg.media.url)}" alt="shared image" onclick="openLightbox(this.src)"><div class="media-filename">${esc(msg.media.name)}</div></div>`;
        } else if (msg.media.type === 'video') {
            mediaHTML = `<div class="msg-media"><video src="${esc(msg.media.url)}" controls playsinline preload="metadata" webkit-playsinline></video><div class="media-filename">${esc(msg.media.name)}</div></div>`;
        } else if (msg.media.type === 'audio') {
            mediaHTML = `<div class="msg-media"><audio src="${esc(msg.media.url)}" controls preload="metadata"></audio><div class="media-filename">${esc(msg.media.name)}</div></div>`;
        }
    }

    const textHTML = msg.text ? esc(msg.text).replace(/\n/g, '<br>') : '';

    const isPinned = msg.preserved;
    const pinBtnHTML = `<button class="pin-btn${isPinned ? ' pinned' : ''}" title="${isPinned ? 'Unpin message' : 'Pin message'}" onclick="togglePin('${esc(msg.id)}', ${!isPinned})">
        ${isPinned
            ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5v6l1 1 1-1v-6h5v-2l-2-2z"/></svg>'
            : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5v6l1 1 1-1v-6h5v-2l-2-2z"/></svg>'
        }
    </button>`;

    div.innerHTML = `
        <div class="msg-avatar" style="background:${msg.color}">${initial}</div>
        <div class="msg-body">
            ${isPinned ? '<div class="pin-indicator">📌</div>' : ''}
            <div class="msg-name" style="color:${msg.color}">
                ${esc(msg.username)}
                <span class="msg-device-tag">${esc(msg.device)}</span>
            </div>
            <div class="msg-bubble">${textHTML}${mediaHTML}</div>
            <div class="msg-footer">
                <span class="msg-time">${time}</span>
                ${pinBtnHTML}
            </div>
        </div>`;
    messagesInner.appendChild(div);
}

function togglePin(msgId, preserve) {
    socket.emit('preserve-message', { msgId, preserve });
}
window.togglePin = togglePin;

function appendSystem(text) {
    const div = document.createElement('div');
    div.className = 'sys-msg';
    div.innerHTML = `<span>${esc(text)}</span>`;
    messagesInner.appendChild(div);
}

function renderUsers(users) {
    usersList.innerHTML = '';
    users.forEach(u => {
        const div = document.createElement('div');
        div.className = 'user-item';
        div.innerHTML = `<span class="user-dot" style="background:${u.color}"></span>
            <span>${esc(u.username)}</span>
            <span class="user-device">${esc(u.device)}</span>`;
        usersList.appendChild(div);
    });
}

function scrollBottom() {
    requestAnimationFrame(() => { messagesEl.scrollTop = messagesEl.scrollHeight; });
}

function esc(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
}

// Toast notification
function showToast(message, type = 'info') {
    const existing = document.querySelector('.toast');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add('show'));

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Lightbox
function openLightbox(src) {
    const lb = document.createElement('div');
    lb.className = 'lightbox';
    lb.innerHTML = `<img src="${src}">`;
    lb.addEventListener('click', () => lb.remove());
    document.body.appendChild(lb);
}
window.openLightbox = openLightbox;

// Toggle users panel
usersBtn.addEventListener('click', () => usersPanel.classList.toggle('hidden'));
document.addEventListener('click', (e) => {
    if (!usersPanel.contains(e.target) && e.target !== usersBtn && !usersBtn.contains(e.target))
        usersPanel.classList.add('hidden');
});

usernameInput.focus();
