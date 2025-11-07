// Canvas setup
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const roomInput = document.getElementById('roomInput');

let isDrawing = false;
let lastX = 0;
let lastY = 0;
let currentRoom = null;
let socket = null;
let myColor = '#000000';
let brushSize = 3;
let frameCount = 0;
let lastFrameTime = Date.now();
let usersOnline = {};
let canvasStrokes = [];

// Resize canvas to fill container
function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Connect to socket
socket = io();

// Join room
function joinRoom() {
    const roomId = roomInput.value || 'room1';
    if (currentRoom === roomId) return;
    
    currentRoom = roomId;
    socket.emit('join-room', roomId);
    document.getElementById('roomDisplay').textContent = roomId;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvasStrokes = [];
}

// Load canvas state
socket.on('load-canvas', (data) => {
    myColor = data.userColor;
    document.getElementById('colorPicker').value = myColor;
    usersOnline = {};
    
    data.users.forEach(user => {
        usersOnline[user.id] = { ...user };
    });
    
    updateUserCount();
    
    // Redraw existing strokes
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvasStrokes = [...data.strokes];
    data.strokes.forEach(stroke => {
        drawStroke(stroke);
    });
});

// User joined
socket.on('user-joined', (user) => {
    usersOnline[user.id] = user;
    updateUserCount();
    console.log('User joined:', user.id);
});

// User left
socket.on('user-left', (userId) => {
    delete usersOnline[userId];
    updateUserCount();
});

// Draw received
socket.on('draw', (data) => {
    canvasStrokes.push(data);
    drawStroke(data);
});

// Undo
socket.on('undo', () => {
    canvasStrokes = canvasStrokes.slice(0, -1);
    redrawAll();
});

// Clear canvas
socket.on('clear-canvas', () => {
    canvasStrokes = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
});

// Cursor move
socket.on('cursor-move', (data) => {
    if (usersOnline[data.userId]) {
        usersOnline[data.userId].x = data.x;
        usersOnline[data.userId].y = data.y;
    }
});

// Drawing functions
function drawStroke(stroke) {
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    ctx.beginPath();
    ctx.moveTo(stroke.x0, stroke.y0);
    ctx.lineTo(stroke.x1, stroke.y1);
    ctx.stroke();
}

function redrawAll() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    canvasStrokes.forEach(stroke => {
        drawStroke(stroke);
    });
}

function drawLine(fromX, fromY, toX, toY, color, size) {
    const stroke = { x0: fromX, y0: fromY, x1: toX, y1: toY, color, size };
    canvasStrokes.push(stroke);
    drawStroke(stroke);
    socket.emit('draw', stroke);
}

// Canvas events
canvas.addEventListener('mousedown', (e) => {
    isDrawing = true;
    const rect = canvas.getBoundingClientRect();
    lastX = e.clientX - rect.left;
    lastY = e.clientY - rect.top;
});

canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Send cursor position
    socket.emit('mouse-move', { x, y });

    if (!isDrawing) return;

    const brushColor = document.getElementById('colorPicker').value;
    const size = parseInt(document.getElementById('brushSize').value);
    
    drawLine(lastX, lastY, x, y, brushColor, size);
    
    lastX = x;
    lastY = y;
});

canvas.addEventListener('mouseup', () => {
    isDrawing = false;
});

canvas.addEventListener('mouseout', () => {
    isDrawing = false;
});

// Touch support
canvas.addEventListener('touchstart', (e) => {
    isDrawing = true;
    const rect = canvas.getBoundingClientRect();
    lastX = e.touches[0].clientX - rect.left;
    lastY = e.touches[0].clientY - rect.top;
});

canvas.addEventListener('touchmove', (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    
    const rect = canvas.getBoundingClientRect();
    const x = e.touches[0].clientX - rect.left;
    const y = e.touches[0].clientY - rect.top;

    const brushColor = document.getElementById('colorPicker').value;
    const size = parseInt(document.getElementById('brushSize').value);
    
    drawLine(lastX, lastY, x, y, brushColor, size);
    
    lastX = x;
    lastY = y;
});

canvas.addEventListener('touchend', () => {
    isDrawing = false;
});

// UI Functions
function clearCanvas() {
    socket.emit('clear-canvas');
    canvasStrokes = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function undo() {
    socket.emit('undo');
    canvasStrokes = canvasStrokes.slice(0, -1);
    redrawAll();
}

function updateUserCount() {
    const count = Object.keys(usersOnline).length;
    document.getElementById('userCount').textContent = count;
    document.getElementById('usersOnline').textContent = `Online: ${count}`;
}

// FPS Counter
setInterval(() => {
    frameCount++;
}, 1000 / 60);

setInterval(() => {
    document.getElementById('fps').textContent = frameCount;
    frameCount = 0;
}, 1000);

// Auto join default room
joinRoom();
