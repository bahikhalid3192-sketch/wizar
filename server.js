const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

let waitingUsers = [];
const activePairs = new Map();
const recentPartners = new Map(); // لتفادي إعادة مطابقة نفس الشخص فوراً
const reportsLog = [];

function rememberPartner(userId, partnerId) {
  if (!recentPartners.has(userId)) {
    recentPartners.set(userId, new Set());
  }
  const set = recentPartners.get(userId);
  set.add(partnerId);
  if (set.size > 10) {
    const first = set.values().next().value;
    set.delete(first);
  }
}

function wasRecentPartner(userId, partnerId) {
  const set = recentPartners.get(userId);
  return set ? set.has(partnerId) : false;
}

function isMatch(userA, userB) {
  if (userA.id === userB.id) return false;
  if (wasRecentPartner(userA.id, userB.id) || wasRecentPartner(userB.id, userA.id)) {
    return false;
  }

  const genderMatchA = userA.filterGender === 'all' || userA.filterGender === userB.myGender;
  const genderMatchB = userB.filterGender === 'all' || userB.filterGender === userA.myGender;

  const regionMatchA = userA.filterRegion === 'global' || userA.filterRegion === userB.myRegion;
  const regionMatchB = userB.filterRegion === 'global' || userB.filterRegion === userA.myRegion;

  const langMatchA = !userA.filterLang || userA.filterLang === 'all' || userA.filterLang === userB.lang;
  const langMatchB = !userB.filterLang || userB.filterLang === 'all' || userB.filterLang === userA.lang;

  return genderMatchA && genderMatchB && regionMatchA && regionMatchB && langMatchA && langMatchB;
}

function unpair(socketId) {
  const partnerId = activePairs.get(socketId);
  if (partnerId) {
    io.to(partnerId).emit('partner_left');
    activePairs.delete(partnerId);
  }
  activePairs.delete(socketId);
  waitingUsers = waitingUsers.filter((u) => u.id !== socketId);
}

io.on('connection', (socket) => {
  socket.on('find_match', (data = {}) => {
    unpair(socket.id);

    const currentUser = {
      id: socket.id,
      name: String(data.name || 'Wizar user').slice(0, 30),
      myGender: data.myGender || 'male',
      myRegion: data.myRegion || 'global',
      lang: data.lang || 'ar',
      filterGender: data.filterGender || 'all',
      filterRegion: data.filterRegion || 'global',
      filterLang: data.filterLang || 'all'
    };

    const matchIndex = waitingUsers.findIndex((u) => isMatch(currentUser, u));

    if (matchIndex !== -1) {
      const partner = waitingUsers.splice(matchIndex, 1)[0];

      activePairs.set(socket.id, partner.id);
      activePairs.set(partner.id, socket.id);
      rememberPartner(socket.id, partner.id);
      rememberPartner(partner.id, socket.id);

      socket.emit('match_found', {
        partnerId: partner.id,
        partnerName: partner.name,
        initiator: true
      });

      io.to(partner.id).emit('match_found', {
        partnerId: socket.id,
        partnerName: currentUser.name,
        initiator: false
      });
    } else {
      waitingUsers.push(currentUser);
      socket.emit('searching');
    }
  });

  socket.on('webrtc_signal', (data) => {
    if (!data || !data.to || !data.signal) return;
    io.to(data.to).emit('webrtc_signal', {
      from: socket.id,
      signal: data.signal
    });
  });

  socket.on('chat_message', (data) => {
    const partnerId = activePairs.get(socket.id);
    const text = data && typeof data.text === 'string' ? data.text.trim().slice(0, 500) : '';
    if (partnerId && text) {
      io.to(partnerId).emit('chat_message', { text });
    }
  });

  socket.on('send_gift', (data) => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId || !data) return;
    io.to(partnerId).emit('receive_gift', {
      emoji: String(data.emoji || '🎁').slice(0, 8),
      name: String(data.name || 'Gift').slice(0, 30),
      cost: Number(data.cost) || 0
    });
  });

  socket.on('report_partner', (data = {}) => {
    const partnerId = activePairs.get(socket.id);
    if (partnerId) {
      reportsLog.push({
        reporterId: socket.id,
        reportedId: partnerId,
        reason: String(data.reason || 'user report').slice(0, 120),
        time: new Date().toISOString()
      });
      unpair(socket.id);
      socket.emit('report_received');
    }
  });

  socket.on('leave_match', () => unpair(socket.id));

  socket.on('disconnect', () => {
    unpair(socket.id);
    recentPartners.delete(socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(Wizar server running on port ${PORT}));
