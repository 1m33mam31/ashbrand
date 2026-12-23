# Ashbrand Step 2: War Implementation Plan

**Goal:** Living rivals, four selectable captains with special abilities, armies, walls, turrets, fog and conquest.

**Spec:** `docs/superpowers/specs/2026-12-23-ashbrand-design.md`. **Interfaces:** `docs/contract-war.md` (binding).

- [ ] **Rules:** combat, matchups, unique troops, captains and abilities, turrets, walls and gates, sight, elimination and victory. A failing test first for every number the design states.
- [ ] **Rivals:** four styles that gather, build, defend, raid and conquer. Tests: whole matches without the player finish with a winner and no errors.
- [ ] **Art:** four captains, all soldiers and buildings, projectiles, fire, abilities, fog.
- [ ] **Interface:** captain choice, army controls, ability button, build menu, wall dragging, alerts, victory and defeat.
- [ ] **Playtests:** fresh testers for fun and balance, looks, and bugs; then one fix round.
- [ ] **Release:** update the private page and push to GitHub.

## Review Focus
- The target dies, turns, or walks into fog while being attacked: attackers pick the next enemy or stop, never freeze.
- Golden Tongue at full population, on a ram or on a captain: refused or limited, never over the limit.
- A gate closing around someone, or a wall across an army's path: they find a way round, attack the wall, or stop.
- The captain falls while an ability is running, or while the keep falls.
- 320 units fighting at once: a tick stays under 10 ms.
