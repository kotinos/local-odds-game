# 🏈 Super Bowl LX Betting App — Local LAN Setup

A real-time local network betting application for friends to make predictions on Super Bowl LX with live Socket.IO updates, leaderboards, and an admin panel.

## Prerequisites
- **Node.js 18+** installed on host machine
- All devices on the **same Wi-Fi network**

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Server
```bash
npm start
```

The server will display:
```
🎲 LAN Betting App Server Running!

📍 Local:   http://localhost:3000
📍 Network: http://192.168.1.xxx:3000

🔐 Admin PIN: 1234

👥 Share the Network URL with friends on your LAN!
```

### 3. How Friends Connect
- Make sure all devices are on the same Wi-Fi network
- Open a browser and go to **http://YOUR_LAN_IP:3000** (the Network URL shown above)
- Enter your name and start betting
- Live updates powered by Socket.IO (no refresh needed!)

### 4. Admin Access
- Click the **🔐 Admin** button in the header
- Enter PIN (default: `1234`)
- Create questions, close betting, settle with correct answers

## Firewall Setup

### macOS
- System will prompt to allow incoming connections
- Click **Allow** when prompted
- If not prompted: System Preferences → Security & Privacy → Firewall → Firewall Options → Add Node.js

### Windows
- Settings → Windows Security → Firewall & network protection
- Click "Allow an app through firewall"
- Add Node.js to the list

### Linux
```bash
sudo ufw allow 3000/tcp
```

## How It Works

- **Each question is a $1 bet**
- Pick your answer — **one pick per question**
- When the host settles the question, the **total pot is split equally** among everyone who picked correctly
- **Leaderboard** tracks everyone's net profit/loss
- **Real-time updates** via Socket.IO - see bets as they happen!

## Admin Features

### Create Questions
1. Log in with admin PIN
2. Fill out the "Create New Question" form
3. Add at least 2 options (click "+ Add Option" for more)
4. Click "Create Question"
5. Question appears instantly for all connected players

### Manage Questions
Each question card shows admin controls with a gold border:

- **🔒 Close Betting**: Prevents new bets (status: open → closed)
- **💰 Settle**: Choose correct answer, calculate payouts (status: closed → settled)
- **🗑️ Delete**: Remove question and all related data

### Settlement Process
1. Close betting first (🔒 Close Betting button)
2. Click "💰 Settle"
3. Select the correct answer from the modal
4. Confirm selection
5. Payouts are automatically calculated and distributed
6. All players see results immediately

**Payout Formula**: `total_pot / number_of_winners`

All winners split the pot equally.

## Configuration

### Change Admin PIN
Set the `ADMIN_PIN` environment variable:

```bash
ADMIN_PIN=9999 npm start
```

### Populate with Test Data
Load 28 Super Bowl LX questions:

```bash
node test-data.js
```

This creates questions for:
- The Game (winner, spread, first score, scorigami, overtime, safety, coin toss)
- Halftime Show (Bad Bunny)
- National Anthem (Charlie Puth)
- MVP & Player Stats
- Commercials & Broadcast
- Celebrity Attendance

## Real-Time Features (Socket.IO)

The app uses WebSocket connections for instant updates:

- ✅ **Connection Status**: Green dot = connected, Red dot = disconnected
- 🎯 **New Bets**: See submission counts update in real-time with pulse animation
- ✨ **New Questions**: Instantly appear without refresh
- 🔒 **Status Changes**: Closed/settled status updates immediately
- 💰 **Payouts**: Winners see results the moment admin settles

No polling, no refresh needed - everything is live!

## Troubleshooting

### Can't connect from other devices
- Verify all devices on same WiFi network
- Check firewall settings (allow port 3000)
- Try using IP address from terminal (not hostname)
- Disable VPN if active

### Submissions not showing up
- Check connection status (green dot in header)
- Open browser console (F12) for errors
- Verify database file (`bets.db`) has write permissions

### Admin controls not appearing
- Verify correct PIN entered
- Check browser console for errors
- Try logging out and back in

### Socket.IO not connecting
- Check browser console for WebSocket errors
- Ensure no proxy or VPN blocking WebSocket connections
- Try different browser

## Development

### Start with auto-reload
```bash
npm run dev
```

Uses Node.js `--watch` flag for automatic restarts.

### Database Verbose Mode
Database operations are logged to console. To disable, edit `server/db.js`:

```javascript
const db = new Database('bets.db'); // Remove { verbose: console.log }
```

## Project Structure

```
/server
  index.js              # Express server entry point
  db.js                 # SQLite database setup and schema
  middleware/
    auth.js             # Admin PIN verification middleware
  routes/
    questions.js        # Question CRUD, submission, settlement
    leaderboard.js      # Player standings
    admin.js            # Admin PIN verification

/public
  index.html            # Main app interface
  styles.css            # Dark theme styling
  app.js                # Core application logic
  admin.js              # Admin panel functionality

package.json
bets.db                 # SQLite database (created on first run)
test-data.js            # Script to populate sample data
```

## Database Schema

### questions
- `id`: INTEGER PRIMARY KEY AUTOINCREMENT
- `title`: TEXT NOT NULL
- `type`: TEXT (e.g., "Winner", "Spread", "First Score")
- `status`: TEXT DEFAULT 'open' (values: open, closed, settled)
- `correct_option_id`: INTEGER DEFAULT NULL
- `created_at`: DATETIME DEFAULT CURRENT_TIMESTAMP

### options
- `id`: INTEGER PRIMARY KEY AUTOINCREMENT
- `question_id`: INTEGER REFERENCES questions
- `label`: TEXT NOT NULL

### submissions
- `id`: INTEGER PRIMARY KEY AUTOINCREMENT
- `question_id`: INTEGER REFERENCES questions
- `option_id`: INTEGER REFERENCES options
- `player`: TEXT NOT NULL
- `amount`: INTEGER DEFAULT 100 (stored in cents)
- `created_at`: DATETIME DEFAULT CURRENT_TIMESTAMP
- **UNIQUE(question_id, player)** — one bet per player per question

### payouts
- `id`: INTEGER PRIMARY KEY AUTOINCREMENT
- `question_id`: INTEGER REFERENCES questions
- `player`: TEXT NOT NULL
- `amount`: INTEGER NOT NULL (in cents)
- `created_at`: DATETIME DEFAULT CURRENT_TIMESTAMP

## API Endpoints

### Questions

#### GET /api/questions
Get all questions with options and submission counts.
- Query param: `player` (optional) - Get player's submissions

#### POST /api/questions
Create a new question (requires admin PIN).
```json
{
  "title": "Who will win Super Bowl LX?",
  "type": "Winner",
  "options": ["Team A", "Team B"]
}
```

#### POST /api/questions/:id/submit
Submit a bet on a question.
```json
{
  "player": "John",
  "option_id": 3
}
```

#### POST /api/questions/:id/close
Close betting on a question (requires admin PIN).

#### POST /api/questions/:id/settle
Settle a question with the correct answer (requires admin PIN).
```json
{
  "correct_option_id": 3
}
```

#### DELETE /api/questions/:id
Delete a question (requires admin PIN).

### Leaderboard

#### GET /api/leaderboard
Get all player standings sorted by net profit.

### Admin

#### POST /api/admin/verify
Verify admin PIN.
```json
{
  "pin": "1234"
}
```

## Configuration

### Change Admin PIN
Set the `ADMIN_PIN` environment variable:

```bash
ADMIN_PIN=9999 npm start
```

Or create a `.env` file:
```
ADMIN_PIN=9999
```

### Change Port
Edit `server/index.js` and change:
```javascript
const PORT = 3000;
```

## Admin Workflow

### Creating Questions
1. Click **🔐 Admin** and enter PIN
2. Fill out the "Create New Question" form
3. Add at least 2 options (click "+ Add Option" for more)
4. Click "Create Question"

### Managing Questions
Each question card shows admin controls with a gold border:

- **🔒 Close Betting**: Prevents new bets (status: open → closed)
- **💰 Settle**: Choose correct answer, calculate payouts (status: closed → settled)
- **🗑️ Delete**: Remove question and all related data

### Settlement Process
1. Close betting first
2. Click "Settle"
3. Select the correct answer from the modal
4. Confirm selection
5. Payouts are automatically calculated and distributed

**Payout Formula**: `total_pot / number_of_winners`

All winners split the pot equally.

## Testing with Sample Data

Run the test data script to populate the app:

```bash
node test-data.js
```

This creates 5 Super Bowl questions with sample bets from Alice, Bob, Charlie, and Diana.

## Development

### Start with auto-reload
```bash
npm run dev
```

Uses Node.js `--watch` flag for automatic restarts on file changes.

### Database Verbose Mode
Database operations are logged to console during development. To disable, edit `server/db.js`:

```javascript
const db = new Database('bets.db'); // Remove { verbose: console.log }
```

## Deployment Tips

### For Local LAN Party
1. Ensure all devices are on the same WiFi network
2. Check firewall allows connections on port 3000
3. Share the Network URL from terminal startup message
4. Keep admin PIN secret (share separately with host only)

### Security Notes
- This app is designed for trusted local networks (LAN parties, home networks)
- Admin PIN is basic protection - not suitable for public networks
- No user authentication beyond player names
- All data stored locally in SQLite database

## Troubleshooting

### Can't connect from other devices
- Verify all devices on same network
- Check firewall settings (allow port 3000)
- Try using IP address instead of hostname

### Submissions not showing up
- Check browser console for errors
- Verify database file (`bets.db`) has write permissions
- Refresh the page (app polls every 5 seconds)

### Admin controls not appearing
- Verify you entered correct PIN
- Check browser sessionStorage (may need to re-authenticate)
- Look for errors in browser console

## Tech Stack

- **Backend**: Node.js, Express, better-sqlite3
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Database**: SQLite
- **Design**: Mobile-first, dark theme, sports-betting aesthetic

## License

MIT

## Credits

Built for friends to bet on Super Bowl LX 🏈🎉

---

**Have fun and may the odds be ever in your favor! 🎲**
