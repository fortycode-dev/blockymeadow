# Blocky Meadow Quest

An Indonesian, 2D multiplayer learning game for 1–4 children, with original procedural pixel art, 120 English/Math/Akhlak/Islamic Agama questions, pond fishing, Halloween fortress building, Dream House & Garden, horse/bike riding and cartoon deer hunting after building, and synthesized music. All players get mixed difficulty.

## Save work to GitHub

Repository: https://github.com/fortycodes-dev/blockymeadow

After editing, review and save your changes from the project folder:

```powershell
git status
git diff
git add .
git commit -m "Describe the changes"
git push origin main
```

Review the staged files with `git diff --cached` before committing. Source code, the question bank, tests, documentation, and `package-lock.json` belong in Git. Dependencies, build output, local caches, and environment secrets are ignored. A commit saves a local version; `git push` sends it to GitHub. These commands do not deploy or restart the game.

To download the project on another computer:

```powershell
git clone https://github.com/fortycodes-dev/blockymeadow.git
cd blockymeadow
npm.cmd ci
npm.cmd run build
npm.cmd start
```

## Run on your computer

Requires Node.js 22+ and npm.

```powershell
npm.cmd install
npm.cmd run dev
```

Open **http://localhost:5173**. Create a room and share its seven-digit code. Other browser tabs can join independently.

For a build served from one port:

```powershell
npm.cmd run build
npm.cmd start
```

Open **http://localhost:3002**. The server prints your computer's available LAN addresses.

## Play over the same Wi-Fi

1. Keep the Node server running on this computer.
2. Connect the other devices to the same Wi-Fi.
3. On those devices, open `http://YOUR-COMPUTER-IP:3002` for the built app, or port `5173` during development. Use the host computer's address, not `localhost`.
4. Allow Node.js through Windows Firewall on your **private network** if Windows asks. Guest Wi-Fi with device isolation can prevent devices from communicating.
5. Enter the host's room code. A room holds at most four players, including temporarily reconnecting players.

Room codes work only against this running server. Closing/restarting the server clears rooms and scores. No database, account, external art/audio service, or internet connection is required to play after setup. Font files are bundled locally. Internet hosting is a later deployment step.

## Controls and rules

- WASD / arrow keys or the touch joystick to move.
- Use the magnifying-glass **− / +** buttons to zoom out/in (60–160%). Your zoom is saved on the device and kept when rotating the screen or opening questions.
- Tap **Layar penuh** beside the zoom buttons to fill the screen. Tap the same button to leave; desktop also supports **F** and **Escape**. Browsers without native fullscreen use an expanded game view. Question dialogs, the joystick, and sound controls stay available.
- Tap the panel button at the top right to hide/show the top header, timer, progress panels, leaderboard, and zoom/fullscreen toolbar. The joystick, minimap, and activity prompts remain available. Your choice is saved on the device; tap the same button to restore the controls, including when in fullscreen.
- Approach a glowing chest to preview **subject, difficulty and points**. Click **Ambil barang**, or press Space/Enter while the playfield has focus. **Cari yang lain** dismisses the prompt until you leave its range.
- Each question has **three multiple-choice options**. Listen reads the question and all three choices using bundled **Gadis** speech. Tap again to stop. Browser speech synthesis is a fallback for changed/new questions that have not been bundled or if an MP3 cannot be loaded.
- Correct answers award **10 / 20 / 30** points and collect the item for everyone.
- Each player may answer incorrectly **three times per item per match**. Every wrong answer releases the item immediately so other players can access it. After the third wrong answer, only that player is blocked from that item. Closing/reopening or reconnecting does not reset attempts. A new match resets them.
- An open question locks the item for up to two minutes (or the match deadline). Movement pauses for that player. Cancel, disconnect, timeout, and game end release the lock. The shared timer keeps running.
- Rooms begin in a lobby. Everyone connected must be ready for the initial start; the host chooses **Sunny Meadow**, **Halloween Night**, or **Dream House & Garden**. Meadow/Halloween offer 3/5/7 minutes; Dream House & Garden offers 10/15 minutes or **Sampai selesai** (Until Complete, no timer). Mode and duration are shared with everyone. Solo play is allowed. **Players can also join during the countdown or active game**, including completed-house exploration, by entering the room code. They enter directly without a ready/lobby step, start at zero score on safe unoccupied ground, and receive the current timer, scores, buildings, animals, and activities. Joining never resets the match or other players' progress. Four-player capacity and reconnect reservations still apply. Finished matches wait for the host to return to the lobby before accepting new players.
- In Sunny Meadow, a match ends when all 24 chests are collected or the clock expires. Halloween's early ending requires both all chests collected and the fortress complete. Equal scores share a rank. Host **Main lagi** returns everyone to the same room's lobby, ready for fresh positions/questions. The selected mode remains available and can be changed before the next round.
- Disconnected players have 30 seconds to reconnect with their private session token. Their avatar disappears and any lock releases immediately. Host responsibility passes to a connected player.
- Sound, background music, and effects settings persist locally. Browser audio starts after a gesture. Music ducks during questions and speech.

## Gadis speech bundle

The game includes pre-generated MP3 narration using **`id-ID-GadisNeural`**, made with [edge-tts](https://github.com/rany2/edge-tts). All 120 questions and their three options, plus 15 welcome/help/feedback messages, use Gadis at **−15% speed**, normal pitch. English questions also use Gadis, an Indonesian voice, as requested. For new English questions without an updated bundle, browser fallback uses the question's `ttsLang`.

Use the listening buttons on the welcome screen, questions (including fishing), answer feedback, help, and results. Reading is user-triggered, can be stopped, and respects mute. Music is reduced while speech plays. Closing a dialog, changing screens, hiding the tab, or answering cancels the reading. The UI identifies the narration as synthetic AI speech; fallback is identified as device speech while active.

Audio lives in `client/public/speech/gadis/`; its text/content hashes are in `client/src/game/audio/gadis-manifest.json`. Vite includes these files in `client/dist`. **Playing or deploying the existing bundle requires no Python, OpenAI API key, or live TTS requests.** Only the selected audio file is loaded when listening, rather than preloading the whole bundle. Browser fallback voice availability depends on the device.

After editing/adding questions or `shared/narration.json`, regenerate locally before building. On Windows, Python 3.10+ is needed only for generation:

```powershell
python -m venv .venv-speech
.\.venv-speech\Scripts\python.exe -m pip install -r scripts/requirements-speech.txt
npm.cmd run check:questions
npm.cmd run speech:generate
npm.cmd run speech:check
npm.cmd run build
```

On Linux/macOS, create the environment with `python3 -m venv .venv-speech`, install with `.venv-speech/bin/python -m pip install -r scripts/requirements-speech.txt`, and use `npm` for the same commands. The launcher automatically selects the project environment. `SPEECH_PYTHON` can override the Python executable path.

Generation needs internet access to Microsoft's Edge TTS service. It uses up to three workers and limits request starts to fewer than 50/minute. Finished audio is cached by voice, rate, pitch, and exact text; rerunning after an interruption reuses completed clips. The manifest is replaced only after the entire bundle succeeds. `speech:check` validates the bundle offline using Python's standard library; `npm test` also checks every clip's text, size, and SHA-256 without Python. New questions must be bundled for that completeness test to pass.

Commit `shared/narration.json`, the manifest, and generated `.mp3` files along with changed questions. Do not commit `.venv-speech` or `.pip-cache`. Normal `npm run build` does not contact a speech service. Question text and options are sent during generation; answer keys, names, room codes, and player data are excluded. The bundle contains no answer-key metadata.

Accessibility/readability guidance came from the [OpenAI speech skill](https://github.com/openai/skills/blob/main/skills/.curated/speech/SKILL.md); the actual generator is edge-tts rather than OpenAI's TTS API. Bundle maintenance is independent of game-session RAM and does not add a runtime synthesis server.

## Fishing at ponds

- Question-based fishing is available in **Sunny Meadow**. Halloween disables fishing. Dream House & Garden unlocks **free-play fishing after the house is complete**, as described below.
- Stand on land near either pond. The **Mancing** button appears near the water.
- Tap **Mancing** to throw the lure. Your character holds a rod while the bobber floats in the pond. Movement pauses until you cancel or finish.
- After a random 3–7 seconds (following the casting motion), a fish bites: the bobber wiggles, an exclamation mark appears, and **Tarik pancing!** becomes available. You have 30 seconds to pull.
- Pull to open a random question from the same editable bank. It has three choices and the existing reading/TTS support. You have up to two minutes or the remaining match time to answer.
- Correct: reel a randomly colored fish out of the pond, celebrate, and earn the question's **10/20/30 points**. Caught fish are counted in the HUD/results.
- Wrong: the fish escapes, with no score penalty. Tap **Mancing lagi** to cast again with a fresh random question. The three-wrong-attempt rule still applies to chests; fishing allows one answer per hooked fish.
- Players can fish independently at the same pond. Cancelling, disconnecting, timeout, and match end release the fishing session. Fishing does not consume a chest or increase the chest counter; the existing match timer and all-chests-collected ending still apply.

## Halloween Night: build a fortress together

Choose **Halloween Night** in the lobby as host. The original Meadow mode remains separately selectable. The night map has autumn/twisted trees, glowing pumpkins and lanterns, cobwebs, dark ponds, drifting little ghosts/fireflies, and a playful minor-key synthesized melody.

- A central **6×6 hollow outline has 20 wall slots**, including one glowing safe gate. Ghost slots are initially walkable. Chests cannot spawn in or immediately beside the blueprint.
- A correct chest answer gives the usual **10/20/30 points plus one block** while the fortress is unfinished. Carry **only one**: return to build before opening another chest. The HUD, overhead badge, and directional arrows show the carried block and where to go.
- Approach the **side** of an empty outline slot. The server places the block automatically, awards **+5 points**, and synchronizes the wall, particles, and placement sound with everyone. It never builds a solid wall on a player's feet. Step off a ghost slot if it is occupied.
- **2–4 friendly zombies** start at the map edges and follow connected players at 38% of player speed. They route around ponds, tree trunks, and completed walls. Touching a child only displays a silly **Boo!** and pauses that zombie for two seconds: no damage, lost points, or game over. Questions remain available.
- When all 20 slots are filled, a shared celebration announces completion. Any zombies inside are moved outside. Children can walk through the glowing **GERBANG**; zombies cannot pass it.
- After completion, extra carried blocks are cleared and further correct chest answers award points normally. Everyone may continue collecting the remaining chests without returning to build.
- Fishing is disabled in this mode. The existing three-wrong-attempt limit remains independent for each player and chest. Unanswerable chests or an unfinished fortress do not cause failure; the round still finishes at the timer deadline.
- The timer always ends the match. An early ending requires **all chests collected AND the fortress complete**. Rankings remain individual and include the +5 placement bonuses. Replay resets walls, zombies, carried blocks, scores, and item/question positions.
- A carried block survives the existing 30-second authenticated reconnect window. Permanently leaving removes that player's unplaced block; remaining players can continue until the normal end condition or timer.

The server validates mode selection, block ownership, placement range/occupancy, collision, and scoring. `fortress:place_block` is also available as an acknowledged request; ordinary play uses automatic placement. Public room snapshots include fortress/zombie state, with `fortress:updated`, `fortress:completed`, placement/boo effects, and 10 Hz `zombies:update` events for synchronization.

## Dream House & Garden: Homestead Builder

Select **Dream House & Garden** in the lobby. Choose **10 menit**, **15 menit**, or **Sampai selesai**. The default is 15 minutes. Switching back to Meadow/Halloween restores an allowed short duration, defaulting to five minutes.

- The central clearing has **83 placement tasks**: **56 house**, **12 garden**, and **15 yard** pieces. These are objects/sections, not individual map tiles. The larger **15×15-tile house** has **two bedrooms, a living room, kitchen, and bathroom**, connected by a central hallway and five internal doorways. Build nine floor sections, exterior/interior walls, doors, windows, nine roof sections and a chimney, plus the garden and yard.
- **Every piece may be built in any order.** Layers let floors, walls, windows, and roofs share coordinates. The roof hides automatically when the local player enters so rooms and furniture remain visible; the front door fades nearby. Solid structures leave every room, doorway, front gate, path, and dry pond approach accessible.
- Three chest designs show their rewards: **Rumah** (wood/red), **Kebun** (green/flowers), and **Halaman** (gold/stone). Before opening, the prompt shows the **exact material**, educational subject, difficulty, and question points.
- A correct answer awards **10/20/30 points plus one exact material**. Carry only one material and place it before opening another chest. The HUD names it, an icon floats beside your character, every matching empty slot glows gold, and arrows point to the nearest match.
- Walk onto or beside a matching highlighted slot to **place automatically for +10 points**. Solid objects will not appear on a child's feet; approach from the side. A request to place at the wrong type, already-filled slot, or distant location does not consume the material.
- The server keeps up to **12 active chests** and replenishes only materials still needed, accounting for existing chests and carried items. If two players approach the same slot, one placement wins; the other player keeps their material for another match. A unique final piece cannot be awarded twice.
- Each player still has **three wrong answers per chest**. Other children retain access. If every connected child is blocked from a chest, the server replaces it after about three seconds with a new chest ID and a different question for the same reward. Cancelling/reconnecting never resets attempts on an existing chest.
- No-timer rounds display **∞ / SAMPAI SELESAI**. Questions still have a two-minute lock deadline. The timer is absent; an empty chest list never ends an unfinished build because the remaining materials may already be carried.
- On completion, lantern halos brighten, confetti and a fanfare play, and cute cats/butterflies gather. The celebration banner disappears after **eight seconds**, and the finished world stays open for **free exploration until players leave**. Walking, the joystick, camera controls, ambient wildlife and music continue. Completion cancels any remaining countdown; there is no automatic results screen. The live scoreboard keeps everyone's question points and placement bonuses.
- Timed rounds still end with encouraging results if the homestead is **unfinished** at the deadline. From those results, **Main lagi** resets the blueprint, materials, scores, and randomized questions/chests in the same lobby. For a completed homestead, use **Keluar ruangan** when finished exploring; the room stays available to the remaining players and is removed after the last member leaves. The 120-question bank and JSON editing structure are unchanged.
- Progress is **only in the running server's room memory**. It is not saved to disk and does not survive a server restart. The existing 30-second reconnect grace retains carried materials; permanent departures release their material reservations for replacement chests. The room disappears when its last member is removed. There is no offline save/resume feature.

Server events include `homestead:place_item`, `homestead:updated`, `homestead:placed`, and `homestead:completed`. Mode, duration, inventory, exact-type demand, attempts, collision, placement, deadlines, and scoring remain server-authoritative.

## After completion: horses, bikes and deer

These activities unlock **only after all 83 homestead pieces are completed**. They do not appear during construction, in Sunny Meadow, or in Halloween Night. The completed room stays open until its players leave.

- **Four horses and four bikes** appear south of the finished yard. Approach one and tap **Naik kuda** or **Naik sepeda**, or press **E**. Move with the usual WASD/arrows or touch joystick. Horses travel at 1.7× walking speed and bikes at 1.5×; ponds, trees and completed structures still block movement.
- Tap **Turun** or press **E** again to dismount. Each vehicle has one rider at a time. Vehicles remain at their last position and can be used by a friend. Blue minimap markers show their locations.
- **Six deer** appear around the outer meadow, wander, and flee when a child approaches. Brown minimap markers help locate them. Riding and hunting can be combined.
- For **cartoon bow-and-arrow hunting**, approach a deer with a clear view and tap **Panah rusa**, or press **Space** while the playfield has focus. The bow automatically aims at the nearest visible deer in range. A bright ring marks the target; move closer or around obstacles if the action is unavailable. Arrows respect solid obstacles and shots have a short cooldown.
- A hit shows a brief cartoon tumble/puff **without blood**, adds one to the player's separate **rusa** counter, and the deer reappears elsewhere after about **eight seconds**. Another player cannot count the same deer twice before it respawns.
- Riding and hunting are **free play without learning questions**. Hunting does not change learning points. The hunt counter appears in the exploration panel and live player list. No new question JSON fields or content are required.
- The exploration controls appear after the brief completion celebration. Horse/bike/deer sprites, mounted walking/pedaling, arrow flight, hoof/pedal sounds, a bike bell, bow twang and hit chime are original procedural artwork/audio and synchronize through the room.
- Disconnecting or leaving releases the rider's vehicle for others. Reconnecting during the existing grace window preserves the hunt count and returns the player on foot. World actors and counters are in memory only and reset with a new match/room.

Socket requests are `ride:mount`, `ride:dismount`, and `deer:shoot`; `deer:hunted` broadcasts the shared hit effect. Ride ownership, completion gating, speed, proximity, aim range, obstacles, cooldown, hits and respawning are server-controlled.

## After completion: pool, barns and playground

Completing the **83-piece house/garden/yard goal** reveals the pool, playground, two barn outlines, and furniture spots. After the eight-second celebration, new learning chests supply **6 chicken-barn parts**, **8 cow-barn parts**, and **18 furniture pieces**. These additions do not reset the house goal or restart its timer.

- **Furniture:** blue **Perabot** chests preview the exact reward, subject, difficulty, and points. Answer correctly, carry one piece into the house, and follow the arrow/gold outline to a matching room spot. Placement is automatic for **+10 points**, alongside the usual 10/20/30 question points. The carry hint names the destination room. Both bedrooms have a bed, wardrobe, and bedside table; the living room has a sofa, coffee table, bookshelf, rug, and armchair; the kitchen has a counter, stove, fridge, and dining table; the bathroom has a bathtub, toilet, and washbasin. Furnishing and barn construction may be completed in any order. The roof hides indoors, solid furniture preserves room access, and rugs stay walkable. Furniture progress is shown separately as **Perabot 0/18**; finishing it keeps free exploration open.

- **Swimming pool:** north of the house. Approach its ladder and choose **Berenang** (or E), then move with WASD/arrows/joystick. Water confines swimming; choose **Keluar kolam** or E to return to dry land. Horses and bikes cannot enter the pool.
- **Barns:** east of the house. Answer the new material-chest questions, carry one part, and follow the arrow to its matching outline. Placement remains automatic, awarding +10 points in addition to the question's usual points. Chest locks, three wrong attempts per player, reservations, and all-blocked-chest replacement still apply. All barn parts can be built in any order.
- **Animals:** the completed six-part chicken coop spawns **4 chickens**; the completed eight-part cow barn spawns **3 cows**. Each barn unlocks its own animals independently, once. Animals wander in their respective yards and are synchronized to everyone.
- **Free fishing:** approach an existing natural pond, cast, wait 3–7 seconds plus the cast animation for a bite, and choose **Tarik pancing!**. A timely pull catches a fish directly, without a question or learning points/accuracy changes. Fish count and catch animation still update. A missed bite expires after 30 seconds; players may cast again.
- **Slide:** approach the ladder in the northeast playground and choose **Naik seluncuran** or E. One player at a time automatically climbs for 3 seconds, slides for 1.7 seconds with both hands up, and steps out at the bottom. **Turun dari permainan** or E cancels safely.
- **Seesaw:** choose **Naik jungkat-jungkit** or E near an available seat. One player waits; **two distinct connected players** start the shared up/down motion. Capacity is two. If one leaves or disconnects, the remaining seat stops and waits for another player. Players use a seated pose.

Swimming/playground activities and free fishing have no learning-point rewards. Ride, swim, slide, seesaw, fishing, and chest/build interactions are mutually validated so a player cannot own incompatible actions at the same time. Normal movement is server-controlled; slide/seesaw trajectories override movement input. Stopping an activity clears stale input. Disconnect/reload releases the activity and preserves barn progress/animals while the room and server remain active. Reset/restart clears the world as before.

Room snapshots add `homesteadActivities` (null before unlock), containing `barnSlots`, `furnitureSlots`, `animals`, `actions`, and `seesawStartedAt`. New commands are `activity:enter { kind: "swim" | "slide" | "seesaw" }`, `activity:leave`, and `fishing:reel { castId }`. Barns and furniture reuse `item:*` and `homestead:place_item`; free fish reuse the `fishing:caught` effect with zero points. Shared geometry is in `shared/activities.ts`, house rooms/sections in `shared/homestead.ts`, and matching furniture locations in `shared/furniture.ts`. Authoritative logic is in `server/src/PostHomeSession.ts`; procedural artwork/rendering is in `activitiesArt.ts`, `houseArt.ts`, `PostHomeView.ts`, and `HomesteadView.ts`. Gadis mode/exploration/furniture narration is bundled for these rules.

## Add or edit questions

Edit **`server/src/data/question.json`**. It is one JSON array. Regenerate the Gadis bundle, rebuild, and restart the server after editing.

```json
{
  "id": "math_e_06",
  "category": "math",
  "difficulty": "easy",
  "points": 10,
  "ageGroup": "3-5",
  "question": "Ada 2 apel ditambah 1 apel. Berapa jumlah semuanya?",
  "visual": "🍎🍎 + 🍎",
  "options": ["2", "3", "4"],
  "correctIndex": 1,
  "ttsLang": "id-ID"
}
```

| Field | Allowed values |
| --- | --- |
| `id` | Unique, nonempty string. Use a new ID for each question. |
| `category` | `math`, `english`, `akhlak`, `agama` |
| `difficulty` / `points` | `easy` / `10`, `medium` / `20`, `hard` / `30` |
| `ageGroup` | `3-5` or `6-8` (metadata; all ages share mixed difficulty in this build) |
| `question` | Nonempty text; use clear age-appropriate wording. |
| `visual` | Optional emoji or short visual text. |
| `options` | Exactly three distinct, nonempty strings. |
| `correctIndex` | **Zero-based**: `0` = first option, `1` = second, `2` = third. |
| `ttsLang` | `id-ID` or `en-US` |

JSON does not allow comments or trailing commas. Keep question and answer wording consistent with `ttsLang`. The server validates the file at startup and reports the offending question. The seed bank has 120 questions: ten for each of the twelve category/difficulty combinations. The same bank supplies both chests and fishing. Have a parent/educator review new material, including Islamic content, for the intended children.

```powershell
npm.cmd run check:questions
npm.cmd run speech:generate
npm.cmd run speech:check
npm.cmd test
npm.cmd run build
```

The authoritative bank JSON and correct-answer indices remain on the server. Spoken question/option text is included in the public speech bundle, without answer-key metadata. Points, proximity, collisions, locks, attempts, timer, and scoring are validated server-side.

See [verification results](docs/VERIFICATION.md) for the tested flows and device limitations. To use another port in PowerShell, set `$env:PORT='3010'` before `npm.cmd start` (or `npm.cmd run dev`, whose socket proxy uses the same variable).

## Project layout

```text
client/src/game/        Phaser scene, pixel textures, map art, Web Audio
client/src/ui/          Accessible DOM menus, character picker, questions, HUD
client/src/network/     Socket client and observable state
client/public/speech/   Generated Gadis MP3 bundle, copied to client/dist
server/src/            HTTP/Socket.IO server, rooms, authoritative simulation
server/src/data/       Editable question.json
shared/                Public types, collision map, and narration text
scripts/               Offline speech-bundle generation and validation
tests/                 Gameplay rules and real multi-client Socket.IO checks
CONTINUATION.md         Work status and recovery notes
```

Original game artwork and synthesized sounds use no Mojang assets. Fontsource packages include their upstream font licenses. Development followed the [Phaser](https://github.com/openai/plugins/blob/main/plugins/game-studio/skills/phaser-2d-game/SKILL.md), [Game UI](https://github.com/openai/plugins/blob/main/plugins/game-studio/skills/game-ui-frontend/SKILL.md), and [Playwright](https://github.com/openai/skills/blob/main/skills/.curated/playwright/SKILL.md) skill guidance.
