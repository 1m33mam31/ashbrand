# Ashbrand

A dark fantasy real-time strategy game that runs in your browser. Build a town, raise an army and conquer three rival empires, in the spirit of the classic 2000s strategy games. All characters and art are original.

## ▶ [Play Ashbrand](https://ashbrand.vercel.app)

![Choosing one of the four races](docs/images/races.jpg)

## Four races

Every match puts you and your rivals in corners picked at random. You can build anywhere, in any layout. Each race's town has its own power, wherever you put things.

| Race | Hero | Town | Special soldier | Elite soldier |
|---|---|---|---|---|
| **Humans** | Brannoch Vael, the Gravedigger | Every house makes your workplaces faster | Greatblade: hits three enemies a swing | Arbalest: bolts that no armour stops |
| **Angels** | Liora Vesperine, the Lantern Saint | Every building sheds light that heals your people | Wingshield: halves arrow damage nearby | Seraph: each blow mends friends beside her |
| **Elves** | Saelwyn Mistmere, the Marsh Wolf | Buildings grow by themselves and move for free | Stagrider: fast, heals with every kill | Fen Wolf: stronger in a pack |
| **Undead** | Lucen Vire, the Pale Prince | Every crypt digs up free villagers | Hollowed: cheap, rises once after dying | Wraith: heals as it strikes |

Every race also has infantry, spearmen, archers or mages, cavalry, healers, rams, catapults, its own wall and a building nobody else has.

A watchtower can become one of three turrets, different for each race:

| Race | Turrets |
|---|---|
| Humans | Skewer, Dragon Mouth, Repeater |
| Angels | Dirge Bell, Sunlance, Halo Spire |
| Elves | Thornspire, Hive Tree, Spore Cap |
| Undead | Pyre, Soul Well, Dread Totem |

Four **free villages** lie on the map. Build a lodge at one and its people join you: the slow, tough Stonekin, the Crowfolk archers or the Tuskfolk riders. Up to eight of them fight for each lodge, they need no houses, and the lodge helps all your people a little while it stands.

![The four towns](docs/images/towns.jpg)

## How to play

1. Send your hero to hunt deer (right-click one), and your villagers to gather food, wood and silver.
2. Build houses for more people (up to 200, villagers and soldiers together), and a **barracks**, which trains every kind of soldier.
3. Reach new **ages** at your keep. Each one unlocks more and lets you pick a gift. The box at the top left shows what the next one costs: first 500 food, then 900 food and 500 silver, then 1300 food and 900 silver. Rivals get there at about 5:30, 13 and 22 minutes, and start to march in force at about 10:30.
4. Fighting and building earn **cards** that send you villagers, goods or soldiers.
5. Use the forge and market for upgrades, claim trading posts and open treasures. Farms and silverleaf fields never run out, and in the last age the great works makes food, wood or silver by itself.
6. When raiders come, send your villagers into a keep, house or tower. A keep or tower with people inside hits harder.
7. When your base is attacked, soldiers who stand idle elsewhere come back to defend it. Give them Hold to keep them where they are.
8. Villagers whose work runs out look for the next job near them: unfinished buildings, ruins, repairs, then food, wood or silver. Rebuilding and repairs cost their usual price.
9. Destroy the rival keeps before they destroy yours. Rivals work, build and train about 15% slower than you can, since they never forget anything.

| Control | Does |
|---|---|
| Left-click, or drag a box | Select |
| Right-click | Move, attack, gather, build or repair |
| Hold right-click and drag | Move the map (also the screen edge, arrow keys or the small map) |
| Q | Your hero's special ability. With the Auto switch beside it on, as it is at first, the hero uses it alone in a fight |
| D | Cards |
| A, then click | March, fighting whoever is in the way |
| C, E, R, Z, I, M with soldiers | Form a line, wedge, spread, column, square or crescent. The same key again: a loose group |
| C with villagers, then click | Hide in a keep, house or tower. Press C twice for the nearest |
| 0 twice | Alarm: every villager hides |
| Shift+0 | Everyone goes back to work |
| Click a free village | Build a lodge there |
| Space | Pause; you can still give orders |

On a phone or tablet, open the same link. It works upright, but on its side you see more. On an iPhone, add it to your Home Screen to play without the browser bars.

| Touch | What it does |
| --- | --- |
| Tap | Select, or give the selected ones an order |
| Double tap | Select everyone of that kind in view |
| Hold, then drag | Select several with a box |
| Drag / pinch | Move the map / zoom |
| Select the keep or barracks, then tap | Choose where its new people go |
| Tap the small map | Open it large, then tap where you want to look |
| Build, a building, then the land | Build there; drag for a wall |
| Shelter, then a building | Selected villagers hide there. Tap Shelter twice for the nearest |
| Alarm, twice | Every villager hides. Return sends them back to work |
| Group, Line, Wedge, Spread, Column, Square, Crescent | How the selected soldiers walk; swipe the buttons for more |
| Auto | Your hero uses the ability alone in a fight |
| Tap a free village | Build a lodge there |
| Hold a button | Read what it does |
| Deselect | Let go of whoever is selected |

Night falls every ten minutes. It only changes how things look: everybody sees just as far as by day.

Everyone has a line to say when you select them or send them off, and each race has its own music, with another piece for battle. Sound and music each have a switch on the Controls page.

Every button shows its own key. The War orders list in the game walks you through your first match.

## Run it yourself

There is nothing to install or build. The browser only needs the files from a small local web server:

```bash
git clone https://github.com/1m33mam31/ashbrand.git
cd ashbrand
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## For developers

Plain JavaScript and canvas, with no dependencies. `src/sim` holds the rules, `src/ui` everything you see. The tests need Node 22:

```bash
npm test
```

## Voices and music

The lines and the music were written for this game. The voices are spoken by [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0) through [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (MIT). The music is played with the FluidR3 sound font by Frank Wen (MIT). The other sounds are made by the game itself.
