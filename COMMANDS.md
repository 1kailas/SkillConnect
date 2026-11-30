# SkillConnect Kerala - Command Cheat Sheet

Everything you need to run, test, deploy and maintain the project. Replace `<server-ip>` and `<domain>` with your own values.

## 1. Run locally

```bash
./start.sh              # build + start (production style): app on http://localhost:4173, API on :5000
./start.sh dev          # development mode: app on http://localhost:5173
./start.sh --rebuild    # force a fresh frontend build
./stop.sh               # stop everything gracefully
tail -f logs/backend.log logs/frontend.log   # follow logs
```

Requirements: Node.js 22.13 or newer (`node -v`).

## 2. First-time setup

```bash
# Admin account (prompts for a hidden password; 10+ chars, upper, lower, digit)
cd backend && npm run create-admin -- --email you@example.com --name "Your Name"

# Non-interactive
cd backend && ADMIN_PASSWORD='YourStrongPass1' npm run create-admin -- --email you@example.com --name "Your Name"

# Demo data (development only, clears marketplace data)
cd backend && NODE_ENV=development node seed.js
cd backend && NODE_ENV=development node unseed.js    # remove demo data
```

Demo logins after seeding:

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@skillconnect-test.com | Admin@1234 |
| Employer | 00kailas000@gmail.com | password |
| Worker | kailas62827@gmail.com | password |

Never seed a production database. Delete the demo accounts before going live.

## 3. Tests and quality checks

```bash
cd backend && npm run test:ci        # model + end-to-end checks on a throwaway DB
cd frontend && npm run lint          # ESLint, zero warnings allowed
cd frontend && npm run build         # production build into frontend/dist
cd backend && npm audit --omit=dev
cd frontend && npm audit --omit=dev
```

## 4. Configuration (`backend/.env`)

Created automatically by `./start.sh` with a random `JWT_SECRET`. Key values:

```env
NODE_ENV=production
PORT=5000
JWT_SECRET=<48+ random characters>          # openssl rand -hex 32
FRONTEND_URL=https://<domain>               # comma-separate several origins
SQLITE_DB_PATH=./database.sqlite
SMTP_HOST= SMTP_PORT=587 SMTP_USER= SMTP_PASS=   # password-reset email
GROQ_API_KEY=                                # optional AI
```

Frontend build variables live in `frontend/.env.production` (`VITE_API_URL`, `VITE_SOCKET_URL`).

## 5. Backups

```bash
cd backend && npm run backup                 # writes backend/backups/database-<time>.sqlite, keeps newest 14
# Restore: stop the app, then
cp backend/backups/database-<time>.sqlite backend/database.sqlite
# Private certificate files also need backing up:
tar czf uploads-backup.tgz backend/uploads
# Daily cron example (crontab -e):
0 3 * * * cd /home/ubuntu/skillconnect/backend && /usr/bin/npm run backup
```

## 6. Server (Ubuntu) deployment

```bash
# Copy project to the server (from your computer)
tar czf - --exclude=node_modules --exclude=dist --exclude=.env --exclude='*.sqlite*' \
  --exclude=uploads --exclude=startup --exclude=.agents --exclude=.git --exclude=logs --exclude=.run . \
  | ssh ubuntu@<server-ip> 'mkdir -p ~/skillconnect && cd ~/skillconnect && tar xzf -'

# Start inside tmux so logs stay visible
ssh ubuntu@<server-ip>
cd ~/skillconnect
tmux new -s skillconnect
./start.sh
tail -F logs/backend.log logs/frontend.log
# Detach: Ctrl+B then D
```

tmux basics:

```bash
tmux ls                          # list sessions
tmux attach -t skillconnect      # reattach
tmux kill-session -t skillconnect
```

Update a running server:

```bash
./stop.sh && git pull   # or re-copy files, then
./start.sh
```

## 7. HTTPS, Caddy and Cloudflare

Caddy block (`/etc/caddy/Caddyfile`) - the app and API on one domain:

```
<domain> {
	encode zstd gzip
	@backend path /api/* /uploads/* /socket.io/* /health
	handle @backend {
		reverse_proxy 127.0.0.1:5000
	}
	handle {
		reverse_proxy 127.0.0.1:4173
	}
}
```

With Cloudflare proxying (orange cloud) also forward the real visitor IP on the backend `reverse_proxy`:
`header_up X-Forwarded-For {http.request.header.CF-Connecting-IP}` (limited to Cloudflare IP ranges with a `remote_ip` matcher).

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
sudo journalctl -u caddy -n 50 --no-pager        # certificate / proxy logs
```

Firewall (Ubuntu with iptables) and cloud security list - open TCP 80 and 443 only:

```bash
sudo iptables -I INPUT 1 -p tcp -m multiport --dports 80,443 -m state --state NEW -j ACCEPT
```

Also add the same ingress rules in your cloud provider (e.g. Oracle VCN Security List). To keep rules after reboot add the line to `/etc/iptables/rules.v4`.

Cloudflare: DNS `A  <domain>  ->  <server-ip>`. Set `FRONTEND_URL=https://<domain>` in `backend/.env` and restart with `./stop.sh && ./start.sh`.
Optional: host only the frontend on Cloudflare Pages (root `frontend`, build `npm run build`, output `dist`) and the API on `api.<domain>`.

## 8. Health checks and troubleshooting

```bash
curl http://localhost:5000/health
curl https://api.<domain>/health
ss -ltnp | grep -E ':(5000|4173|5173)'     # which ports are in use
cat .run/backend.pid .run/frontend.pid     # process IDs
tail -n 100 logs/backend.log
```

| Problem | Fix |
| --- | --- |
| "port already in use" | `./stop.sh`, or find the process with `ss -ltnp` |
| Backend exits at start in production | Set a `JWT_SECRET` of 32+ characters in `backend/.env` |
| Browser shows CORS error | Add the site origin to `FRONTEND_URL` and restart |
| Live location not working | The site must use HTTPS (localhost is exempt) |
| Password reset emails missing | Configure the `SMTP_*` variables |
| Certificate upload rejected | JPEG, PNG or PDF only, max 5 MB |

## 9. Git and releases

```bash
git status
git add -A
git commit -m "message"
git push origin main
git tag -a v2.0.0 -m "Kerala Production Release"
git push origin v2.0.0
gh release create v2.0.0 --title "v2.0.0 - Kerala Production Release" --notes-file CHANGELOG.md
```
