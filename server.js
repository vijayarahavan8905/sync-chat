const express = require("express");
const app = express();
const http = require("http");
const server = http.createServer(app);
const { Server } = require("socket.io");
const io = new Server(server, {
    cors: { origin: "*" }
});

app.use(express.static("public"));

app.get("/", (req, res) => {
    res.sendFile(__dirname + "/public/index (1).html");
});

// Full App State (In-Memory)
const roomsData = {};
const meetings = {}; // Persistent meetings storage

io.on("connection", (socket) => {
    let currentRoom = null;
    let currentUser = null;

    socket.on("create_meeting", (data) => {
        const { id, roomName, host, password } = data;
        meetings[id] = { id, roomName, host, password };
        if (!roomsData[id]) {
            roomsData[id] = { users: [], messages: [], reactions: {} };
        }
        console.log(`[CREATE] Meeting ${id} by ${host}`);
    });

    socket.on("validate_meeting", (data, callback) => {
        const { id, password } = data;
        const meeting = meetings[id];
        if (!meeting) {
            callback({ success: false, message: "Meeting not found. Check the code." });
        } else if (meeting.password !== password) {
            callback({ success: false, message: "Incorrect password. Please try again." });
        } else {
            callback({ success: true, meeting });
        }
    });

    socket.on("join_room", (data) => {
        const { room, username } = data;
        socket.join(room);
        currentRoom = room;
        currentUser = username;

        if (!roomsData[room]) {
            roomsData[room] = { users: [], messages: [], reactions: {} };
        }

        // Add user if not already present
        if (!roomsData[room].users.find(u => u.id === socket.id)) {
            roomsData[room].users.push({ id: socket.id, name: username });
        }

        // Send history and current state to the new user
        socket.emit("load_history", roomsData[room].messages);
        socket.emit("sync_reactions", roomsData[room].reactions);
        
        // Notify everyone to update participant list
        io.to(room).emit("update_participants", roomsData[room].users);
        
        // System message for join
        const sysMsg = { 
            id: `sys-${Date.now()}`, 
            sender: "System", 
            text: `${username} joined the chat! 🚀`, 
            timestamp: Date.now(), 
            room: room 
        };
        roomsData[room].messages.push(sysMsg);
        io.to(room).emit("receive_message", sysMsg);
        
        console.log(`[JOIN] ${username} -> ${room}`);
    });

    socket.on("send_message", (msg) => {
        if (!roomsData[msg.room]) return;
        
        // Save to memory (limit to 50)
        roomsData[msg.room].messages.push(msg);
        if (roomsData[msg.room].messages.length > 50) roomsData[msg.room].messages.shift();
        
        io.to(msg.room).emit("receive_message", msg);
    });

    socket.on("add_reaction", (data) => {
        const { msgId, emoji, room } = data;
        if (!roomsData[room]) return;
        if (!roomsData[room].reactions[msgId]) roomsData[room].reactions[msgId] = [];
        
        roomsData[room].reactions[msgId].push(emoji);
        io.to(room).emit("sync_reactions", roomsData[room].reactions);
    });

    socket.on("disconnect", () => {
        if (currentRoom && roomsData[currentRoom]) {
            roomsData[currentRoom].users = roomsData[currentRoom].users.filter(u => u.id !== socket.id);
            io.to(currentRoom).emit("update_participants", roomsData[currentRoom].users);
            console.log(`[LEAVE] ${currentUser} disconnected`);
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`SyncChat Server running on port ${PORT}`);
});