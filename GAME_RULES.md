# TicTacStrike Game Rules & Phase Sequence

## Overview

**TicTacStrike** is a 2-player turn-based tactical combat game featuring MechWarrior units battling on a 10×15 grid (150 cells). Players deploy combat units, navigate a battlefield with obstacles, and compete to achieve victory through different conditions or eliminate opposing forces.

**Max Turns:** 12 turns per game session

---

## 1. Game Board

### Dimensions
- **Grid Size:** 10 columns × 15 rows = 150 cells
- **Cell Layout:**
  - Cell 0 = Top-left corner
  - Cell 99 = Bottom-right corner
  - Cells indexed 0-149 (left-to-right, top-to-bottom)

### Player Starting Positions

| Player | Starting Corner | Cell Positions | Orientation |
|--------|-----------------|---|---|
| Player 1 (P1) | Top-left | 0, 1, 10, 11 | Facing South (bottom) |
| Player 2 (P2) | Bottom-right | 138, 139, 148, 149 | Facing North (top) |

### Board Features

**Obstacles:**
- **Trees:** Approximately 15% of the board (randomly generated)
- Tree cells cost 2 movement points to traverse (vs. 1 for normal cells)
- Trees provide cover (+1 to opponent evasion when targeted)

**Victory Zones (Objective Corners):**
- **Player 1 Victory Zone:** Bottom-right corner (cells 138, 139, 148, 149)
- **Player 2 Victory Zone:** Top-left corner (cells 0, 1, 10, 11)

---

## 2. Unit System

### Unit Types

| Unit | Size | Armor | HP | Speed | Weapons | Role | Special | Tactical Value |
|------|------|-------|----|----|---------|------|---------|---|
| **Locust LCT-3M** | 1 | 2 | 2 | 5 | S:2, M:1, L:0 | Scout | AMS, CASE | 20 |
| **Wasp WSP-3W** | 1 | 1 | 2 | 4 | S:2, M:0, L:0 | Scout | ENE | 10 |
| **Pouncer Prime** | 2 | 4 | 2 | 3 | S:3, M:3, L:3 | Sniper | ENE, OMNI, OVL | 31 |
| **Archer ARC-5R** | 3 | 6 | 6 | 2 | S:3, M:3, L:3 | Missile Boat | CASE, IF1, OVL | 37 |
| **Black Hawk (Nova) Prime** | 2 | 5 | 3 | 2 | S:5, M:5, L:0 | Skirmisher | ENE, OMNI | 41 |

**Legend:**
- **S:N** = Short-range weapon damage
- **M:N** = Medium-range weapon damage
- **L:N** = Long-range weapon damage
- **Special:** Abilities (OVL = Overheat capable, etc.)

### Starting Roster

**Player 1:** 2×Locust LCT-3M  
**Player 2:** 1×Locust LCT-3M + 1×Wasp WSP-3W

Each player controls exactly **2 units** for the entire game.

---

## 3. Game Phase Sequence

The game progresses through **7 mandatory phases** per turn cycle:

```
DEPLOYMENT → TACTICS → MOVEMENT → SHOOTING → SHOOTING_CONFIRM → HEAT_MANAGEMENT → VICTORY_CHECK
```

### Phase 1: Deployment (Once per Game)

**Duration:** Initial setup, occurs only once  
**Players:** Both players participate simultaneously

**Process:**
1. Each player selects 2 units from available roster
2. Players confirm their roster selection
3. Once both players confirm, units are placed in their starting corner (4 possible positions each)
4. Units maintain orientation toward opponent territory

**Rules:**
- Each player must select exactly 2 units
- Units cannot be changed after confirmation
- Starting placement is randomized within the corner area
- Transition to Tactics phase once both players confirm

---

### Phase 2: Tactics (Once per Turn Cycle)

**Duration:** Quick determination  
**Players:** Both players roll simultaneously

**Process:**
1. Each player rolls 2D6 (dice sum ranges 2-12)
2. Higher roll wins the tactics phase
3. **Tactics Winner** plays second (shoots second) during this turn
4. **Tactics Loser** plays first (shoots first) during this turn

**Rules:**
- Rerolls occur if players tie (roll again until decisive)
- Tactic phase result determines shot order in the shooting phase
- Transition to Movement phase immediately after winner is determined

**Example:**
- P1 rolls: 8
- P2 rolls: 11
- P2 wins tactics (will shoot second)
- P1 moves first and shoots first

---

### Phase 3: Movement

**Duration:** Each unit gets a turn  
**Players:** Alternating, based on tactics loser starting first

**Movement Sequence:**
1. P1_Unit1 → P2_Unit1 → P1_Unit2 → P2_Unit2

**Unit Turn Rules:**
- Active unit can move up to **Speed** cells (max 5 moves for fastest unit)
- **Movement Costs:**
  - Normal cell: 1 movement point
  - Tree cell: 2 movement points
  - Cannot move while destroyed
  - Cannot move onto cells occupied by other units (collision)

**Adjacent Movement Only:**
- Units can only move to adjacent cells (up, down, left, right)
- **Diagonal movement:** Only allowed for units with `canMoveDiagonally` trait
  - **Units that can move diagonally:** Wasp, Pouncer Prime, Black Hawk
  - **Units that cannot:** Locust LCT-3M, Archer ARC-5R

**Orientation:**
- Unit orientation automatically updates based on movement direction
- 8-point compass: top, topright, right, bottomright, bottom, bottomleft, left, topleft

**End Turn Action:**
- Player can choose to end turn early (even if moves remain)
- Once ended, that unit does not move again this phase
- Move to next unit in sequence

**Transition:**
- Movement phase ends when all non-destroyed units have had a turn
- Phase transitions to Shooting

---

### Phase 4: Shooting

**Duration:** Each unit gets one shot  
**Players:** Alternating, based on tactics loser shooting first

**Shooting Sequence:**
1. P1_Unit1 (if not destroyed) → P2_Unit1 (if not destroyed) → P1_Unit2 (if not destroyed) → P2_Unit2 (if not destroyed)

**Shooting Rules:**

**Target Selection:**
- Must be alive enemy unit (HP > 0)
- Must be in range (1-8 cells away)
- Cannot target units in shooter's rear arc

**Rear Arc Exclusion:**
- Defined as 3-cell-wide cone behind the shooting unit's facing direction
- Includes center and one cell outward on each flank
- Ignores rear-arc targets automatically

**Range Classification:**
- **Short Range:** 1-2 cells
- **Medium Range:** 3-5 cells
- **Long Range:** 6-8 cells
- **Out of Range:** 9+ cells (cannot shoot)

**Damage Calculation:**

1. **Base Damage** = weapon damage for range bracket
   - Example: Pouncer Prime at short range = 3 damage dice

2. **Heat Penalty:** Each heat level adds +1 to target's evasion
   - Makes shooting harder at higher heat levels

3. **Pilot Die Roll:** 1D6 vs. target evasion
   - Each damage die rolls 1D6
   - Combined (Pilot Die + Damage Die) must meet or exceed **Shot Difficulty**

**Shot Difficulty Calculation:**
```
Shot Difficulty = Target Evasion 
                  + Range Modifier 
                  + Cover Modifier 
                  + Pilot Modifier 
                  + Heat Penalty
```

**Modifiers:**
- **Range Modifier:** Short=+1, Medium=+2, Long=+4
- **Cover Modifier:** +1 if target in tree cell, 0 otherwise
- **Pilot Modifier:** Based on attacker's pilot skill
  - Recruit: +5
  - Regular: +4
  - Veteran: +3
  - Elite: +2
  - Hero: +1
- **Heat Penalty:** +1 per heat point accumulated

**Critical Hits:**
- When Pilot Die + Damage Die = 12 (natural roll: pilot 6 + die 6)
- Critical hits deal **2× damage** (counts as 2 hits instead of 1)

**Damage Application:**
1. Calculate total hits (damage dice that met/exceeded difficulty)
2. Apply to **Armor first:**
   - Each hit reduces armor by 1
   - Armor minimum is 0
3. Apply **remaining damage to HP:**
   - Each hit reduces HP by 1
   - HP minimum is 0 (unit destroyed at this point)

**Combat Example:**
```
Pouncer Prime (Evasion: 2, Short weapon: 3) shoots Locust (Evasion: 3)
Range: 2 cells (short range)
Attacker heat: 0
Target in tree: No

Shot Difficulty = 3 (evasion) + 1 (range) + 0 (no cover) + 4 (regular pilot) + 0 (heat) = 8

Pouncer rolls 3 damage dice:
  - Pilot die: 4
  - Die 1: 5 → 4+5=9 ≥ 8 ✓ HIT
  - Die 2: 2 → 4+2=6 < 8 ✗ MISS
  - Die 3: 6 → 4+6=10 ≥ 8 ✓ HIT

Total Hits: 2
Locust Armor: 2 → 2-2 = 0 (armor destroyed)
Locust HP: 2 → 2-0 = 2 (no HP damage this shot)
```

**Overheat Mechanic:**
- Units can choose to use **Overheat points** to boost damage
- Each overheat point adds +1 damage dice (if allowed by range)
- Overheat only usable at short/medium range, OR long range if unit has **OVL** special
- Each overheat used increases unit's heat level by that amount
- Heat penalty applies to **next turn's shots**

**Cooldown Option:**
- Instead of shooting, unit can choose to **cool down**
- Resets heat level to 0 for next phase
- Unit takes no additional damage from heat this phase

**Shooting Phase Actions:**
1. Select target (or skip to cool down)
2. Choose overheat amount (0 or more, up to unit's overheat capacity)
3. Roll for hit
4. Apply damage
5. Advance to next unit in shoot order

**Transition:**
- After all units have shot once, move to Shooting Phase Confirmation

---

### Phase 5: Shooting Phase Confirmation

**Duration:** Momentary  
**Players:** Both must confirm completion

**Process:**
1. Both players must acknowledge completion
2. Once both confirm, destroyed units are marked
3. Check if any units hit HP ≤ 0 → mark as destroyed
4. Transition to Heat Management

---

### Phase 6: Heat Management

**Duration:** Automatic heat processing  
**Players:** Both must acknowledge

**Heat Application:**
1. For each unit that used overheat this turn:
   - If heat level ≤ 4: Mark heat on unit (displays for reference)
   - If heat level > 4: **Critical Heat Damage!**
     - Unit takes (excess heat) HP damage
     - Heat capped at 4
     - Example: Unit with overheat=2 takes heat to level 6 → takes 2 HP damage, heat reset to 4

2. For each unit that cooled down:
   - Heat level reset to 0
   - Marked as ready for next turn

**Heat Persistence:**
- Heat level carries over to next turn
- Each heat point adds +1 to shot difficulty next turn
- Cooldown can be used any time shooting unit acts to eliminate heat penalty

**Messages:**
- Game displays heat application messages for both players
- Both players must confirm before advancing

**Transition:**
- After both confirm, move to Victory Check

---

### Phase 7: Victory Check

**Duration:** Determine if win conditions are met  
**Players:** Both participate in check

**Victory Conditions (Checked in Priority Order):**

**1. Assassination Victory (Highest Priority)**
- **Triggered at:** End of Deployment Phase if roster power differential > 30%
- **Condition:** If one player's roster has total tactical value >30% higher than opponent's roster
  - Example: Player 1 roster = 100 points, Player 2 roster = 60 points → (100-60)/60 = 66.7% > 30% ✓
- **Target Selection:** The unit with highest tactical value in the more powerful roster becomes assassination target
- **Victory:** Opponent wins immediately if assassination target unit is destroyed
- **Highest Priority:** Supercedes corner and elimination victories

**2. Corner Reach Victory**
- **Player 1 Wins if:** Any P1 unit occupies bottom-right corner cells (138, 139, 148, 149)
- **Player 2 Wins if:** Any P2 unit occupies top-left corner cells (0, 1, 10, 11)

**3. Elimination Victory**
- **Player 1 Wins if:** Both P2 units destroyed (all HP ≤ 0)
- **Player 2 Wins if:** Both P1 units destroyed (all HP ≤ 0)

**4. Turn Limit (Lowest Priority)**
- **Tie if:** Turn count reaches MAX_TURNS (12)
- Both players level the field after 12 turns

**Victory Check Process:**
1. Check assassination target destruction → game over if assassination enabled and target destroyed
2. Check corner reach → game over if met
3. Check unit destruction → game over if met
4. Check turn limit → game over if met
5. No victory → advance turnNumber, reset phase to Tactics, begin new cycle

**Rune Game Over Call:**
```typescript
// Corner victory
Rune.gameOver({
  players: {
    [winner]: "WON",
    [loser]: "LOST"
  }
})

// Turn limit tie
Rune.gameOver({
  players: {
    [player1]: "TIE",
    [player2]: "TIE"
  }
})
```

---

## 4. Combat Resolution (Detailed)

### Distance Calculation

**Chebyshev Distance (Chessboard Distance):**
```
distance = max(|row₁ - row₂|, |col₁ - col₂|)
```

This means a unit can move 8 cells away in any direction (including diagonals).

### Pilot Die Mechanics

**Rolling Order:**
1. Roll 1D6 for pilot (same pilot die applies to all damage dice)
2. For each damage die (count = base damage):
   - Roll 1D6
   - Compare combined (Pilot + Damage) to Shot Difficulty
   - Log hits and critical hits

**Why Pilot Die?**
- Better pilots (lower skill modifier) can split damage better
- All damage dice use the same pilot roll (makes skilled pilots more consistent)

### Rear Arc Targeting

**Calculation:**
1. Determine shooter direction relative to target
2. Calculate target's rear arc (180° arc behind the unit)
3. Rear arc spans 3 cells:
   - Center of rear (opposite of facing direction)
   - One cell to each flank
4. Targets in rear arc cannot be selected

**Example:**
- Pouncer unit facing "bottom" (orientation)
- Rear arc = top, topleft, topright (3-cell cone pointing north)
- Any enemy unit in those relative positions cannot be targeted

### Rear Arc Damage Bonus

**When Applicable:**
- Shooter is in **target's rear arc** (not shooter's rear arc)
- Shooter is behind the target based on target's orientation

**Bonus:**
- +1 damage (rear bonus)
- Applied before damage dice are rolled

---

## 5. Unit Attributes

### Key Attributes

| Attribute | Effect | Range |
|-----------|--------|-------|
| **Speed** | Movement points per turn | 2-5 |
| **Armor** | Absorbs damage before HP | 1-6 |
| **Hit Points** | Health; destroyed at ≤0 | 2-6 |
| **Evasion** | Adds to shot difficulty | 1-3 |
| **Size** | Movement obstacle detection | 1-3 |
| **Overheat** | Max heat usable per shot | 0-4 |
| **Weapons** | Damage at three ranges | S/M/L: 0-5 |

### Pilot Skill Levels

Affects shooting difficulty modifier:
- **Recruit:** +5 (hardest to hit with)
- **Regular:** +4
- **Veteran:** +3
- **Elite:** +2
- **Hero:** +1 (easiest difficulty)

### Special Traits

| Trait | Effect |
|-------|--------|
| **OVL** | Can use overheat at long range |
| **OMNI** | Omnidirectional weapon (theoretical—for future mechanics) |
| **ENE** | Extra maneuverability (diagonal movement capable) |
| **CASE** | Structural reinforcement (specific to unit lore) |
| **IF1** | Infrastructure improved (specific to unit lore) |
| **AMS** | Anti-missile system (specific to unit lore) |

---

## 6. Turn Cycle Summary

**One Complete Turn = 7 Phases:**

```
Turn N:
├─ Phase 1: Deployment [ONLY IN TURN 1]
├─ Phase 2: Tactics (roll for initiative)
├─ Phase 3: Movement (all 4 units move)
├─ Phase 4: Shooting (all 4 units shoot)
├─ Phase 5: Shooting Confirmation (verify destroyed units)
├─ Phase 6: Heat Management (apply overheat penalties)
└─ Phase 7: Victory Check
   ├─ If Victory: Rune.gameOver()
   └─ If No Victory: Return to Phase 2 (next turn)
```

---

## 7. Victory Paths

### Path 1: Assassination (INSTANT)
**Objective:** Destroy the designated high-value target unit

- **Trigger:** At deployment end, if one roster is >30% more powerful than opponent's roster
- **Target:** Highest tactical value unit of the stronger roster
- **Example:** Archer (value 37) + Black Hawk (value 41) vs Locust (value 20) + Locust (value 20)
  - Strong roster: 37 + 41 = 78 points
  - Weak roster: 20 + 20 = 40 points
  - Disparity: (78-40)/40 = 95% > 30% ✓ → Assassination enabled
  - Target: Black Hawk (41 > 37)
- **Reward:** Opponent wins immediately if target destroyed
- **Strategy:** Try to keep assassination target away from combat, or focus all firepower if you're the underdog

### Path 2: Corner Capture (FASTEST)
**Objective:** Reach opponent's corner with any unit

- **Easiest for:** Scout units (Locust, Wasp) with high speed
- **Risk:** Traveling exposed across battlefield
- **Reward:** Guaranteed win if any unit reaches corner (unless assassination target destruction happens first)

### Path 3: Combat Elimination (TACTICAL)
**Objective:** Destroy both opponent units

- **Requires:** Consistent shooting accuracy
- **Challenge:** Armor soak and evasion mechanics
- **Reward:** Guarantees victory (third in priority after assassination and corner)

### Path 4: Turn Limit (DEFAULT)
**Objective:** Survive 12 turns without victory

- **Occurs if:** Neither assassination, corner, nor elimination achieved
- **Result:** Automatic tie
- **Strategy:** Defensive positioning, damage mitigation

---

## 8. Game State

### Key State Variables

- `currentPhase` — Current game phase
- `turnNumber` — Turn count (1-12, ends at 12)
- `currentTurn` — Active unit (p1_unit1, p2_unit1, p1_unit2, p2_unit2)
- `movesLeftThisTurn` — Movement points remaining for active unit
- `tacticWinner` — Player who won tactics roll
- `tacticPhaseRolls` — 2D6 results for each player
- `unitsThatHaveMovedThisPhase` — Tracked units during movement
- `currentShootingUnit` — Currently active shooter
- `shootOrder` — Sequence of units to shoot this phase
- `lastCombatMessage` — Result of last combat action
- `heatManagementMessages` — All heat changes this turn
- `victoryConditionsMet` — Truth values for all victory conditions
- `treeCells` — Array of cell indices with obstacles
- `playerState` — Unit positions, armor, HP, heat, orientation

---

## 9. Rules Reference

### Collision Rules
- Units block each other
- Cannot move to occupied cells
- Cannot occupy same cell as another unit

### Destruction Rules
- Unit is destroyed when HP ≤ 0
- Destroyed units are marked at end of Shooting Phase
- Destroyed units cannot move or shoot

### Armor Rules
- Reduces damage before HP
- Minimum: 0 (fully stripped away)
- Does NOT regenerate (permanent in a turn)

### Heat Rules
- Increases with each overheat used
- Adds to shot difficulty next turn
- Can be reset by cooldown action
- Max useful heat: 4 (overflow = damage)

### Orientation Rules
- Auto-updates on movement
- Determines rear arc
- Affects targeting options

### Time Rules
- Only 12 turns maximum
- After 12 turns → automatic tie
- No extensions

---

## 10. Example Turn Play-Through

**Turn 3 of a game:**

**Phase 1: Tactics**
- P1 rolls: 2D6 = 7
- P2 rolls: 2D6 = 9
- P2 wins (will shoot second)
- P1 moves/shoots first

**Phase 2: Movement**
1. P1_Unit1 moves 4 cells forward (has 5 speed)
2. P2_Unit1 moves 3 cells forward (has 4 speed)
3. P1_Unit2 moves 2 cells to flank (has 5 speed)
4. P2_Unit2 can't move (destroyed last turn)

**Phase 3: Shooting**
1. P1_Unit1 shoots P2_Unit1 (range 5, medium):
   - Selects overheat=1
   - Pilot roll: 4, Damage dice: [3,4,5]
   - Shot difficulty = 15
   - Hits: 1 (only the 5 combo meets it)
   - Locust armor: 2→1 (reduces by 1)
   - Heat increases: 0→1

2. P2_Unit1 shoots P1_Unit1 (range 5, medium):
   - No overheat
   - Pilot roll: 2, Damage dice: [1,6]
   - Shot difficulty = 16
   - Hits: 0 (both combos miss)

(Other units shoot similarly...)

**Phase 4: Shooting Confirmation**
- Both players confirm shooting complete
- Check destroyed units: None this phase
- Move to heat management

**Phase 5: Heat Management**
- P1_Unit1: Heat 1 (shows warning next turn)
- P2_Unit1: Heat 0 (used cooldown)
- Display messages

**Phase 6: Victory Check**
- P1 has no units in P2 corner ✗
- P2 has no units in P1 corner ✗
- No units destroyed ✗
- Turn 3 of 12 ✗
- **Result:** Game continues → turn 4

---

## Appendix: Cell Reference

**Special Cells:**
```
Player 1 Starting Zone (Top-Left):
  0   1
  10  11

Player 2 Starting Zone (Bottom-Right):
  138 139
  148 149

Board Corners:
  0        9
  140      149
```

**Distance Examples (from cell 74 center of board):**
- Cell 75 (right): distance 1
- Cell 83 (1 down, 3 right): distance max(1,3) = 3
- Cell 99 (bottom-right): distance 5
- Cell 0 (top-left): distance 7

---

## Version History

| Date | Version | Changes |
|---|---|---|
| 2026-05-04 | 1.0 | Complete game rules from logic implementation |

**Last Updated:** May 4, 2026  
**Project:** TicTacStrike v0.0.0  
**Based on:** Rune SDK v6.0.1
