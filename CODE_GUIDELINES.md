# TicTacStrike Code Guidelines

## Overview
This document outlines code guidelines for TicTacStrike in conformance with the **Rune Framework** architecture for multiplayer game development. The guidelines enforce a strict separation of concerns between game logic and client rendering to enable reliable multiplayer synchronization using predict-rollback netcode.

**Framework Version:** Rune SDK v6.0.1  
**Build Tool:** Vite  
**Language:** TypeScript  
**Rendering:** React + Pixi.js

---

## 1. Architecture Overview

### Separation of Game Logic and Rendering

TicTacStrike is divided into two independent layers:

```
┌─────────────────────────────────────────────────────────────┐
│                      CLIENT LAYER                           │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  App.tsx (React + Pixi.js)                             │ │
│  │  - UI/Graphics Rendering                               │ │
│  │  - Event Handling & User Input                         │ │
│  │  - Animation & Sound Effects                           │ │
│  │  - onChange Callback Listener                          │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                          ↕️  (Actions & State)
┌─────────────────────────────────────────────────────────────┐
│                    SERVER LAYER (Logic)                     │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  logic.ts                                              │ │
│  │  - Game State (types: GameState, PlayerState, etc.)    │ │
│  │  - Setup Function (initialize game)                    │ │
│  │  - Actions (movePlayer, attack, etc.)                  │ │
│  │  - Validation & State Transitions                      │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

**Rationale:** This separation enables:
- Server-side validation of all actions
- Deterministic game state across all players
- Efficient bandwidth usage (actions sent, not entire state)
- Support for spectators and mid-game joining
- Replay and rollback capabilities

---

## 2. Game Logic Layer (`logic.ts`)

### 2.1 Principles

The `logic.ts` file contains **pure, deterministic code** that defines all game rules. It must adhere to these strict requirements:

| Requirement | Details |
|---|---|
| **Pure Functions** | `setup()` and all `actions` must have no side effects |
| **No External Data** | Cannot access data from outside function scope |
| **No External Modifications** | Cannot modify anything outside the function |
| **Synchronous Only** | Must execute in <10 ms per action |
| **Deterministic** | Same input always produces same output |
| **JSON Serializable** | Game state cannot contain classes, functions, or circular references |

### 2.2 Game State Structure

Define the game state in `logic.ts` with TypeScript interfaces:

```typescript
// ✅ CORRECT: Flat, JSON-serializable structure
export interface GameState {
  playerState: { [playerId: string]: PlayerState }
  unitTypes: { [playerId: string]: [UnitType, UnitType] }
  availableUnits?: UnitType[]
  treeCells: number[]
  currentPhase: "deployment" | "tactics" | "movement" | "shooting" | "heatManagement"
  currentTurn: "p1_unit1" | "p1_unit2" | "p2_unit1" | "p2_unit2"
  turnNumber: number
  playerIds: PlayerId[]
  movesLeftThisTurn: number
}

// ✅ CORRECT: Primitive and serializable types
export interface PlayerState {
  unit1: TokenState
  unit2: TokenState
}

export interface TokenState {
  position: number
  currentArmor: number
  currentHitPoints: number
  isDestroyed: boolean
  orientation: Orientation
  heatLevel: number
}
```

**Guidelines:**
- Use primitive types: `string`, `number`, `boolean`, `null`
- Use arrays and objects for collections
- ❌ **Never use:** Classes, functions, Map/Set, Date objects, circular references
- ❌ **Never use:** Methods or computed properties in state objects
- Use `readonly` for immutable type hints

### 2.3 Setup Function

Initialize the game state once at the start:

```typescript
export const setup = (params: { players: RunePlayer[] }): GameState => {
  const { players } = params
  
  return {
    playerState: players.reduce((acc, player) => {
      acc[player.playerId] = {
        unit1: { position: 0, currentArmor: 5, /* ... */ },
        unit2: { position: 1, currentArmor: 3, /* ... */ },
      }
      return acc
    }, {}),
    unitTypes: {}, // Populated based on deployment
    treeCells: [15, 26, 37], // Obstacle positions
    currentPhase: "deployment",
    currentTurn: "p1_unit1",
    turnNumber: 1,
    playerIds: players.map(p => p.playerId),
    movesLeftThisTurn: 3,
  }
}
```

**Guidelines:**
- Receives only `{ players: RunePlayer[] }` parameter
- Returns complete initial `GameState`
- Cannot access external variables or databases
- Must be deterministic given the same players

### 2.4 Actions

Actions are the only way to modify game state. Each action must:

```typescript
Rune.initLogic({
  minPlayers: 2,
  maxPlayers: 2,
  setup,
  actions: {
    
    // ✅ CORRECT: Pure, side-effect-free action
    movePlayer: (
      { unitIndex, newPosition },          // Action arguments
      { game, playerId }                   // Rune-provided context
    ) => {
      // 1. VALIDATE: Check game rules
      if (game.currentPhase !== "movement") {
        throw Rune.invalidAction()
      }
      if (game.currentTurn !== `${playerId === game.playerIds[0] ? "p1" : "p2"}_unit${unitIndex}`) {
        throw Rune.invalidAction()
      }
      if (game.movesLeftThisTurn <= 0) {
        throw Rune.invalidAction()
      }

      // 2. MUTATE: Directly modify game state
      game.playerState[playerId][`unit${unitIndex}`].position = newPosition
      game.movesLeftThisTurn -= 1

      // 3. CHECK: Determine if game ends
      const gameEnded = checkVictoryCondition(game)
      if (gameEnded) {
        Rune.gameOver()
      }

      // Action complete; state automatically synced to all clients
    },

    // ❌ WRONG: Async code
    // ❌ WRONG: Calling external APIs or databases
    // ❌ WRONG: Creating side effects (logging to external service is OK via console)
    // ❌ WRONG: Accessing window, document, or DOM

    attack: (
      { targetUnitIndex, range },
      { game, playerId }
    ) => {
      // ... validation ...
      
      const attacker = game.playerState[playerId]
      const defender = game.playerState[
        game.playerIds.find(id => id !== playerId)!
      ]
      
      // Calculate damage (must be deterministic)
      const damage = calculateDamage(attacker, defender, range)
      
      // Update state
      defender[`unit${targetUnitIndex}`].currentHitPoints -= damage
      
      // Check win condition
      if (defender.unit1.isDestroyed && defender.unit2.isDestroyed) {
        Rune.gameOver()
      }
    },
  }
})
```

**Action Structure:**
```
(parameters, { game, playerId }) => {
  1. Validate action (throw Rune.invalidAction() if invalid)
  2. Mutate game state
  3. Check win/loss conditions (call Rune.gameOver() if appropriate)
  4. Don't return anything
}
```

**Key Rules:**
- ✅ **Do:** Directly mutate `game` object
- ✅ **Do:** Use `playerId` to determine current player
- ✅ **Do:** Throw `Rune.invalidAction()` for invalid moves
- ✅ **Do:** Call `Rune.gameOver()` when game ends
- ❌ **Don't:** Return values (state is passed by reference)
- ❌ **Don't:** Use `setTimeout`, `fetch`, or async operations
- ❌ **Don't:** Access browser APIs (window, localStorage, etc.)
- ❌ **Don't:** Use random numbers directly; use seeded randomness if needed
- ❌ **Don't:** Create side effects outside of action scope

### 2.5 Restrictions & Limits

**Hard Limits:**
| Constraint | Limit |
|---|---|
| Game State Size | < 1 MB (typically 50-200 KB) |
| Action Payload | < 25 KB |
| Action Execution Time | < 10 ms |
| Actions per Player per Second | Max 10 |
| Logic File Size | < 1 MB |

**To Stay Within Limits:**
- Use efficient data structures (arrays instead of nested objects)
- Store IDs/indices instead of duplicated data
- Avoid large strings or deep nesting
- Profile action execution with `console.time()` during development

---

## 3. Client Rendering Layer (`App.tsx`)

### 3.1 Principles

The client is responsible for **all UI, graphics, animations, and user interaction**. It must:

- React to the `onChange` callback whenever state changes
- Call actions through `Rune.actions.actionName()`
- Be resilient to network latency and rollbacks
- Always rerender fully based on the current `game` state

### 3.2 Client Initialization

```typescript
import { useEffect, useState } from "react"

export function App() {
  const [game, setGame] = useState<GameState>()
  const [yourPlayerId, setYourPlayerId] = useState<PlayerId>()

  useEffect(() => {
    Rune.initClient({
      onChange: ({ game, action, event, yourPlayerId, players, previousGame }) => {
        // 1. Update game state
        setGame(game)
        setYourPlayerId(yourPlayerId)

        // 2. Trigger visual updates based on action
        if (action?.name === "movePlayer") {
          playMoveAnimation()
        }

        // 3. Play sound effects
        if (action?.name === "attack") {
          playAttackSound()
        }

        // 4. Handle stateSync (joining mid-game or reconnecting)
        if (event?.name === "stateSync" && event.isNewGame) {
          resetUIState()
          initializeGame()
        }
      },
    })
  }, [])

  if (!game || !yourPlayerId) {
    return null // Rune displays your game after first onChange
  }

  return (
    <div className="game-container">
      {/* Render game board, units, UI */}
      <GameBoard game={game} yourPlayerId={yourPlayerId} />
    </div>
  )
}
```

**onChange Parameters:**
- `game`: Current game state (read-only copy)
- `action`: The action that triggered the update (or `undefined` on init)
- `previousGame`: Previous game state for comparisons
- `yourPlayerId`: Your player ID
- `players`: Player info (display names, avatars)
- `event`: Special events like `stateSync`, `spectators`, etc.
- `rollbacks`: Number of prediction corrections

### 3.3 Handling State Sync

The `stateSync` event occurs when:
- Game starts
- You join mid-game (as player or spectator)
- Game restarts
- Client reconnects after disconnect
- Client crashes

**Handle it properly:**

```typescript
onChange: ({ game, event, yourPlayerId }) => {
  setGame(game)

  // ✅ CORRECT: Handle state sync
  if (event?.name === "stateSync") {
    if (event.isNewGame) {
      // New game started
      resetAnimations()
      clearUI()
      initializeAssets()
    } else {
      // Joined ongoing game or reconnected
      positionAllUnitsCorrectly(game)
      syncUIWithGameState(game)
    }
  }
}
```

### 3.4 Calling Actions

Dispatch actions using `Rune.actions`:

```typescript
// ✅ CORRECT: Call action with parameters
const handleCellClick = (targetUnitIndex: number, range: "short" | "medium" | "long") => {
  Rune.actions.attack({ targetUnitIndex, range })
}

// Actions are immediately executed optimistically on the client
// The server validates and broadcasts to all players
```

**Guidelines:**
- Call `Rune.actions.actionName(params)` for player input
- Do NOT call action functions directly
- Parameters must be JSON-serializable
- Keep parameters small (< 25 KB total)

### 3.5 UI Best Practices

```typescript
// ✅ DO: Render based on game state
<div>
  {game.playerState[yourPlayerId].unit1.isDestroyed ? (
    <p>Unit 1 Destroyed</p>
  ) : (
    <UnitCard unit={game.playerState[yourPlayerId].unit1} />
  )}
</div>

// ✅ DO: Use changetion to trigger animations
if (previousGame && previousGame.playerState[yourPlayerId].unit1.position !== 
    game.playerState[yourPlayerId].unit1.position) {
  animateMove(game.playerState[yourPlayerId].unit1.position)
}

// ❌ DON'T: Store game state in local component state persistently
// ❌ DON'T: Modify game state variables locally before syncing
// ❌ DON'T: Assume immediate action success; wait for onChange confirmation
```

---

## 3.6 Player Information

Access player data through the `onChange` callback and `Rune.getPlayerInfo()`:

```typescript
onChange: ({ yourPlayerId, players, allPlayerIds }) => {
  // Get current player's info
  if (yourPlayerId) {
    const playerInfo = Rune.getPlayerInfo(yourPlayerId)
    console.log(playerInfo.displayName)  // Player's name
    console.log(playerInfo.avatarUrl)    // Player's avatar image
  }

  // Get all players' info
  allPlayerIds.forEach(playerId => {
    const info = Rune.getPlayerInfo(playerId)
    // Display in UI
  })

  // Note: yourPlayerId is undefined for spectators
  const isSpectator = !yourPlayerId
}
```

**Player Info Properties:**
- `displayName: string` — Player's username
- `avatarUrl: string` — URL to player's avatar image
- `playerId: string` — Unique player identifier

**Avatar Handling:**
- Every player has a unique avatar on Rune
- Use for UI display, leaderboards, and character identification
- Provide a placeholder image while loading (download from Rune docs)
- Works seamlessly with the Rune platform

---

## 3.7 UI-Logic Synchronization and Message Accuracy

### Critical Rule: UI Messages Must Match Game Logic

**Every game mechanic implemented in `logic.ts` MUST be displayed in the UI (`App.tsx`) with an accurate message that reflects the actual game state.**

This prevents misleading messages that contradict the actual victory conditions or game mechanics.

### Pattern: Track New Game State → Display It

When adding new logic to `logic.ts`:

1. **Define new GameState fields** to track the mechanic
2. **Implement the logic** that modifies these fields
3. **Display the state in App.tsx** with accurate conditional messages
4. **Verify the message matches the actual state** being checked in logic

### Example: Assassination Victory Condition

**✅ CORRECT Implementation:**

```typescript
// logic.ts: Define assassination tracking
interface GameState {
  assassinationEnabled?: boolean
  assassinationTarget?: { playerId: PlayerId; unitIndex: 1 | 2 }
  victoryConditionsMet?: {
    assassinationTargetKilled?: boolean  // ← New victory condition
    // ... other conditions
  }
}

// logic.ts: Set assassination in confirmDeployment
const assassinationCheck = determineAssassinationTarget(allPlayerIds, game)
game.assassinationEnabled = assassinationCheck.enabled
game.assassinationTarget = assassinationCheck.target

// logic.ts: Check assassination in checkVictory (HIGHEST PRIORITY)
if (conditions.assassinationTargetKilled) {
  Rune.gameOver({ ... })  // Victory triggered
  return
}

// App.tsx: Display the assassination state with matching message
{game.victoryConditionsMet?.assassinationTargetKilled && (
  <p style={{ color: "purple" }}>
    💀 Assassination target eliminated! Victory!
  </p>
)}

// App.tsx: Include assassination in "no victory" check
{!game.victoryConditionsMet.assassinationTargetKilled &&
  !game.victoryConditionsMet.p1InCorner &&
  // ... other conditions ...
  && <p>No victory condition met...</p>
}
```

**❌ INCORRECT (What Went Wrong):**

```typescript
// ❌ Logic implemented but NOT displayed in UI
// logic.ts correctly checks assassination and triggers gameOver
// BUT App.tsx only displays messages for corner/elimination/turnLimit
// Result: Player sees "No victory condition met" even though assassination triggered gameOver

{game.victoryConditionsMet.p1InCorner && <p>Corner victory!</p>}
{game.victoryConditionsMet.p1AllDead && <p>Elimination victory!</p>}
{game.victoryConditionsMet.turnLimitReached && <p>Turn limit!</p>}
{!game.victoryConditionsMet.p1InCorner &&
  !game.victoryConditionsMet.p1AllDead &&
  !game.victoryConditionsMet.turnLimitReached && (
    <p>No victory condition met...</p>  // ❌ Wrong! Assassination not checked!
  )
}
```

### Checklist for New Game Mechanics

When implementing any new game mechanic:

- [ ] Add GameState fields to track the mechanic state
- [ ] Implement logic in appropriate action handlers
- [ ] Add victory/condition checks if applicable
- [ ] Add UI display logic in App.tsx for that state
- [ ] Add messages that accurately reflect the state
- [ ] Include the new condition in all "no victory" or "no condition" checks
- [ ] Test that UI messages match actual game behavior

This ensures the UI always provides accurate feedback to the player about what's happening in the game.

---

## 4. Game Logic Advanced Topics

### 4.1 Deterministic Code Requirements

The Rune ESLint plugin checks your code for unsafe patterns. The following are **NOT ALLOWED** in `logic.ts`:

**❌ Forbidden Patterns:**
```typescript
// Mutation outside function scope
let globalCounter = 0
actions: {
  increment: () => {
    globalCounter++  // ❌ WRONG: mutates outside scope
  }
}

// Async/await
actions: {
  fetchData: async () => {  // ❌ WRONG: async not allowed
    const data = await fetch("/api")
  }
}

// Try/catch
actions: {
  risky: () => {
    try {  // ❌ WRONG: try/catch not allowed (throw is OK)
      // ...
    } catch (e) {
      // ...
    }
  }
}

// This keyword
class GameLogic {
  update() {
    this.state = {}  // ❌ WRONG: 'this' not allowed
  }
}

// Non-deterministic built-ins
actions: {
  timestamp: () => {
    const now = Date.now()  // ❌ WRONG: non-deterministic
    const random = Math.random()  // ✅ OK: Rune makes this deterministic
  }
}

// eval
eval("some code")  // ❌ WRONG: eval not allowed

// Regular expressions (stateful)
const regex = /pattern/g  // ❌ WRONG: stateful regex
```

**✅ Correct Pattern:**
```typescript
// Pure functions with no side effects
actions: {
  move: (params, { game, playerId }) => {
    // Only read and modify the game parameter
    game.playerState[playerId].position = params.newPos
    // Return nothing
  }
}
```

**Setup ESLint Plugin:**

Add to `eslint.config.mjs`:
```javascript
import runePlugin from "rune-sdk/eslint.js"

export default [
  // other config
  ...runePlugin.configs.recommended,
]
```

### 4.2 Randomness

Rune provides deterministic random through `Math.random()`:

```typescript
// ✅ CORRECT: Use Math.random() in logic.ts
actions: {
  rollDamage: (params, { game }) => {
    // This is automatically deterministic on Rune
    const roll = Math.floor(Math.random() * 6) + 1
    game.lastDamageRoll = roll
  }
}
```

**Key Points:**
- `Math.random()` works normally in logic but is seeded deterministically
- All clients compute the same random sequences for same action order
- Prevents cheating: client can't predict other players' random values
- Never use `Date.now()`, `crypto.random()`, or other non-deterministic sources

**Shared Randomness:**

For games needing deterministic shared randomness (same for all players regardless of who acts):

```typescript
// Initialize in setup()
setup: ({ players }) => {
  return {
    boardSeed: Math.random(),  // Seeded once
    board: generateBoard(Math.random()),  // All players see same board
    // ...
  }
}

// Or use seeded state for action-based randomness
actions: {
  generateEvent: (params, { game }) => {
    // Next random depends on action order, not player
    game.nextEventRoll = Math.random()
  }
}
```

**Keep All Shared State in logic.ts:**
- All randomness affecting gameplay must be generated in `setup()` or actions
- Never generate shared random state in client code
- Initialize board layouts, deck shuffles, etc. in `setup()`

### 4.3 Persisted Data (Player Progression)

Store player data across game sessions:

```typescript
Rune.initLogic({
  persistPlayerData: true,  // Enable persistence
  setup: (allPlayerIds, { game }) => {
    // Initialize persisted data for new players
    for (const playerId of allPlayerIds) {
      game.persisted[playerId] ??= {
        sessionCount: 0,
        inventory: [],
        highScore: 0,
      }
      game.persisted[playerId].sessionCount += 1
    }
    return { /* game state */ }
  },
  playerJoined: (playerId, { game }) => {
    // Handle late joiners
    game.persisted[playerId] ??= {
      sessionCount: 1,
      inventory: [],
      highScore: 0,
    }
  },
  actions: {
    pickUpItem: ({ itemId }, { game, playerId }) => {
      game.persisted[playerId].inventory.push(
        game.map.items[itemId]
      )
    },
    useItem: ({ itemIndex }, { game, playerId }) => {
      const item = game.persisted[playerId].inventory[itemIndex]
      game.persisted[playerId].inventory[itemIndex] = undefined
      game.playerHealth[playerId] += item.healAmount
    },
  },
})
```

**Persisted Data Rules:**
- Enabled with `persistPlayerData: true`
- Store in `game.persisted[playerId]` object
- Survives game restart, player leave, and new game sessions
- Max 100 KB JSON per player
- Automatically synced across all game versions

**Backwards Compatibility:**
```typescript
// Old data might exist from previous versions
setup: (allPlayerIds, { game }) => {
  for (const playerId of allPlayerIds) {
    // Always handle undefined (new players)
    const sessionCount = game.persisted[playerId]?.sessionCount ?? 0
    game.persisted[playerId] = {
      sessionCount: sessionCount + 1,
      inventory: game.persisted[playerId]?.inventory ?? [],
      // Be defensive about old data
    }
  }
}
```

**Testing Persistence:**
- Use Dev UI (in mock testing) to view and modify `game.persisted`
- Test with old data (e.g., set player level to 99, join as new player)
- Check backwards compatibility carefully

---

## 5. File Structure

```
src/
├── logic.ts
│   ├── Type definitions (GameState, PlayerState, etc.)
│   ├── Constants (MAX_TURNS, etc.)
│   ├── setup()
│   ├── Helper functions (calculateDamage, checkVictory, etc.)
│   └── Rune.initLogic() with actions
│
├── App.tsx
│   ├── Rune.initClient() with onChange
│   ├── Game rendering components
│   ├── Event handlers & input listeners
│   └── Animation & sound management
│
├── client.tsx (entry point)
│
├── assets/
│   ├── images/
│   ├── sounds/
│   └── sprites/
│
└── styles.css
```

---

## 6. Type Safety

### 6.1 Use TypeScript Strictly

```typescript
// ✅ CORRECT: Explicit types
interface GameState {
  currentPhase: "deployment" | "tactics" | "movement" | "shooting" | "heatManagement"
  playerIds: PlayerId[]
  turnNumber: number
}

// ❌ AVOID: Any types
let gameState: any = {}
```

### 6.2 Import Rune Types

```typescript
import type { PlayerId, RuneClient } from "rune-sdk"

export interface GameState {
  playerIds: PlayerId[]
  // ...
}
```

---

## 7. Performance Optimization

### 7.1 Game Logic

- Keep actions under 10 ms execution time
- Avoid nested loops where possible
- Cache expensive computations (e.g., range calculations)
- Profile with `console.time()` and `console.timeEnd()`

```typescript
actions: {
  attack: (params, { game, playerId }) => {
    console.time("attack")
    // ... action logic ...
    console.timeEnd("attack")
  }
}
```

### 7.2 Client Rendering

- Use React memoization for expensive components
- Leverage Pixi.js batching for graphics
- Avoid re-creating event listeners in onChange
- Cache asset references

```typescript
const GameBoard = memo(({ game, yourPlayerId }: Props) => {
  return <Pixi.Container>/* rendering */</Pixi.Container>
})
```

---

## 8. Network & Synchronization

### 8.1 Predict-Rollback Netcode

The Rune framework uses predict-rollback:

1. **Client predicts:** Execute action immediately (optimistic update)
2. **Server validates:** Run action on server, broadcast to all players
3. **All clients execute:** Receive action from server and recompute state
4. **Rollback (if needed):** If client prediction was wrong, state is corrected

**Your code must support this:**
- Actions must be deterministic (same input = same output)
- Never use random values without seeding
- Never use timestamps or external data
- Client UI must be ready for state corrections

### 8.2 Minimizing Payload Size

```typescript
// ✅ GOOD: Small payload
Rune.actions.movePlayer({ unitIndex: 1, newPosition: 42 })  // ~20 bytes

// ❌ BAD: Large payload - sends entire state
Rune.actions.movePlayer({ game: entireGameState })  // Violates 25 KB limit
```

---

## 9. Common Patterns

### 9.1 Turn-Based Systems

```typescript
// Setup
currentTurn: "p1_unit1" | "p1_unit2" | "p2_unit1" | "p2_unit2",
movesLeftThisTurn: 3,

// Action example
movePlayer: ({ newPosition }, { game, playerId }) => {
  if (game.movesLeftThisTurn <= 0) throw Rune.invalidAction()
  
  // ... validate and update ...
  
  game.movesLeftThisTurn -= 1
  
  // Next turn if out of moves
  if (game.movesLeftThisTurn === 0) {
    game.currentTurn = getNextTurn(game.currentTurn)
    game.movesLeftThisTurn = 3
    game.turnNumber += 1
  }
}
```

### 9.2 Game Over & Win Conditions

Call `Rune.gameOver()` to end the game. It overlays a standardized game-over popup and handles different outcome types:

**Competitive: Winners/Losers**
```typescript
actions: {
  attack: ({ targetUnitIndex }, { game, playerId }) => {
    // ... perform attack ...

    const opponent = game.playerIds.find(id => id !== playerId)!
    const allUnitsDestroyed = 
      game.playerState[opponent].unit1.isDestroyed &&
      game.playerState[opponent].unit2.isDestroyed

    if (allUnitsDestroyed) {
      // ✅ Declare winners and losers
      Rune.gameOver({
        players: {
          [playerId]: "WON",
          [opponent]: "LOST",
        }
      })
    }
  }
}
```

**Cooperative: Everyone Wins/Loses**
```typescript
actions: {
  completeObjective: (params, { game, allPlayerIds }) => {
    if (checkObjectiveComplete(game)) {
      // ✅ All players achieve same result
      Rune.gameOver({
        everyone: "WON"  // or "LOST", "TIED"
      })
    }
  }
}
```

**Ranked: Score-Based Leaderboard**
```typescript
actions: {
  finalMove: (params, { game, allPlayerIds }) => {
    if (isGameOver(game)) {
      // ✅ Rune shows leaderboard with scores
      Rune.gameOver({
        players: {
          [allPlayerIds[0]]: 21981,  // Score for player 1
          [allPlayerIds[1]]: 8911,   // Score for player 2
          [allPlayerIds[2]]: 20109,  // Score for player 3
        }
      })
    }
  }
}
```

**Game Over Options:**
```typescript
Rune.gameOver({
  // Required: one of these
  players: { [playerId]: "WON"|"LOST"|"TIED"|score },
  everyone: "WON"|"LOST"|"TIED",

  // Optional: customize popup
  minimizePopUp: true,   // Start minimized (custom UI)
  delayPopUp: true,      // Delay showing, call Rune.showGameOverPopUp() later
})

// Show custom game-over screen (client.tsx)
if (event?.name === "stateSync" && game.isGameOver) {
  // Show custom UI
  setTimeout(() => Rune.showGameOverPopUp(), 3000)
}
```

**Popup Behavior:**
- Automatically shows for all players and spectators
- Different UI for winners/losers/ties/spectators
- `minimizePopUp: true` — Useful for custom game-over screens
- `delayPopUp: true` — For animations before showing result

### 9.3 Player Identification

```typescript
// In actions
const isCurrentPlayer = game.currentTurn.includes(playerId ? "p1" : "p2")
const isP1 = game.playerIds[0] === playerId
const unitIndex = game.currentTurn.includes("unit1") ? 1 : 2

// In client
const isYourTurn = game.currentTurn.includes(yourPlayerId ? "p1" : "p2")
```

---

## 10. Playtesting & Best Practices

### 10.1 Technical Best Practices

**Loading & Performance:**
```typescript
// ✅ DO: Use Rune's loading animation
// Delay Rune.initClient() until game fully loads
const [assetsLoaded, setAssetsLoaded] = useState(false)

useEffect(() => {
  loadLargeAssets().then(() => {
    setAssetsLoaded(true)
    // Now initialize client - Rune shows loading bar until this point
    Rune.initClient({ onChange })
  })
}, [])

// ❌ DON'T: Create your own loading screen
// ❌ DON'T: Load all assets before initializing
```

**Action Payloads:**
```typescript
// ✅ GOOD: Send player input (small payload)
Rune.actions.movePlayer({ direction: "left" })

// ❌ BAD: Send entire state or large objects
Rune.actions.movePlayer({ 
  game: entireGameState,  // Violates size limits
  playerState: { ... }    // Duplicates data
})
```

**Network & Security:**
```typescript
// ✅ OK: All game data stays in logic or persisted
// ✅ OK: Console logging for debugging

// ❌ NO: Ads, branding, or external links
// ❌ NO: Network requests (fetch, XMLHttpRequest)
// ❌ NO: External resources (CDNs, APIs)
// ❌ NO: localStorage, sessionStorage, cookies
```

**Responsive Design:**
```typescript
// ✅ CORRECT: Scale to any screen size
// Game must work from 280×653 (narrow phone) to 1280×800 (tablet)
// Gameplay area may be as small as 450px high
const ScaledGameBoard = () => {
  return (
    <div style={{
      width: "100%",
      height: "100%",
      aspectRatio: "auto",  // Adapt to available space
    }}>
      {/* Scale everything proportionally */}
    </div>
  )
}

// ❌ WRONG: Hardcoding screen dimensions
// ❌ WRONG: Assuming specific aspect ratio
```

### 10.2 Local Development Testing

**Mock Multiplayer Testing:**

Use Rune's Dev UI in local development:

```bash
npm run dev  # Starts Vite with mock Rune app
```

In the browser interface:
- Add/remove players to simulate multiplayer
- Test `stateSync` by adding players mid-game
- View and edit `game.persisted` to test persistence
- Simulate lag and disconnects
- Replay actions to verify determinism

**Testing Checklist:**
- [ ] Players joining at different times (stateSync)
- [ ] Players leaving (spectators, rejoin)
- [ ] Network lag and rollbacks
- [ ] Old persisted data (backwards compatibility)
- [ ] Actions execute in <10ms
- [ ] Game state stays <1 MB
- [ ] Randomness is seeded consistently
- [ ] Win conditions trigger correctly

### 10.3 Playtesting in Rune App

**Upload Draft:**
```bash
npm run build
npx rune upload
```

**Access in Rune:**
- Team members see draft/in-review version in app
- Others can join with a direct invite link
- Test multiplayer with real players before release
- Check actual game performance on phones

**Testing Flow:**
1. Create room in Rune app
2. Select your draft game
3. Invite team members or testers
4. Play as if it's published
5. Publish when ready

---

## 11. Deployment & Publishing

### 11.1 Rune CLI Reference

**Installation:**
```bash
npm install -g rune
# Requires Node.js 14.17+
```

**Key Commands:**

| Command | Purpose |
|---------|---------|
| `rune create [name]` | Create new example game using Vite template |
| `rune upload` | Upload game to Rune for publishing |
| `rune list` | List all your published games |
| `rune update-info` | Update title, description, preview |
| `rune update-members` | Add/remove team members |
| `rune extract-translations` | Generate translation files (en, es, pt, ru) |
| `rune logout` | Log out from CLI |
| `rune help` | Display help |

**Upload Workflow:**
```bash
cd my-game
npm run build
npm run lint         # Verify no unsafe patterns
npx rune upload      # Follow prompts to authorize and publish
```

**Linting Before Upload:**
```bash
npm run lint
```

The ESLint plugin checks for:
- Mutation outside function scope
- Async/await syntax
- Try/catch blocks
- `this` keyword
- Non-deterministic built-ins
- Regular expressions
- `eval` usage

Fix any issues before uploading.

### 11.2 Pre-Release Checklist

Before uploading, verify:

- [ ] All ESLint warnings resolved (`npm run lint`)
- [ ] TypeScript compiles (`npm run typecheck`)
- [ ] Game logic under 1 MB
- [ ] Game state typically < 200 KB
- [ ] Actions complete in < 10 ms
- [ ] No external API calls or ads
- [ ] Responsive design tested (small to large screens)
- [ ] Multiplayer tested with real players
- [ ] Win conditions trigger correctly
- [ ] Player info and avatars display
- [ ] Persisted data works across sessions
- [ ] No console errors in development

### 11.3 Version Management

**Updating Published Game:**

Team members automatically get new draft versions in the app while published version is stable for all users.

```bash
# Make changes to code
# Test in app with draft
npx rune upload  # Updates draft
# After testing, publish through Rune dashboard
```

**Persisted Data Across Versions:**
- Player data persists forever
- New versions load old player data
- Always handle undefined values for backwards compatibility

---

## 12. Development Checklists

### 12.1 Checklist for New Actions

When adding a new action, verify:

- [ ] **Validation:** Checks for illegal moves
- [ ] **Determinism:** Same inputs always produce same outputs
- [ ] **Pure:** No external API calls or side effects
- [ ] **Speed:** Executes in < 10 ms
- [ ] **State mutation:** Directly modifies `game` parameter
- [ ] **Win condition:** Calls `Rune.gameOver()` if applicable
- [ ] **Types:** Parameters are JSON-serializable
- [ ] **Client support:** `onChange` handles the action result

### 12.2 Checklist for UI Components

When building client-side components, verify:

- [ ] **Reactive:** Rerenders whenever `game` changes
- [ ] **StateSync ready:** Handles `stateSync` event properly
- [ ] **Non-blocking:** No async operations blocking render
- [ ] **Input binding:** Calls `Rune.actions.actionName()` correctly
- [ ] **Animations:** Triggered by action changes, not state alone
- [ ] **Performance:** Memoized where appropriate
- [ ] **Assets loaded:** Play sounds/show graphics without errors
- [ ] **Error handling:** Gracefully handles network issues

---

## 13. Complete Resource Links

**Core Documentation:**
- [Rune Framework Home](https://developers.rune.ai/)
- [Syncing Game State](https://developers.rune.ai/docs/how-it-works/syncing-game-state) — Predict-rollback netcode
- [Player Info](https://developers.rune.ai/docs/how-it-works/player-info) — Displays, avatars, player IDs
- [Server-Side Logic](https://developers.rune.ai/docs/how-it-works/server-side-logic) — Deterministic code requirements

**Advanced Topics:**
- [Game Over](https://developers.rune.ai/docs/advanced/game-over) — Winners, losers, scores, leaderboards
- [Randomness](https://developers.rune.ai/docs/advanced/randomness) — Deterministic random with Math.random()
- [Persisted Data](https://developers.rune.ai/docs/advanced/persisted-data) — Player progression across sessions
- [Joining & Leaving](https://developers.rune.ai/docs/advanced/joining-leaving) — Dynamic player management

**Development & Publishing:**
- [CLI Reference](https://developers.rune.ai/docs/publishing/cli) — Rune commands and upload process
- [Testing in App](https://developers.rune.ai/docs/playtesting/testing-in-app) — Multiplayer testing workflow
- [Best Practices (Technical)](https://developers.rune.ai/docs/playtesting/best-practices-technical) — Performance and optimization
- [Simulating Multiplayer](https://developers.rune.ai/docs/playtesting/simulating-multiplayer) — Dev UI testing

**Examples & Community:**
- [Supported Games](https://developers.rune.ai/docs/how-it-works/supported-games) — Game list for inspiration
- [GitHub Examples](https://github.com/rune/rune) — Open-source example games
- [Discord Community](https://discord.gg/rune-ai) — Developer support

---

## Version History

| Date | Version | Changes |
|---|---|---|
| 2026-05-04 | 2.0 | Integrated additional Rune docs: Player Info, Server-Side Logic, Testing in App, Best Practices, CLI, Game Over, Randomness, Persisted Data |
| 2026-05-04 | 1.0 | Initial guidelines document from Syncing Game State foundation |

**Last Updated:** May 4, 2026  
**Author:** Development Team  
**Project:** TicTacStrike v0.0.0
