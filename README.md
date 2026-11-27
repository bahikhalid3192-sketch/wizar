# Wazar starter server (Node.js + Socket.IO)

## Setup
1. Place your frontend HTML file in `public/index.html` (create the `public` folder if needed). Keep `<script src="/socket.io/socket.io.js"></script>` and `const socket = io();` so the frontend connects to this server.
2. Install Node.js 20+.
3. In this folder run: `npm install`
4. Run: `npm start`
5. Visit `http://localhost:3000`; health check: `/health`.

## Deploy on Render
- Push this folder to a GitHub repository.
- On Render, create **New Web Service**, connect the repository.
- Runtime: Node. Build command: `npm install`. Start command: `npm start`.
- Choose a free/paid instance as available. Render supplies `PORT` automatically.
- Once deployed, open the Render service URL. Upload your frontend in `public/index.html` before deployment.

## Current features
- Queue matching with mutual gender/region compatibility
- Socket.IO signaling relay for WebRTC
- Chat, gift event relay, partner disconnect, basic report event
- `/health` endpoint

## Important limitations before public launch
This is a prototype backend. It has no account/auth system, persistent report storage, moderator console, verified payments, abuse/rate limiting, age assurance, privacy controls, or TURN server. The frontend's coin/VIP amounts are local and freely manipulable; do not treat them as purchased currency. Use HTTPS in production. For reliable video across mobile/carrier networks, add a TURN service. Never collect or store sensitive data without a clear purpose and privacy policy.
