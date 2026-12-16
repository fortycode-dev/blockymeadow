# Verification

Completed December 15, 2026.

## Bundled Gadis narration (December 16, 2026)

- Generated **134 MP3s (13.22 MiB)** with edge-tts 7.4.2: all 120 questions including their three choices and 14 welcome/help/feedback/result messages. Voice is `id-ID-GadisNeural`, rate `-15%`, pitch `+0Hz`, including English content as requested. Voice was verified against the live Edge voice list. Guidance was read from the linked OpenAI speech skill; no OpenAI API calls or key were used.
- Bundle lives in `client/public/speech/gadis/`, with a content/text/hash manifest under `client/src/game/audio/`. Source narration is in `shared/narration.json`. Generation is cached, bounded to three workers and paced below 50 starts/min; interrupted generation resumed successfully, and a second full run reused all 134 clips without synthesis. `speech:check` passed.
- **67 tests pass** and TypeScript/Vite build passes. New checks validate every current question's exact narration/options, clip path/content hash, bytes, SHA-256, complete key coverage, and absence of answer-index metadata. Seven playback tests cover no-browser-TTS bundle playback, loading/playing/end, restoring BGM, superseded events, cancellation before rejected playback, stale text fallback, single fallback on MP3 failure, missing voices, and cleanup during voice discovery.
- An isolated Chrome harness verified actual same-origin MP3 playback on touch-enabled 390×844 emulation and desktop layout: welcome, questions, correct/wrong feedback, help, switching narrations without overlap, stop, mute/unmute messaging, answer/dialog cleanup, BGM ducking, and device-fallback disclosure. Fallback voices were mocked only for the failed-MP3 scenario; bundled playback used native HTML audio.
- Chrome fetched and decoded all 134 production MP3s, confirming audio MIME types, nonzero signals, and durations from 10.54 to 69.67 seconds. No external HTTP requests or page runtime errors occurred. Question and feedback screenshots were visually inspected. Harness/screenshots are ignored under `output/playwright/speech-*`; its browser/server were closed on completion.
- Physical-device playback, subjective voice/English/accent/Islamic-term pronunciation, and a human listening review of every clip were not performed. Gadis is an Indonesian voice; the UI labels it as synthetic AI speech. New/edited questions require local bundle regeneration, build, and restart for matching Gadis audio. Python/internet are needed only to generate, not to run the existing bundle on a host.

## Collapsible top information (December 16, 2026)

- Added an always-accessible 44px minimum top-right toggle with Indonesian labels and `aria-expanded`. It hides the site header, timer/quest information, mode progress, leaderboard, and camera toolbar; bottom controls, minimap, activity prompts, and celebrations remain available.
- Preference is stored as `meadow-top-info-hidden` in localStorage, with an in-memory fallback if storage is unavailable. Home/lobby retain their header. Hidden camera controls remain mounted, preserving fullscreen and zoom state.
- TypeScript/Vite build passes. An isolated Chrome browser check passed all three modes at 390×844, 844×390, and 1440×1000, verifying hide/show, full-height canvas, joystick movement while collapsed, minimap visibility, fullscreen preservation, refresh persistence, home navigation, no horizontal overflow, and no page runtime errors. Screenshots were visually inspected; physical phones were not tested. Harness/screenshots are ignored under `output/playwright/top-info-*`.

## Post-completion riding and deer hunting

- **59 tests pass** and the TypeScript/Vite production build passes. Added nine exploration rule tests and a real two-client Socket.IO integration test; existing building/fishing/room rules remain passing.
- Verified vehicles/deer and action requests are unavailable before Homestead completion and in other modes. Completing the build starts exactly four horses, four bikes and six deer on valid terrain, without duplicate spawning on later ticks.
- Ride checks cover proximity, exclusive ownership, independent riders, server-controlled 1.7×/1.5× movement, diagonal normalization, synchronized vehicle position/direction, obstacle validation, safe dismount and disconnect/removal cleanup. Client-provided speed is ignored.
- Bow checks cover range, unknown targets, tree obstruction, cooldown, public arrow state, physical arrow flight, one count per deer life under concurrent shots, obstacle-stopped missed arrows, cartoon hunted/respawn states and valid respawn positions. Hunting changes neither learning points nor question/accuracy counts. Deer flee nearby players while respecting terrain.
- Real network clients raced for one horse, mounted different vehicles, moved through authoritative input, fired while mounted, observed the other client's `deer:hunted` effect, rejected repeated shots during cooldown, and reconnected with a preserved hunt count and released vehicle. Leaving cleans up ownership and preserves the room until the final member leaves.
- Browser QA used independent desktop Chrome (1440×1000) and touch-enabled phone emulation (390×844 portrait / 844×390 landscape). Started a normal Homestead room, checked absence of activities before completion, then staged the final valid gate placement to inspect the unlock and completed artwork.
- Tapped **Naik kuda**, moved faster with keyboard input, saw the rider from another browser, and used **E** to dismount while the clicked button retained focus. Tapped **Naik sepeda**, moved with the onscreen joystick, and inspected fullscreen/landscape controls and rider visibility.
- Staged a deer in a clear line of sight, tapped **Panah rusa** while riding, inspected arrow flight and the blood-free cartoon reaction, and verified a hunt count with no question modal, answer increment or learning-point change. Waited for the actual eight-second respawn, then reloaded to verify the hunt count remained and the bike became available.
- Checked minimap markers, exploration help/controls, continued playing state, room departure cleanup and no horizontal overflow. No browser runtime/console errors appeared. The isolated harness closes its own browser/server; production has no debug/teleport endpoints. Screenshots and harness are in ignored `output/playwright/exploration-*`. Physical device/network/audio limits below still apply.

## Completed homesteads stay open

- The latest rule supersedes the original completion-to-results flow below. A finished homestead stays in `playing`, cancels its countdown, and allows exploration until players leave. Unfinished timed rounds retain their deadline/results behavior.
- **49 tests pass** and the TypeScript/Vite production build passes. Tests check free exploration beyond the celebration and simulated hour, cancellation of both 10/15-minute deadlines, continued authoritative movement, preserved score/structures on reconnect, no game-ended event, and room removal only after its last member leaves.
- Browser QA verified keyboard and joystick movement after the real eight-second celebration expired, the **JELAJAH BEBAS** timer label, absence of a results modal, and continued play after a staged elapsed deadline. Reloading retains the completed house without replaying old confetti/banner. One player can leave while the other remains; the final departure removes the room. No browser runtime/console errors appeared in the checked flows.
- The completion banner/confetti now dismiss automatically. Wildlife, chimney smoke, music, zoom/fullscreen and live scores remain available during exploration. Screenshots are in ignored `output/playwright/homestead-free-exploration-landscape.png` and the other homestead artifacts. The test harness uses and closes its own local server/browser.

## Dream House & Garden update

- `npm.cmd test`: **48 passing tests**. Added twelve homestead rule tests and one real two-client Socket.IO integration test. TypeScript/Vite production build passes. Existing Meadow, fishing, and Halloween tests remain passing.
- Rule coverage includes all 45 layered tasks, three chest categories, randomized/reachable outer spawn positions, mode-specific terrain clearing and pond collision, one carried exact material, wrong/distant/duplicate placement rejection, automatic +10 placement, and prevention of solid objects appearing on players.
- Verified every house layer may be built first, including roofs before floors. Final-map reachability checks preserve the house doorway, yard gate, and a dry approach within placement range of every slot.
- Exact-demand tests account for both carried materials and active chest promises; a final unique door cannot be awarded twice. Concurrent same-slot placement preserves the second child's material for another match. Reconnect retains carried materials and permanent departures release supply for friends.
- Existing three-attempt limits remain per player/item. All-connected-players-blocked recovery replaces the old chest after three seconds with a different question and fresh ID for the same reward. Attempts do not reset by cancellation/reconnect.
- A complete simulated 45-piece match uses actual questions, replenishment, inventory and placement throughout. Its score equals bank question points plus 45 × 10 placement bonuses. It remains active through the eight-second completion celebration, then ends and replays with fresh state.
- No-timer tests simulate an hour with no match deadline; question locks still expire after two minutes and cannot be extended by reopening. Timed 10/15-minute partial endings reject late answers/placements. Fishing and fortress actions are unavailable in Homestead.
- Real network tests verify host-only mode settings, automatic duration conversion, rejection of mode-incompatible duration values, synced no-timer state, private questions, score-injection/duplicate-answer rejection, placement races, reconnect, shared completion/end events, replay, and switching back to Halloween's short duration choices.
- Browser QA uses independent Chrome desktop (1440×1000) and touch-enabled phone (390×844 portrait / 844×390 landscape) contexts. Selected the mode and Until Complete through the host UI, joined/readied a guest, and observed the normal countdown and infinity timer.
- Staged a player beside an actual randomized chest, moved using the onscreen joystick, answered incorrectly and then correctly through the normal modal, and verified the exact reward, ordinary question points, carrying indicator and reconnect recovery. Inspected matching glowing target outlines/arrows and walked toward the blueprint for automatic +10 placement; both browsers saw the same piece and score.
- Verified native fullscreen, 120% zoom, portrait/landscape controls, progress-panel spacing, and lack of horizontal overflow. Fixed a transient WebGL framebuffer error during layout transitions by enforcing minimum canvas dimensions and skipping zero-size parent notifications. Final checked flows had no browser runtime/console errors.
- For full-art/completion inspection, remaining materials were staged through validated server placement in the local harness. Inspected cottage/roof/chimney, layered roof/door visibility, garden plots, fences/gate, pathways, lanterns, pond lilies, mailbox/well/bench, gathered cats/butterflies, confetti, and the eight-second completion interval before rankings. Also exercised a partial 10-minute deadline, replay, and switching back to the older modes.
- Screenshots and the disposable browser harness are in ignored `output/playwright/homestead-*`. The application has no debug/teleport endpoints or save files. Progress is intentionally in-memory only; physical device, Wi-Fi and subjective audio limitations below still apply. Restart Node and refresh all game tabs after this backend/client update.

## Halloween Night fortress update

- `npm.cmd test`: **35 passing tests**, including eleven fortress rule tests and an additional real two-client Socket.IO integration test. The TypeScript/Vite production build passes.
- Verified 20 valid slots, a player-only gate, 2–4 zombies, reserved item spawning, one-block inventory, rejection of chest locks while carrying, +5 atomic/proximity-checked placement, prevention of walls appearing on players, dynamic collision, and duplicate/score-injection rejection.
- Verified the existing three-wrong-attempt rule remains per player/item. Fishing is rejected by the Halloween server and remains available in Classic. Reconnecting retains a carried block. Replay resets walls/zombies/inventory and allows mode switching.
- Zombie rule tests simulate movement around a pond, enforce the 38% speed limit, verify no water crossing, and confirm harmless contact with a two-second pause and no score/answer changes. Completed walls and the safe gate block zombies; completion relocates zombies left inside.
- End-condition tests cover collecting the last chest before construction finishes, final placement ending an otherwise cleared match, continuing with remaining items after completion, and timeout with an unfinished fortress. Completion and game-ended events reach both clients.
- Browser QA used two independent Chrome contexts (1440×1000 desktop; touch-enabled 390×844 portrait and 844×390 landscape). Selected Halloween through the host UI, checked synced/disabled guest controls, readied both players, and started through the real countdown.
- Staged a player beside an actual randomized chest, then used keyboard movement and the normal question UI to earn a block. Checked its score, carrying HUD, music ducking, reload/reconnect, and automatic placement after walking toward the outline. Both browsers saw the same placed wall and score bonus.
- Staged harmless zombie contact: Boo appeared and score stayed unchanged. Inspected fullscreen/zoom and responsive layouts; camera buttons sit below the fortress status and pages had no horizontal overflow.
- For completion visual QA, staged the remaining earned blocks through the real server placement method. Verified the shared celebration, 20/20 HUD, relocation of an interior zombie, and actual keyboard walking into the finished fortress through its safe gate. A later chest remained answerable without granting another block.
- Forced the test-room deadline to inspect the results screen; replayed, switched to Sunny Meadow, and successfully cast/cancelled fishing through its UI. No browser runtime or console errors appeared.
- The browser harness and screenshots are in ignored `output/playwright/halloween-*`. Staging exists only in the local QA harness, with no debug/teleport endpoints added to the application. Physical phone/LAN/audio limitations below still apply.
- Restart the Node server and refresh all browser tabs to load this update. Existing running servers/rooms were not restarted by this work.

## Question bank and fishing update

- The bank now contains 120 valid questions: ten for every subject/difficulty combination. The JSON structure is unchanged.
- `npm test`: 23 tests pass, including new fishing rule and real multi-client Socket.IO tests. The TypeScript/Vite production build passes.
- Server checks cover shoreline proximity, casting/bite phases, randomized bite timing, early-hook rejection, independent simultaneous casts, private question payloads, duplicate scoring prevention, correct/wrong outcomes, cancellation, lock exclusivity, disconnect, expiry and match-end cleanup.
- In Chrome mobile emulation, walked to a pond with normal controls, cast a lure, waited for the actual random bite and opened the random question. A correct answer reeled in a fish and awarded 30 points; the next cast produced a different question. A wrong answer kept the score at 30 and fish count at one, released the session, and allowed recasting.
- Checked cancellation, the existing three-attempt chest dialog, and portrait/landscape fishing layouts. Moved the active mobile fishing panel down and adjusted the short-screen camera so the rod, bobber, and bite indicator remain visible.
- Browser console contained no runtime errors during these checks. Screenshots are in `output/playwright/fishing-*.png`.
- The update changes the backend and question payloads: restart the Node server and refresh browser tabs to activate it on an already running instance.

## Fullscreen and zoom update

- Production TypeScript/Vite build passes.
- Tested the new controls in emulated mobile portrait (390×664) and landscape (844×390).
- Zoom buttons enforce 60–160% limits. Chosen 120% zoom updates the actual Phaser camera to 1.98 and remains unchanged through network state updates, rotation, question dialogs, and page reload.
- Chrome entered native fullscreen on the app container. The header hides, sound controls remain available, and the canvas matches the full viewport. Exit restores the header and normal layout. The F shortcut toggles fullscreen.
- Simulated unavailable standard/WebKit fullscreen methods: expanded-window fallback worked and Escape exited it.
- Exercised the joystick and opened/closed a question while fullscreen; visually checked portrait and scrollable landscape dialogs. No browser runtime errors appeared in the checked flows.
- Physical Android/iPhone checks remain device-dependent; browser emulation does not prove native fullscreen availability on every phone.

- `npm run build`: TypeScript check and production Vite build pass.
- `npm test`: 23 tests pass, including real Socket.IO client integration.
- `npm run check:questions`: 120 valid questions; ten for each subject/difficulty combination.

## Browser checks

Tested the built application in Chrome with a desktop viewport (1440×1000), an emulated iPhone portrait viewport (390×664), and landscape (844×390).

- Created a room, selected avatar style/color, copied the seven-digit code, changed duration, and readied players.
- Four independent browser pages joined the same room. A fifth saw **Room Full**.
- Keyboard and joystick inputs moved the authoritative player and camera.
- Item proximity showed category, difficulty, and points before opening a question.
- Alya answered the same question incorrectly three times through the UI. Each wrong answer released the lock. The third disabled that chest only for Alya.
- Bima opened that same chest through the mobile UI and answered correctly. The chest disappeared for everyone and his score became 10.
- The real countdown reached zero, the result screen displayed the scores and shared ranks, and replay returned everyone to the same lobby for fresh items.
- Reloading recovered the player's session; host responsibility transferred to a connected player.
- Tested persistent mute, separate music/effects toggles, help, closing questions, and returning home.
- Live Web Audio diagnostics confirmed BGM gain dropped from approximately **0.1 to 0.025** during a question and returned to **0.1** afterward.
- Headless Chrome exposed no speech voices; the missing-voice message was verified. Audible Indonesian/English TTS needs a device with the relevant browser/OS voices.
- Screenshot review found a canvas resize issue during the lobby-to-game transition; fixed using Phaser's parent-size update and verified on desktop and phone. Also refined mobile home buttons, landscape HUD, and spawn spacing.
- Final inspected desktop/mobile/landscape states had no horizontal overflow or blank canvas area. Browser logs had no runtime errors or failed asset loads during the checked flows.

Screenshots and browser-run artifacts are in the local, ignored `output/playwright/` folder.

## Practical limits

- Mobile checks used browser emulation, not physical phones. Same-Wi-Fi connectivity depends on the host firewall and router allowing connections between devices; test this on the intended network.
- Audio generation and gains were exercised programmatically; subjective sound quality was not assessed through a physical speaker.
- Rooms and scores are in memory and reset when the server stops. This build targets one local/LAN server.
