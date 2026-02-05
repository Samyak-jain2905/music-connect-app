console.log("Music Connect App JS Loaded");

// Global State
let audio = new Audio();
let stomp = null;
let room = "";
let user = "";
let isHost = false;
let isPlaying = false;

// DOM Elements
const loginView = document.getElementById('login-view');
const playerView = document.getElementById('player-view');
const roomDisplay = document.getElementById('room-display');
const userListEl = document.getElementById('user-list');
const chatContainer = document.getElementById('chat-container');
const msgInput = document.getElementById('msg-input');
const playIcon = document.getElementById('play-icon');
const pauseIcon = document.getElementById('pause-icon');

// Audio Unlock (Browser Policy)
document.body.addEventListener("click", () => {
    if (audio.src === "") return;
    // Just resume audio context if needed, mostly handled by play()
    audio.play().catch(e => console.log("Audio unlock:", e));
    audio.pause();
}, { once: true });

// ================= UI FUNCTIONS =================

function showPlayerView() {
    loginView.classList.add('hidden');
    playerView.classList.remove('hidden');
    roomDisplay.textContent = room;
}

function updatePlayButton(playing) {
    isPlaying = playing;
    if (playing) {
        playIcon.classList.add('hidden');
        pauseIcon.classList.remove('hidden');
    } else {
        playIcon.classList.remove('hidden');
        pauseIcon.classList.add('hidden');
    }
}

function appendMessage(sender, text, type = 'chat') {
    const msgDiv = document.createElement('div');
    msgDiv.classList.add('message');

    if (type === 'system') {
        msgDiv.classList.add('system');
        msgDiv.textContent = text;
    } else {
        const isSelf = sender === user;
        msgDiv.classList.add(isSelf ? 'self' : 'other');

        // Meta (Name)
        if (!isSelf) {
            const meta = document.createElement('div');
            meta.classList.add('meta');
            meta.textContent = sender;
            msgDiv.appendChild(meta);
        }

        // Bubble
        const bubble = document.createElement('div');
        bubble.classList.add('bubble');
        bubble.textContent = text;
        msgDiv.appendChild(bubble);
    }

    chatContainer.appendChild(msgDiv);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function updateUserList(usersStr) {
    userListEl.innerHTML = '';
    const users = usersStr.split(',');

    users.forEach(u => {
        const li = document.createElement('li');

        // Avatar generator (first letter)
        const avatar = document.createElement('div');
        avatar.classList.add('avatar');
        avatar.textContent = u.charAt(0).toUpperCase();

        const nameSpan = document.createElement('span');
        nameSpan.textContent = u;

        li.appendChild(avatar);
        li.appendChild(nameSpan);
        userListEl.appendChild(li);
    });
}

// ================= NETWORK LOGIC =================

function joinRoom() {
    user = document.getElementById('user').value.trim() || 'User';
    room = document.getElementById('room').value.trim() || 'Room';

    if (!user || !room) return alert("Please enter both Name and Room");

    const socket = new SockJS('/ws');
    stomp = Stomp.over(socket);
    stomp.debug = null; // Disable debug logs for cleaner console

    stomp.connect({}, () => {
        console.log("Connected to WebSocket");
        showPlayerView();

        stomp.subscribe('/topic/' + room, (m) => handleMessage(JSON.parse(m.body)));

        stomp.send("/app/join", {}, JSON.stringify({
            room: room,
            username: user
        }));

        fetchSongs(); // Load songs on join
    }, (err) => {
        console.error("Connection Error:", err);
        alert("Could not connect to server.");
    });
}

function handleMessage(data) {
    console.log("Received:", data);

    switch (data.action) {
        case 'CHAT':
            // "User joined" messages come as CHAT action from server currently
            if (data.message.includes("joined") || data.message.includes("left")) {
                appendMessage(null, data.message, 'system');
            } else {
                appendMessage(data.username, data.message);
            }
            break;

        case 'USERS':
            updateUserList(data.message);
            break;

        case 'PLAY':
            console.log("Playing song...");
            audio.src = data.audioUrl;

            // Update UI with song name if possible (parsing URL)
            const songName = data.audioUrl.split('/').pop();
            document.querySelector('.track-details h4').textContent = songName;

            let delay = data.startTime - Date.now();
            console.log("Delay:", delay);

            if (delay < 0) delay = 0;

            setTimeout(() => {
                audio.play().then(() => updatePlayButton(true)).catch(console.error);
            }, delay);
            break;

        case 'PAUSE':
            audio.pause();
            updatePlayButton(false);
            break;

        case 'RESUME':
            audio.play().then(() => updatePlayButton(true)).catch(console.error);
            break;

        case 'VOLUME':
            // Set volume (0.0 to 1.0)
            audio.volume = data.volume;
            // Also update local slider if it wasn't the one who changed it (simplification)
            document.querySelector('.volume-slider').value = data.volume;
            break;

        case 'HOST':
            if (data.username === user) {
                isHost = true;
                appendMessage(null, "You are now the Host", 'system');
            }
            break;
    }
}


// ================= CONTROLS =================

function togglePlay() {
    // Determine intent based on current state
    if (isPlaying) {
        fetch(`/pause/${room}/${user}`, { method: 'POST' });
    } else {
        // If we have never played, we might need to hit /play, otherwise /resume
        if (audio.src) {
            fetch(`/resume/${room}/${user}`, { method: 'POST' });
        } else {
            fetch(`/play/${room}/${user}`, { method: 'POST' });
        }
    }
}

function playSong(filename) {
    if (!isHost) return alert("Only host can change songs");
    fetch(`/play/${room}/${user}?song=${filename}`, { method: 'POST' });
}

function setVolume(val) {
    audio.volume = val;
    // Debounce or just send? Sending every change is noisy but simple for now
    fetch(`/volume/${room}/${user}/${val}`, { method: 'POST' });
}

function sendMessage() {
    const text = msgInput.value.trim();
    if (!text) return;

    stomp.send("/app/chat", {}, JSON.stringify({
        room: room,
        username: user,
        message: text
    }));
    msgInput.value = "";
}

// Enter key to send
msgInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendMessage();
});

// ================= SONG LIBRARY =================

function fetchSongs() {
    fetch('/songs').then(r => r.json()).then(songs => {
        const list = document.getElementById('song-list');
        list.innerHTML = '';
        songs.forEach(s => {
            const li = document.createElement('li');
            li.textContent = s;
            li.onclick = () => playSong(s);
            // Add icon
            li.innerHTML = `<span style="margin-right:8px">🎵</span> ${s}`;
            list.appendChild(li);
        });
    });
}

function triggerUpload() {
    if (!isHost) return alert("Only host can upload");
    document.getElementById('file-upload').click();
}

function uploadSong() {
    const fileInput = document.getElementById('file-upload');
    const file = fileInput.files[0];
    if (!file) return;

    // Optimistic UI update or wait? Wait is safer.
    const formData = new FormData();
    formData.append("file", file);

    fetch(`/upload/${room}/${user}`, {
        method: 'POST',
        body: formData
    })
        .then(r => r.text())
        .then(text => {
            if (text === "OK") {
                // alert("Uploaded!");
                fetchSongs();
            } else {
                alert("Upload failed: " + text);
            }
        });
}

// ================= UI HELPERS =================

function toggleMenu() {
    document.getElementById('sidebar').classList.toggle('open');
    document.getElementById('overlay').classList.toggle('hidden');
}

function leaveRoom() {
    if (stomp) {
        stomp.disconnect();
    }

    // Reset State
    isPlaying = false;
    isHost = false;
    room = "";
    user = "";
    audio.pause();

    // Reset UI
    loginView.classList.remove('hidden');
    playerView.classList.add('hidden');
    document.getElementById('user-list').innerHTML = '';
    document.getElementById('chat-container').innerHTML = '';

    // Reset Mobile Menu if open
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('overlay').classList.add('hidden');

    console.log("Left room");
}
