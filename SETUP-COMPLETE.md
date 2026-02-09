# 🏈 Super Bowl LX Betting App - SETUP COMPLETE! ✅

## What's Been Built

A **complete real-time betting application** for Super Bowl LX with:

### ✨ Real-Time Features (Socket.IO)
- **Instant Updates**: No refresh needed - see bets as they happen
- **Connection Status**: Green/red dot indicator in header
- **Animated Updates**: Pulse animation when new bets come in
- **Live Leaderboard**: Updates immediately when questions are settled

### 🎯 36 Super Bowl LX Questions Ready to Go

**Philadelphia Eagles vs Buffalo Bills**

**📋 The Game (9 questions)**
- Winner, Winning Margin, Scorigami, Pick 6, Return TD, 2PT Conversion, Long FG, Safety, Coin Toss

**🎤 Halftime Show - Bad Bunny (6 questions)**
- Guest Appearance, First Song, Last Song, Fashion, Politics, YouTube Views

**🇺🇸 National Anthem - Charlie Puth (3 questions)**
- Length, Emotion, Mistake

**🏆 MVP & Player Stats (7 questions)**
- MVP Winner (Jalen Hurts, Saquon Barkley, AJ Brown, Josh Allen, James Cook, Khalil Shakir, The Field)
- 4 Touchdown Markets, Josh Allen Passing Yards, Saquon Barkley Rushing Yards

**📢 Commercials & Broadcast (7 questions)**
- Gatorade Color, Temu, Coinbase, Duolingo, Olympics Mentions, President Mentions, Touchback Mentions

**🌟 Attendance (4 questions)**
- Taylor Swift, Livvy Dunne, Justin Bieber, Gavin Newsom

## Current Server Status

🎲 **Server is Running!**

- Local: http://localhost:3000
- Network: http://10.0.0.169:3000
- Admin PIN: **1234**

## Quick Start for Your Super Bowl Party

### Host Setup (You)
1. Server is already running ✅
2. Share network URL with friends: **http://10.0.0.169:3000**
3. Open admin panel (🔐 button) with PIN: **1234**
4. All 36 questions are ready to go!

### For Your Friends
1. Connect to same WiFi
2. Open: **http://10.0.0.169:3000**
3. Enter their name
4. Start betting!

### During the Game (Admin Actions)

**Before kickoff:**
- Questions are OPEN - players can bet

**When betting closes:**
1. Click **🔒 Close Betting** on each question
2. Status changes to CLOSED
3. All players see the update instantly

**When you know the answer:**
1. Click **💰 Settle**
2. Select the correct option
3. Confirm
4. Payouts calculated automatically
5. Winners see their earnings immediately!

## How Payouts Work

Example:
- Question: "Who will win?"
- 10 people bet $1 each = **$10 pot**
- 4 people picked correctly
- Each winner gets: **$10 ÷ 4 = $2.50**

The leaderboard tracks:
- Total bets placed
- Total winnings
- **Net profit/loss** (in green/red)

## Testing Before the Party

Want to test it out first?

1. Open http://localhost:3000 in multiple browser tabs
2. Use different names in each tab
3. Place some bets
4. Use admin panel to close and settle
5. Watch the real-time updates!

## Troubleshooting

### Friends can't connect?
- Verify they're on same WiFi
- Check firewall (macOS should auto-prompt)
- Give them the IP exactly as shown: `http://10.0.0.169:3000`

### Connection status shows red dot?
- Refresh the page
- Check browser console (F12) for errors
- Server might have restarted

### Admin controls not showing?
- Make sure you clicked 🔐 Admin button
- Enter PIN: **1234**
- Admin controls appear with gold borders

## Change Admin PIN (Optional)

Stop the server (Ctrl+C) and restart with custom PIN:

```bash
ADMIN_PIN=9999 npm start
```

## Tech Details

- **Backend**: Node.js + Express + Socket.IO + SQLite
- **Frontend**: Vanilla JavaScript + CSS (no frameworks!)
- **Database**: bets.db (SQLite file - all data stored locally)
- **Real-time**: WebSocket connections via Socket.IO
- **Security**: Admin PIN protection on all admin routes

## File Locations

- Questions: All in `bets.db` SQLite database
- Server logs: Terminal where you ran `npm start`
- Admin PIN: Shown on server startup

## Pro Tips

1. **Keep the terminal open** - you can see live connection logs
2. **Green dot = connected** - if someone's dot turns red, they should refresh
3. **Settle questions as they happen** - don't wait till the end
4. **Screenshot the final leaderboard** - bragging rights! 📸
5. **Close betting before the event happens** - keeps it fair

## Next Steps

1. ✅ Server running
2. ✅ 36 questions loaded (Eagles vs Bills)
3. ✅ Test with a friend
4. ✅ Share URL with everyone
5. 🎉 Enjoy Super Bowl LX!

---

## Emergency Reset

If something goes wrong and you need to start fresh:

```bash
# Stop server (Ctrl+C in terminal)
rm -f bets.db
npm start
node test-data.js
```

This deletes the database and recreates all 36 questions.

---

**🏈 Have an amazing Super Bowl party! May the best bettor win! 🎲**

Questions? Check the README.md or look at the terminal logs.
