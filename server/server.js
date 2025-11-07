const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.static(path.join(__dirname, '../client')));

// Store connected users and drawing state
const rooms = {};
const userColors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8'];

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // User joins a room
  socket.on('join-room', (roomId) => {
    socket.join(roomId);
    
    if (!rooms[roomId]) {
      rooms[roomId] = {
        users: [],
        canvas: [],
        history: []
      };
    }

    // Assign color to user
    const userColor = userColors[rooms[roomId].users.length % userColors.length];
    const userInfo = {
      id: socket.id,
      color: userColor,
      x: 0,
      y: 0
    };

    rooms[roomId].users.push(userInfo);

    // Send existing canvas to new user
    socket.emit('load-canvas', {
      strokes: rooms[roomId].canvas,
      users: rooms[roomId].users,
      userColor: userColor
    });

    // Notify others
    socket.to(roomId).emit('user-joined', userInfo);
    console.log(`User ${socket.id} joined room ${roomId}`);
  });

  // Handle drawing
  socket.on('draw', (data) => {
    const room = Object.keys(socket.rooms)[1];
    if (rooms[room]) {
      rooms[room].canvas.push(data);
      socket.to(room).emit('draw', data);
    }
  });

  // Handle mouse move (cursor position)
  socket.on('mouse-move', (data) => {
    const room = Object.keys(socket.rooms)[1];
    if (rooms[room]) {
      // Update user position
      const user = rooms[room].users.find(u => u.id === socket.id);
      if (user) {
        user.x = data.x;
        user.y = data.y;
      }
      socket.to(room).emit('cursor-move', {
        userId: socket.id,
        x: data.x,
        y: data.y
      });
    }
  });

  // Handle undo
  socket.on('undo', () => {
    const room = Object.keys(socket.rooms)[1];
    if (rooms[room] && rooms[room].canvas.length > 0) {
      rooms[room].canvas.pop();
      socket.to(room).emit('undo');
      socket.emit('undo');
    }
  });

  // Handle clear canvas
// Handle clear canvas
socket.on('clear-canvas', () => {
    const room = Object.keys(socket.rooms)[1];
    if (room && rooms[room]) {
      rooms[room].canvas = [];
      io.to(room).emit('clear-canvas');
    }
  });


  // Handle disconnect
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    
    // Remove user from all rooms
    Object.keys(rooms).forEach(roomId => {
      rooms[roomId].users = rooms[roomId].users.filter(u => u.id !== socket.id);
      if (rooms[roomId].users.length === 0) {
        delete rooms[roomId];
      } else {
        io.to(roomId).emit('user-left', socket.id);
      }
    });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
