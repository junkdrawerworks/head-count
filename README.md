# Head Count

**Play it: [head-count.junkdrawer.works](https://head-count.junkdrawer.works/)**

**A stowaway game on a small, elderly cruise ship. The manifest says 54 people are aboard the Second Wind, and you make 55.** You see the whole ship cut open, with everybody on it going about their own day: they get up, eat, work, go ashore, fall asleep. Find food, somewhere to sleep and a wash, keep your story straight, and last until the last port. Meanwhile the purser counts plates.

<p align="center">
  <img src="docs/phone-lunch.png" alt="Lunch in the Lido Buffet, drawn as a cutaway of the ship, with a sign in every room. Twenty-odd passengers sit in a row, one with a question mark over her head. Below, a yellow box says who to talk to next and what to ask, with a button for her right under it. After that come buttons for having lunch and pocketing something for later" width="250">
  &nbsp;
  <img src="docs/phone-question.png" alt="The Chief of Security asks which cabin you’re in, because she keeps seeing you and can’t place you. The answers are cabin 306, cabin 302, being completely lost, and running. The first three are marked with how likely they are to work" width="250">
  &nbsp;
  <img src="docs/phone-purser.png" alt="A page of the purser’s ledger, with his face beside the title. Breakfast: 41 plates out, 42 back. A steward’s jacket short. 55 covers. He writes fifty-four, then counts it again. The last wheel of the counter is a third of the way from 4 to 5. He’s 31% sure there’s one too many" width="250">
</p>

## How it plays

- **Tap a room to walk there.** Each has a sign with its name on, when you're close enough for it to fit. Hold a finger on a room or a person to see the name and stay where you are. Drag to look around the ship, and pinch or scroll to get closer. What you can do in a room is listed under the picture, or beside it on a wide screen. The Go to button has every room as a list.
- **The yellow box says what to do next,** where, and with which button. Tap it and you walk there. When you arrive the button is right under the box, and pressing it is up to you. The Notebook lists the ways off the ship: choose one, and the box works towards that. Once you know the ship, the menu has a switch for fewer hints, and then the box only speaks up when it's urgent. The first voyage has a short tour, which you can skip, and its clock waits for your first tap.
- **Everybody has a timetable.** Twenty-four crew work shifts, thirty passengers have breakfast and hobbies and a dinner table. Cabins are empty when the people in them are at the show, so the game is mostly about knowing where everyone is. The Notebook keeps where you last saw each person you've met.
- **People wonder about things that don't fit:** the wrong clothes, the wrong deck, the same face too often. When the bubble over someone's head fills up, they come and ask, and you're told what it is about you. You can name a cabin, but remember which one. They will. The same person is harder to convince each time they ask, though everybody forgets a little overnight.
- **The hours nothing happens go by quickly.** Wait an hour, or wait until whatever's next: supper, the gangway opening, a room emptying. Either stops for anything that needs you, and says why. Asleep, you can ask to be woken for breakfast, or at a quarter to five if there's something to photograph on the Bridge. On the last morning the ship's horn wakes you.
- **What you wear matters.** Passengers look through a uniform. The people who really wear one look twice.
- **Friends help.** Find out what someone likes and talk about it. They'll bring you a plate, lend you a shower or a sofa, and if you tell them the truth, some of them will lie for you. On days at sea you can join in the bingo, the quiz or the dancing, which is worth a name or two.
- **The purser is counting.** Every missing sandwich goes in his ledger, and the counter in the corner rolls from 54 towards 55. When he's sure, there's a full muster and a search.
- **Four reasons to be aboard,** three lengths of voyage, and twelve ways it can end. You get a postcard for each, with a picture of the ship where you left her, in the light of that hour, and Postcards keeps the whole page about your last voyage until the next one ends. A stamp on each reason says which lengths you've finished it on. Every voyage deals a different set of passengers into different cabins.
- **Copy the result** at the end, or later from Postcards, and the link in it is to the same ship. Whoever opens it gets the same people in the same cabins, with the same reason and length, and picks their own face. It doesn't say who anybody turned out to be. If they have a voyage of their own, it's asked about before it's replaced.
- On a computer: Space pauses, 1 to 3 set the speed, or answer when somebody's asking, the arrow keys look around, + and - go closer and further away, G lists the rooms, T takes you where the yellow box says, N opens the notebook, W waits an hour, U waits until whatever's next and F finds you.
- No account and no server. Your voyage and postcards stay in your browser, and if you leave in the middle of a question, they're still asking when you come back. Put the phone away and the ship is paused when you come back. With the game open in two tabs, the one you opened last has the voyage. It works offline and installs to a phone's home screen.

## Running it

It's a static site: plain HTML, CSS and JavaScript, with no build step.

```sh
npx serve .                   # or any static file server, then open the printed address
npm test                      # simulated players take whole voyages, then it's played in Chromium (needs Playwright)
node test/bots.mjs 40         # how forty voyages of each kind go for each kind of player, for tuning
node tools/screenshots.mjs    # redraws docs/*.png and og.png
node tools/make-icons.mjs     # redraws the PNG icons from icon.svg
node tools/build.mjs          # the whole game as one HTML file, in dist/
node tools/stamp.mjs          # after changing a file: updates the fingerprint in sw.js
```

To put it online with GitHub Pages: **Settings → Pages → Build and deployment → Deploy from a branch**, then pick `main` and `/ (root)`.

### Links

`https://head-count.junkdrawer.works/?ship=1-cruise-letter-k3f9x` deals a particular ship, in four parts:

- `1`: how ships are dealt.
- `weekend`, `cruise` or `long`: the length.
- `passage`, `letter`, `ring` or `log`: the reason.
- the number everything else is dealt from, below 2147483648, in base 36 (0 to 9, then a to z).

There's nothing in it about whoever sent it. A link that isn't like that opens the ordinary front page. People keep links, so these have to go on working: `npm test` has a few with the ships they deal. If a change to `newGame`, or to the lists it deals from in `js/cast.js`, would put other people aboard for the same number, call the new way `2` and go on dealing `1` as it is.

### Files

- `js/ship.js`: the decks, the rooms, the stairs, and how to walk between any two places.
- `js/cast.js`: the crew, the passengers who might be aboard, and the ports.
- `js/plan.js`: turns a person and a date into a timetable.
- `js/world.js`: the clock. Moves everyone, decides who sees you and what they make of it, and keeps the purser's ledger.
- `js/noticed.js`: what somebody has against you, in words, and what to do about it next time.
- `js/acts.js`: everything you can do in a room. `js/talk.js`: everything you can say.
- `js/goals.js`: why you're aboard, what's left of it to do, and the endings.
- `js/guide.js`: the yellow box: the one thing worth doing next, where, and with which button. It asks each button whether it will be there, so a new act or a changed timetable needs no change here, and it only goes by what you've found out.
- `js/draw.js`, `js/rooms.js`, `js/figure.js`: the ship, what's in the rooms, and the people, all drawn in code. The postcard at the end is the same drawing, taken once.
- `js/sound.js`: the sea, the engine, the horn and the rest, also made in code.
- `js/ui.js`: the words and buttons on the page. `js/app.js`: time, fingers, keys and saving.
- `js/edge-guard.js`: keeps a drag near the side of a phone's screen from counting as Back.
- `test/bots.mjs`: four kinds of player. One presses anything, one hides the whole way, one makes friends, and one does only what the yellow box says. `test/voyages.mjs` holds the box to the truth: every room it sends you to opens, and every button it names is there. It also checks after every step that nothing's been left hanging: nobody stuck between decks, no chase with nobody chasing, no good evening in the morning. `test/feel.mjs` looks at the picture, the weather, Mr. Finch writing his page and the walk off the ship, and `test/saves.mjs` leaves at awkward moments and comes back.
- `fonts/`: Corben and Jost (SIL Open Font License), served from here so nothing loads from elsewhere.
- `sw.js`: keeps a copy for using offline, and opens from it when the connection isn't answering. `FILES` in it is a fingerprint of the files it keeps: change one and `npm test` says what to set it to, so a release never leaves the copy half old.
