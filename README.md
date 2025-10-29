# dima's hbd webpage

this is a small, live message-board that runs for my 19th birthday - november 2. it streams short, human messages in realtime to anyone visiting.

what it is
-
- node + express app that serves a tiny frontend and a socket.io backend.
- sqlite used to persist messages to a local file (`messages.db`).
- messages are intentionally brief: max 19 words and a modest character limit.
- simple rate-limiting per-connection to reduce spam during the event window.

how it works (brief, non-technical)
-
when someone opens the page, the browser connects to the server over socket.io and receives the current message history. sending a message is a single action: the client emits a `postMessage` event with a name and the text. the server validates (length, words, cooldown), sanitizes the text, saves it to sqlite, and broadcasts the new message to everyone.

key implementation details
-
- frontend files: `index.html` and assets live in the project root; static assets are served under the path `/hbd-webpage`.
- socket.io path: the server exposes socket.io at `/hbd-webpage/socket.io` so the app can run behind a reverse proxy at `https://kafeshka.cc/hbd-webpage`.
- db: messages are stored in `messages.db` by default (or `/data/messages.db` when `NODE_ENV=production`).
- limits: messages are truncated and cleaned, max 19 words, max character length enforced, cooldown between posts per socket.
- end date: the server contains an `eventEnd` cutoff — after that point the server rejects new messages.

running locally
-
1. install dependencies:
   npm install

2. run the server (default port 3000):
   npm start

3. open the page in your browser:
   http://localhost:3000/hbd-webpage/

development notes
-
- use `NODE_ENV=development` for a faster cooldown and easier testing.
- socket.io client connects using the explicit path `/hbd-webpage/socket.io` so the client and server must agree on that path.

deploying behind nginx (recommended)
-
this project is designed to sit behind nginx as a reverse proxy. you do not need to change the app port — keep the node app on 3000 and let nginx handle ssl and public traffic.

minimal nginx location snippet (put inside your existing (kafeshka.cc) server block):

	location /hbd-webpage/ {
		proxy_pass http://127.0.0.1:3000/hbd-webpage/;
		proxy_http_version 1.1;
		proxy_set_header Upgrade $http_upgrade;
		proxy_set_header Connection "upgrade";
		proxy_set_header Host $host;
		proxy_set_header X-Real-IP $remote_addr;
		proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
		proxy_set_header X-Forwarded-Proto $scheme;
	}

note about websockets: nginx must preserve the upgrade headers (see `proxy_set_header Upgrade` and `Connection "upgrade"` above). socket.io uses the configured path `/hbd-webpage/socket.io` so the proxy should forward requests for that path to the node backend.

process manager (pm2)
-
for a stable production run, start the app with pm2:

	pm2 start ecosystem.config.json

this keeps the process alive and restarts on crashes or reboots.

security and privacy notes
-
- messages are stored in sqlite with no automatic purging; remove the db file if you want a fresh start.
- basic sanitization is applied server-side to limit control characters and angle brackets. still, treat user content as untrusted in any downstream use.
- helmet is enabled for common http headers.

where things live in this repo
-
- `server.js` — express + socket.io server logic
- `index.html`, `assets/` — frontend and client-side socket.io code
- `messages.db` (or `/data/messages.db`) — sqlite persistence
- `Dockerfile`, `ecosystem.config.json` — deployment helpers

want to push live?
-
1. copy the project to the server (e.g. `/var/www/kafeshka.cc/hbd-webpage`).
2. install deps and start with pm2 (see above).
3. add nginx proxy location for `/hbd-webpage/` and reload nginx.
4. optionally add your new hostname to certbot for a certificate or reuse the existing `kafeshka.cc` cert if hosting under the same domain.

enjoy 