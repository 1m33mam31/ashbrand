# Ashbrand: design

Working title. Status: approved 2026-12-23. The special turrets and unique troops were added on request and approved the same day.

"You asked" marks what was requested. "My call" marks what I filled in; change any of it.

## What it is and why

A real-time strategy game in the browser. You build a town, defend it, raise an army and conquer the other empires. It should bring back the feel of the original 2005 Age of Empires III, set in a grim, Berserk-like medieval world.

**You asked for:** Age of Empires gameplay; town, defences, army and conquering other empires; a Berserk mood; a 2D browser game; a bit like the original Age of Empires III; cool turrets and unique troops that make it stand out.

**It works if** a match feels like Age of Empires within the first two minutes, and you want another match after losing.

**It fails if** it turns into a hero action game, or if demons matter more than the rival empires.

## What we borrow from Age of Empires III

| Age of Empires III (2005) | Ashbrand version 1 |
|---|---|
| Food, wood and coin | Food, wood and silver (this replaces the four resources mentioned earlier) |
| Villagers gather without carrying goods back | Same |
| Advancing through ages, choosing a politician | Three ages, choosing one of two patrons each time |
| Home City shipments earned with experience | Shipments from "the Old Capital" |
| Explorer who finds guarded treasures | The hero does this |
| Fallen explorer can be recovered | Same for the hero |

All names, art, characters and text are original. Nothing is copied from Berserk or Age of Empires.

## A match

You start with a keep, six villagers, the hero and 300 food, 300 wood and 100 silver. You pick one of four empires; the computer plays the other three from the other corners with the same start. Target length is 30 to 40 minutes.

- **Win:** be the last empire with a keep.
- **Lose:** your keep is destroyed.
- When any keep falls, that empire is out and its units and buildings are removed.
- Every empire is at war with every other. No alliances.

```
 food 420   wood 310   silver 150   people 34/50   Age II   [Shipment ready]
 ┌──────────────────────────────────────────────────────────┐
 │  ♣ ♣ ♣      ┌wall──gate──wall┐                           │
 │ ♣ ♣  v v    │ [house] [KEEP] │ T         ⚔ ⚔ ⚔  H        │
 │             │ [farm]  [forge]│                    ☠ $    │
 │   $ mine v  └wall──────wall──┘                           │
 └──────────────────────────────────────────────────────────┘
 [minimap]   [selected: 12 swordsmen]   [actions and hotkeys]
```
v villager, T tower, H hero, ☠ $ guarded treasure

## Economy

- **Food** from berries, deer and farms. **Wood** from trees. **Silver** from mines.
- Farms never run out but are slower. Trees, berries, deer and mines do run out.
- Houses raise the population limit by 10. The keep gives 10. The maximum is 80 per empire.

## Buildings

| Building | Age | Cost | Purpose |
|---|---|---|---|
| Keep | I | start only | Trains villagers, advances ages, shoots attackers |
| House | I | 100 wood | +10 population limit |
| Farm | I | 200 wood | Endless food, up to 6 villagers |
| Barracks | I | 200 wood | Swordsmen, archers |
| Wall and gate | I | 5 wood per tile | Blocks enemies; gates open for the owner |
| Watchtower | II | 250 wood | Shoots enemies; can be turned into a special turret |
| Stable | II | 200 wood | Cavalry |
| Forge | II | 200 wood, 100 silver | Two attack and two armour upgrades; builds rams |

**Moving, repairing and rebuilding** (requested after the town was played)

- **Move:** any building except the keep can be moved. It is taken down at once and villagers put it up again at the new place in half the usual time, for a quarter of its price. Damage stays, and anyone in training is refunded. Not while it is under attack (hit in the last 10 seconds). A farm's workers follow it.
- **Repair:** villagers right-click a damaged building to repair it; a full repair costs half its price.
- **Rebuild:** a destroyed building leaves rubble for 3 minutes. Its owner can rebuild it there for half the price. Rubble does not block the way.
- **Demolish:** any building except the keep, with no refund.

## Four races

Requested after the town was played: pick one of four races, as you pick a civilisation in Age of Empires. **Villagers do the same work at the same speed and cost in every race; they only look different.** So do the common buildings and soldiers. Each race then has its own hero, troop, building, two turrets and wall.

| | **Humans** | **Angels** | **Elves** | **Undead** |
|---|---|---|---|---|
| Empire | Ashen Company | Ember Choir | Red Fen | Hollow Crown |
| Look | Dark stone, timber, iron, bone-white banners | Weathered white stone, broken spires, lanterns, torn ash-grey wings | Living dead-wood, thorns, hides, red moss, antlers | Bone, black iron, cracked porcelain, violet witch-light |
| Hero | Brannoch Vael | Liora Vesperine | Saelwyn Mistmere | Lucen Vire |
| Unique troop | Greatblade | Wingshield | Stagrider | Hollowed |
| Unique building | Mason's Yard | Ember Shrine | Elder Grove | Ossuary |
| Turrets | Skewer, Dragon Mouth | Dirge Bell, Sunlance | Thornspire, Hive Tree | Pyre, Soul Well |
| Wall | Stone wall: 30% tougher | Hallowed wall: slowly mends itself | Thorn hedge: hurts whoever strikes it up close | Bone wall: 3 wood instead of 5, 20% weaker |
| Computer style | Balanced | Heavy defences | Raids early | Large late army |

They are grim, not storybook: the angels are earthbound and burnt, the elves are marsh raiders, the undead are a proud, decaying court.

### Unique troops

Trained at the barracks (the Stagrider at the stable).

| Troop | Cost | People | What makes it special |
|---|---|---|---|
| Greatblade | 100 food, 60 silver | 2 | Each swing hits up to three enemies |
| Wingshield | 90 food, 70 silver | 2 | Halves arrow damage to itself and allies right beside it |
| Stagrider | 100 food, 60 silver | 2 | Fast cavalry that heals with every kill |
| Hollowed | 50 food, 30 silver | 1 | Rises once at half health after dying |

Greatblades, Wingshields and Hollowed count as swordsmen for matchups; Stagriders count as cavalry.

### Unique buildings

One each at a time, 200 wood and 100 silver, 3 by 3.

| Building | What it does |
|---|---|
| Mason's Yard | Your buildings go up 25% faster and repairs are free |
| Ember Shrine | Slowly heals your people within 8 tiles |
| Elder Grove | Six villagers can gather wood here for ever, as food on a farm |
| Ossuary | Every sixth soldier of any side to die within 12 tiles rises as a Hollowed for you, if you have room |

### Special turrets

Build a watchtower, then turn it into one of your race's two special turrets. The change is permanent, with at most eight special turrets per empire. Rams resist them all, and turrets never hurt their own side.

| Turret | Race | Upgrade cost | What it does | Weakness |
|---|---|---|---|---|
| **Skewer** | Humans | 150 wood, 50 silver | Giant crossbow; its bolt passes through everyone in a line | Slow to reload |
| **Dragon Mouth** | Humans | 200 wood, 250 silver | Iron cannon with a large blast | Cannot hit enemies close to it |
| **Dirge Bell** | Angels | 150 silver | Tolls to slow nearby enemies by 40% | Does no damage |
| **Sunlance** | Angels | 150 wood, 150 silver | A burning beam that grows stronger the longer it holds one target | Poor against crowds |
| **Thornspire** | Elves | 150 wood, 50 silver | Roots burst up and hold up to three enemies still for 3 seconds | Little damage |
| **Hive Tree** | Elves | 100 wood, 150 silver | A swarm that stings over time and spreads to those beside the target | Slow to kill; useless against buildings |
| **Pyre** | Undead | 100 wood, 100 silver | Sprays witch-fire and leaves the ground burning for 5 seconds | Very short range |
| **Soul Well** | Undead | 100 wood, 150 silver | Drains life from an enemy and gives it to your nearby hurt soldiers | One target at a time |

## Moving, repairing and rebuilding

- **Move:** any building except the keep can be moved. It is taken down at once and villagers put it up again at the new place in half the usual time, for a quarter of its price. Damage stays, and anyone in training is refunded. Not while it is under attack (hit in the last 10 seconds). A farm's workers follow it.
- **Repair:** villagers right-click a damaged building to repair it; a full repair costs half its price.
- **Rebuild:** a destroyed building leaves rubble for 3 minutes. Its owner can rebuild it there for half the price. Rubble does not block the way.
- **Demolish:** any building except the keep, with no refund.

## Captains

Requested after the town was played: four original heroes, each with a special ability. Each leads one race, so choosing a race chooses its hero; the other three lead the rivals.

| Hero | Race | Who they are | Special ability (key Q) | Wait |
|---|---|---|---|---|
| **Brannoch Vael**, the Gravedigger | Human | Hulking mercenary who buried his own company; slab of a greatsword, iron jaw-guard, shaved head, ragged pelt | **Red Hour:** for 10 seconds he strikes twice as fast and twice as hard, hitting everyone around him, friend or foe | 75 s |
| **Liora Vesperine**, the Lantern Saint | Angel | Fallen angel who swore never to step back; torn ash-grey wings, tower shield, war hammer, a lantern in her hand | **Unbroken Vow:** for 10 seconds allies within 6 tiles take 60% less damage | 75 s |
| **Saelwyn Mistmere**, the Marsh Wolf | Elf | Raider queen of the drowned woods; long notched ears, twin glowing hooked blades, silver hair, a wolf skull on her shoulder, a stripe of red war paint | **The Hunt:** for 12 seconds allies within 6 tiles move 50% faster and strike 30% faster | 60 s |
| **Lucen Vire**, the Pale Prince | Undead | Heir who charmed his court even after death; slim sabre, cracked porcelain half-mask over bone, long violet coat | **Golden Tongue:** up to three nearby enemy soldiers join your side for good, if you have room for them | 90 s |

Every captain also makes villagers within 6 tiles gather 15% faster.

## Units

| Unit | Age | Cost | People | Strong against | Weak against |
|---|---|---|---|---|---|
| Villager | I | 100 food | 1 | nothing | everything |
| Swordsman | I | 75 food, 25 silver | 1 | cavalry, buildings | archers |
| Archer | I | 60 food, 40 wood | 1 | swordsmen | cavalry |
| Cavalry | II | 120 food, 80 silver | 2 | archers, villagers | swordsmen |
| Ram | II | 250 wood | 3 | buildings | swordsmen, cavalry |
| Hero | I | free, one only | 0 | groups of infantry | massed archers |

A strong matchup deals double damage. Exact health, damage and speed are for the builder to set through playtesting.

**The hero** carries a huge sword that hits everyone in front of them, and is the only unit that can claim treasures. At zero health they collapse rather than die. They recover when a friendly unit reaches them, or return at the keep for 200 silver.

## Ages

| Age | Cost | Unlocks | Choose one patron |
|---|---|---|---|
| I: Ruin | start | basics | none |
| II: Banner | 800 food | cavalry, towers, rams | 5 swordsmen, or 400 wood |
| III: Conquest | 1200 food, 1000 silver | elite units (+30% health and damage), stronger walls and towers, Dragon Mouth | 5 cavalry, or 2 rams |

## Shipments

Fighting, building and claiming treasures earn experience. Each time the bar fills you choose one shipment, which arrives at the keep after 40 seconds. Each needs more experience than the last. There are eight, each usable once: 3 villagers, 300 food, 300 wood, 300 silver, 5 archers, 4 cavalry, 2 rams, and faster gathering (+10%). There is no deck building.

## The dark side

- **World:** ash-grey land, dead trees, ruins, muted colours with blood red as the accent. Violence is stylised, not gory.
- **Treasures:** twelve on the map, guarded by small demon packs. Each gives resources or experience.
- **The eclipse:** first at minute 12, then every 8 minutes, with a 30-second warning. The sky reddens for 60 seconds and equal demon packs attack every surviving empire. Remaining demons vanish when it ends. Walls and towers should be enough for a prepared town.

## Computer empires

They follow the same rules as you, with no free resources and no sight through the fog. They gather, build, advance ages, defend when raided and attack whichever known enemy looks weakest. Their style follows the empire they play (see the empires table), and they use its unique troop and special turrets. There is one difficulty level.

## Controls

Desktop with mouse and keyboard. Click or drag to select, right-click to move, attack or gather, and move the view with the screen edge, arrow keys or minimap. Ctrl+1 to 9 saves a group, space pauses, and orders can be given while paused. Land you haven't explored is black, and explored land out of sight is dimmed. Every action has a button as well as a hotkey, and empires differ by banner symbol as well as colour.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **2D browser game (you chose this)** | Playable from a link and testable here; simpler graphics |
| 3D Unity game | Better looking; far more work and needs Unity on your computer |
| Turn-based browser game | Quickest; loses the real-time feel |

## How it gets made (my calls)

- Plain JavaScript drawn on an HTML canvas. No game engine, no added libraries, no server.
- An angled view on a 128 by 128 tile map. The map is random but fair: every start has the same nearby resources, and every keep can be reached.
- The game rules run separately from the drawing, at a fixed rate, so whole matches can be tested automatically without a screen.
- Units are drawn by code in version 1, so there are no art files to license.
- Target: smooth play on an ordinary laptop with all four empires at 80 population.

## Build order

Each step ends with something you can play and correct.

1. **Town:** map, camera, villagers, gathering, buildings.
2. **War:** soldiers, the four captains, walls, watchtowers, special turrets, unique troops, fog, all three rival empires, winning and losing. Everything is unlocked from the start until ages arrive.
3. **Conquest:** ages, forge upgrades, shipments.
4. **Darkness:** treasures, demons, eclipses, balance and final look.

Automatic tests cover gathering, costs, combat matchups, each turret and unique troop, pathfinding around walls, ages, shipments, and full computer-only matches that must finish without errors.

## Not in version 1

Multiplayer, campaign, a second hero for each race, deck building, trade routes, ships and water, saving a match, sound and music, phones and tablets, difficulty levels. Closing the tab loses the match.

## Left to the builder

Exact unit stats, experience amounts, demon pack sizes, map generation details, pathfinding method and code layout.
