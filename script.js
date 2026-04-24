// ============================================
// NovaMind — Chat Engine
// ============================================

const DOM = {
    messagesContainer: document.getElementById('messagesContainer'),
    messagesList: document.getElementById('messagesList'),
    welcomeScreen: document.getElementById('welcomeScreen'),
    typingIndicator: document.getElementById('typingIndicator'),
    inputForm: document.getElementById('inputForm'),
    userInput: document.getElementById('userInput'),
    sendBtn: document.getElementById('sendBtn'),
    newChatBtn: document.getElementById('newChatBtn'),
    clearChatBtn: document.getElementById('clearChatBtn'),
    chatHistory: document.getElementById('chatHistory'),
    chatTitle: document.getElementById('chatTitle'),
    modelSelect: document.getElementById('modelSelect'),
    sidebar: document.getElementById('sidebar'),
    sidebarToggle: document.getElementById('sidebarToggle'),
    mobileMenuBtn: document.getElementById('mobileMenuBtn'),
};

// --- State ---
let conversations = JSON.parse(localStorage.getItem('nova_conversations') || '{}');
let activeConversationId = null;
let isTyping = false;

// --- Personality Responses ---
const personalities = {
    assistant: {
        greetings: [
            "Hello! How can I help you today? 😊",
            "Hi there! I'm ready to assist you with anything you need.",
            "Hey! What can I do for you today?"
        ],
        responses: {
            default: [
                "That's a great question! Let me think about this...\n\n{topic} is quite interesting. Here's what I can share:\n\n1. **Key Insight**: This touches on fundamental concepts that are worth exploring deeper.\n2. **Practical Application**: You could apply this knowledge in several ways.\n3. **Further Reading**: I'd recommend looking into related topics to build a fuller picture.\n\nWould you like me to elaborate on any of these points?",
                "Great question! Here's my take:\n\n**Understanding {topic}:**\nThis is a multifaceted subject. The core idea revolves around how different elements interact and influence each other.\n\n**Key Points:**\n- It's important to consider the broader context\n- There are multiple valid perspectives on this\n- Practical experience often reveals nuances that theory misses\n\nWhat specific aspect interests you most?",
                "I'd be happy to help with that! 🎯\n\nWhen it comes to **{topic}**, there are several angles to consider:\n\n• **The fundamentals** — Understanding the basics gives you a strong foundation\n• **Common patterns** — Look for recurring themes and approaches\n• **Best practices** — Following established guidelines saves time and effort\n\nShall I go deeper into any particular area?"
            ],
            coding: [
                "Here's a coding approach for that:\n\n```javascript\n// Example implementation\nfunction solve(input) {\n    // Step 1: Parse the input\n    const data = parseInput(input);\n    \n    // Step 2: Process the data\n    const result = data.map(item => {\n        return transform(item);\n    });\n    \n    // Step 3: Return the result\n    return result;\n}\n```\n\n**Key considerations:**\n- Always validate your inputs\n- Handle edge cases gracefully\n- Write tests to verify your logic\n\nWant me to adapt this to your specific use case?",
                "Let me help with that coding challenge! 💻\n\nHere's a solid approach:\n\n```python\n# Clean, efficient solution\ndef process(data):\n    results = []\n    for item in data:\n        if validate(item):\n            results.append(transform(item))\n    return results\n```\n\n**Tips:**\n1. Keep functions small and focused\n2. Use meaningful variable names\n3. Comment the *why*, not the *what*\n\nNeed me to explain any part in more detail?"
            ],
            greeting: [
                "Hello! 👋 Great to see you! I'm NovaMind, your AI assistant running right on your PC. I can help with:\n\n• 💡 **Ideas & brainstorming**\n• 💻 **Coding & technical questions**\n• 📝 **Writing & editing**\n• 🧠 **Learning new topics**\n\nWhat would you like to explore today?",
                "Hey there! Welcome to NovaMind! 🚀\n\nI'm here to chat and help with whatever you need. Whether it's coding, creative writing, problem-solving, or just a friendly conversation — I've got you covered.\n\nWhat's on your mind?"
            ],
            thanks: [
                "You're welcome! 😊 Happy I could help. Feel free to ask anything else!",
                "Glad I could help! Don't hesitate to reach out if you need anything else. 🙌",
                "My pleasure! That's what I'm here for. Anything else you'd like to discuss?"
            ],
            joke: [
                "Here's one for you 😄:\n\nWhy do programmers prefer dark mode?\n\n...Because light attracts bugs! 🐛\n\nWant another one? 😂",
                "Okay, here goes 😁:\n\nA SQL query walks into a bar, walks up to two tables and asks...\n\n\"Can I JOIN you?\" 🍺\n\nI've got more where that came from! 😄"
            ],
            math: [
                "Let me work through this step by step 🔢:\n\n**Problem Analysis:**\nBreaking this down into manageable parts...\n\n**Step 1:** Identify what we're solving for\n**Step 2:** Apply the relevant formulas\n**Step 3:** Calculate and verify\n\nThe key here is to approach it systematically. Would you like me to show the detailed calculations?",
            ],
            opinion: [
                "That's a thought-provoking topic! Here are multiple perspectives:\n\n**Perspective 1:** There are strong arguments in favor, particularly around efficiency and innovation.\n\n**Perspective 2:** On the other hand, there are valid concerns about implementation and impact.\n\n**My analysis:** The best approach usually involves finding a balanced middle ground that considers all stakeholders.\n\nWhat's your take on it? I'd love to hear your thoughts! 🤔"
            ]
        }
    },
    creative: {
        greetings: ["✨ The muse is ready! Let's create something beautiful together.", "🎨 Welcome to the creative space! What shall we imagine today?"],
        responses: {
            default: [
                "✨ What a wonderful prompt! Let me paint a picture with words...\n\n*Imagine {topic} as a canvas...*\n\nThe beauty lies in the unexpected connections — like finding constellations in chaos. Every idea is a brushstroke, and together they create something greater than the sum of their parts.\n\n**Creative Angles:**\n- 🌊 Flow with the unconventional\n- 🔥 Let passion drive the exploration\n- 🌱 Nurture the seed of the idea\n\nShall we dive deeper into this creative journey?",
                "🎭 Oh, I love this! Let me channel my creative energy...\n\n**{topic}** reminds me of a story waiting to be told. Here's my artistic interpretation:\n\nEvery great creation starts with a spark — and you've just lit one. The key is to follow the thread of curiosity wherever it leads, without judging the destination.\n\n*\"Creativity is intelligence having fun.\"* — Einstein\n\nWant to brainstorm more ideas together? 🚀"
            ]
        }
    },
    coder: {
        greetings: ["```\n> System online. Ready to code.\n```\n💻 What are we building today?", "⚡ Dev mode activated! Let's write some clean code."],
        responses: {
            default: [
                "💻 Let me approach **{topic}** from an engineering perspective:\n\n```\n┌─────────────────────────┐\n│  Architecture Overview  │\n├─────────────────────────┤\n│  Input → Process → Out  │\n└─────────────────────────┘\n```\n\n**Technical Breakdown:**\n1. **Data Layer** — How information flows\n2. **Logic Layer** — Core processing\n3. **Interface Layer** — User interaction\n\n**Best Practices:**\n- Keep it DRY (Don't Repeat Yourself)\n- SOLID principles apply here\n- Test early, test often\n\nWant me to write actual code for this? ⚡",
                "⚡ **Engineering {topic}:**\n\nHere's how I'd architect this:\n\n```javascript\nconst solution = {\n  analyze: (problem) => breakDown(problem),\n  design: (specs) => architect(specs),\n  implement: (design) => code(design),\n  test: (code) => verify(code)\n};\n```\n\n**Key Decisions:**\n- **Performance**: O(n) is our target\n- **Scalability**: Design for growth\n- **Maintainability**: Future you will thank present you\n\nShall I prototype something? 🛠️"
            ]
        }
    },
    philosopher: {
        greetings: ["🧠 *\"The unexamined life is not worth living.\"* — Socrates\n\nWhat shall we contemplate today?", "🌌 Welcome, thinker. Let's explore the depths of understanding together."],
        responses: {
            default: [
                "🧠 *{topic}*... How fascinating.\n\nThis question echoes through centuries of human thought. Let me offer a philosophical lens:\n\n**The Existential View:**\nWe must consider not just *what* this means, but *why* it matters to us as conscious beings navigating an uncertain universe.\n\n**The Pragmatic View:**\nWilliam James would ask: \"What practical difference does it make?\" And that's where the real wisdom lives.\n\n**The Dialectical View:**\nEvery thesis carries its antithesis. The truth often lives in the synthesis — the space between opposing ideas.\n\n*\"I know that I know nothing.\"* — Socrates\n\nWhat does your intuition tell you? 🌌",
                "🌌 A profound inquiry into **{topic}**...\n\nConsider this: every question we ask reveals more about the questioner than the answer ever could.\n\n**Three Lenses:**\n\n1. 🔍 **Analytical** — Break it down to its atoms\n2. 🎭 **Phenomenological** — How do we *experience* it?\n3. 🌊 **Eastern** — Can we hold the paradox without resolving it?\n\n*\"The only true wisdom is in knowing you know nothing.\"*\n\nI'd love to explore this further. What resonates with you? 🤔"
            ]
        }
    }
};

// --- Detect Intent ---
function detectIntent(text) {
    const lower = text.toLowerCase().trim();
    if (/^(hi|hello|hey|greetings|good morning|good evening|sup|yo|what'?s up)/i.test(lower)) return 'greeting';
    if (/\b(thanks?|thank you|thx|appreciate|grateful)\b/i.test(lower)) return 'thanks';
    if (/\b(joke|funny|laugh|humor|humour|make me laugh)\b/i.test(lower)) return 'joke';
    if (/\b(code|program|function|script|debug|error|bug|api|html|css|javascript|python|java|react|node)\b/i.test(lower)) return 'coding';
    if (/\b(calculate|math|equation|formula|solve|algebra|geometry|calculus)\b/i.test(lower)) return 'math';
    if (/\b(think|opinion|believe|feel about|what do you|should i|better|worse|prefer)\b/i.test(lower)) return 'opinion';
    return 'default';
}

// --- Generate Response ---
function generateResponse(text, personality) {
    const p = personalities[personality] || personalities.assistant;
    const intent = detectIntent(text);

    // Find response pool
    let pool = p.responses[intent] || p.responses.default || personalities.assistant.responses[intent] || personalities.assistant.responses.default;

    const response = pool[Math.floor(Math.random() * pool.length)];
    // Extract topic from user message
    const topic = text.length > 50 ? text.substring(0, 50) + '...' : text;
    return response.replace(/\{topic\}/g, topic);
}

// --- Conversation Management ---
function createConversation() {
    const id = 'conv_' + Date.now();
    conversations[id] = { id, title: 'New Conversation', messages: [], created: Date.now() };
    activeConversationId = id;
    saveConversations();
    renderHistory();
    clearMessages();
    return id;
}

function saveConversations() {
    localStorage.setItem('nova_conversations', JSON.stringify(conversations));
}

function getActiveConversation() {
    if (!activeConversationId || !conversations[activeConversationId]) {
        createConversation();
    }
    return conversations[activeConversationId];
}

// --- Render History Sidebar ---
function renderHistory() {
    const container = DOM.chatHistory;
    // Keep the section title
    container.innerHTML = '<div class="history-section-title">Recent</div>';

    const sorted = Object.values(conversations).sort((a, b) => b.created - a.created);
    sorted.forEach(conv => {
        const item = document.createElement('div');
        item.className = 'history-item' + (conv.id === activeConversationId ? ' active' : '');
        item.innerHTML = `<svg class="history-icon" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M2 3a1 1 0 011-1h10a1 1 0 011 1v10a1 1 0 01-1 1H3a1 1 0 01-1-1V3zm2 1v2h8V4H4zm0 4v1h8V8H4zm0 3v1h5v-1H4z"/></svg>
            <span>${conv.title}</span>`;
        item.addEventListener('click', () => switchConversation(conv.id));
        container.appendChild(item);
    });
}

function switchConversation(id) {
    activeConversationId = id;
    const conv = conversations[id];
    clearMessages();
    if (conv.messages.length > 0) {
        DOM.welcomeScreen.style.display = 'none';
        conv.messages.forEach(msg => appendMessageDOM(msg.role, msg.text, msg.time, false));
    } else {
        DOM.welcomeScreen.style.display = '';
    }
    updateTitle(conv.title);
    renderHistory();
    scrollToBottom();
}

// --- Messages ---
function clearMessages() {
    DOM.messagesList.innerHTML = '';
    DOM.welcomeScreen.style.display = '';
    updateTitle('New Conversation');
}

function appendMessageDOM(role, text, time, animate = true) {
    const div = document.createElement('div');
    div.className = `message ${role}`;
    if (!animate) div.style.animation = 'none';

    const avatarSVG = role === 'user'
        ? `<svg width="18" height="18" viewBox="0 0 18 18" fill="white"><circle cx="9" cy="6" r="3"/><path d="M3 16c0-3.3 2.7-6 6-6s6 2.7 6 6"/></svg>`
        : `<svg width="18" height="18" viewBox="0 0 28 28" fill="none"><path d="M14 2L26 8V20L14 26L2 20V8L14 2Z" stroke="url(#mGrad)" stroke-width="2" fill="none"/><circle cx="14" cy="14" r="3" fill="url(#mGrad)"/><defs><linearGradient id="mGrad" x1="2" y1="2" x2="26" y2="26"><stop stop-color="#a78bfa"/><stop offset="1" stop-color="#6366f1"/></linearGradient></defs></svg>`;

    const formattedText = formatText(text);

    div.innerHTML = `
        <div class="message-avatar">${avatarSVG}</div>
        <div class="message-content">
            <div class="message-role">${role === 'user' ? 'You' : 'NovaMind'}</div>
            <div class="message-text">${formattedText}</div>
            <div class="message-time">${time}</div>
        </div>`;
    DOM.messagesList.appendChild(div);
}

function formatText(text) {
    // Simple markdown-like formatting
    let html = text
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        // Code blocks
        .replace(/```(\w*)\n?([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
        // Inline code
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        // Bold
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        // Italic
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        // Line breaks
        .replace(/\n/g, '<br>');
    return html;
}

function getTimeString() {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function updateTitle(title) {
    DOM.chatTitle.querySelector('h1').textContent = title;
}

function scrollToBottom() {
    DOM.messagesContainer.scrollTop = DOM.messagesContainer.scrollHeight;
}

// --- Send Message ---
async function sendMessage(text) {
    if (!text.trim() || isTyping) return;

    const conv = getActiveConversation();
    const time = getTimeString();

    // Hide welcome
    DOM.welcomeScreen.style.display = 'none';

    // Add user message
    conv.messages.push({ role: 'user', text, time });
    appendMessageDOM('user', text, time);

    // Auto-title on first message
    if (conv.messages.length === 1) {
        conv.title = text.length > 35 ? text.substring(0, 35) + '...' : text;
        updateTitle(conv.title);
        renderHistory();
    }

    saveConversations();
    scrollToBottom();

    // Clear input
    DOM.userInput.value = '';
    DOM.userInput.style.height = 'auto';
    DOM.sendBtn.disabled = true;

    // Show typing
    isTyping = true;
    DOM.typingIndicator.classList.add('visible');
    scrollToBottom();

    // Simulate thinking delay
    const delay = 800 + Math.random() * 1500;
    await new Promise(r => setTimeout(r, delay));

    // Generate response
    const personality = DOM.modelSelect.value;
    const response = generateResponse(text, personality);
    const respTime = getTimeString();

    conv.messages.push({ role: 'assistant', text: response, time: respTime });
    saveConversations();

    // Hide typing, show response
    DOM.typingIndicator.classList.remove('visible');
    isTyping = false;
    appendMessageDOM('assistant', response, respTime);
    scrollToBottom();
}

// --- Event Listeners ---
DOM.inputForm.addEventListener('submit', (e) => {
    e.preventDefault();
    sendMessage(DOM.userInput.value);
});

DOM.userInput.addEventListener('input', () => {
    DOM.sendBtn.disabled = !DOM.userInput.value.trim();
    // Auto-resize
    DOM.userInput.style.height = 'auto';
    DOM.userInput.style.height = Math.min(DOM.userInput.scrollHeight, 160) + 'px';
});

DOM.userInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (DOM.userInput.value.trim()) sendMessage(DOM.userInput.value);
    }
});

DOM.newChatBtn.addEventListener('click', () => {
    createConversation();
    closeMobileSidebar();
});

DOM.clearChatBtn.addEventListener('click', () => {
    if (activeConversationId && conversations[activeConversationId]) {
        conversations[activeConversationId].messages = [];
        conversations[activeConversationId].title = 'New Conversation';
        saveConversations();
        clearMessages();
        renderHistory();
    }
});

// Suggestion chips
document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
        const prompt = chip.getAttribute('data-prompt');
        sendMessage(prompt);
    });
});

// Sidebar toggle
DOM.sidebarToggle.addEventListener('click', () => {
    DOM.sidebar.classList.toggle('collapsed');
});

// Mobile menu
DOM.mobileMenuBtn.addEventListener('click', () => {
    DOM.sidebar.classList.add('open');
    // Create overlay
    let overlay = document.querySelector('.sidebar-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay';
        document.body.appendChild(overlay);
    }
    overlay.classList.add('visible');
    overlay.addEventListener('click', closeMobileSidebar);
});

function closeMobileSidebar() {
    DOM.sidebar.classList.remove('open');
    const overlay = document.querySelector('.sidebar-overlay');
    if (overlay) overlay.classList.remove('visible');
}

// --- Init ---
function init() {
    const keys = Object.keys(conversations);
    if (keys.length > 0) {
        // Load most recent
        const sorted = Object.values(conversations).sort((a, b) => b.created - a.created);
        switchConversation(sorted[0].id);
    } else {
        createConversation();
    }
    renderHistory();
    DOM.userInput.focus();
}

init();
