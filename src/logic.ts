import type { PlayerId, RuneClient } from "rune-sdk"

export const MAX_TURNS = 12

export interface UnitAttributes {
  name: string
  size: number
  evasion: number
  speed: number
  armor: number
  hitPoints: number
  canMoveDiagonally: boolean
  weaponShort: number
  weaponMedium: number
  weaponLong: number
  pilot: "Recruit" | "Regular" | "Veteran" | "Elite" | "Hero"
  tacticalValue: number
  special: string[]
  role:
    | "scout"
    | "sniper"
    | "skirmisher"
    | "brawler"
    | "juggernaut"
    | "missile boat"
  overheat: number
  shootProfile: "laser" | "lrm" | "ppc" | "ac5"
}

export type Orientation =
  | "top"
  | "topright"
  | "right"
  | "bottomright"
  | "bottom"
  | "bottomleft"
  | "left"
  | "topleft"

export interface TokenState {
  position: number
  currentArmor: number
  currentHitPoints: number
  isDestroyed: boolean
  orientation: Orientation
  recentHit?: "armor" | "hp"
  heatLevel: number
  coolingDown?: boolean
}

export interface PlayerState {
  unit1: TokenState
  unit2: TokenState
}

export interface UnitType {
  name: string
  attributes: UnitAttributes
}

export interface CombatMessage {
  attacker: string
  attackerUnitIndex: 1 | 2
  target: string
  targetUnitIndex: 1 | 2
  range: "short" | "medium" | "long"
  pilotDie: number
  shotDifficulty: number
  damageDiceRolls: number[]
  criticalHits: number[]
  totalDamage: number
  armorDamage: number
  hpDamage: number
  damageRating: number
  evasion: number
  rangeModifier: number
  coverModifier: number
  pilotModifier: number
  rearBonus: number
  heatPenalty: number
  overheatUsed: number
  baseRange: "short" | "medium" | "long"
}

export interface GameState {
  playerState: { [playerId: string]: PlayerState }
  unitTypes: { [playerId: string]: [UnitType, UnitType] } // unit1 and unit2 types for each player
  availableUnits?: UnitType[] // available unit types for deployment selection
  treeCells: number[]
  rockFormations: number[] // cells occupied by rocks (impassable, block line of sight)
  currentPhase:
    | "deployment"
    | "tactics"
    | "movement"
    | "shooting"
    | "shootingPhaseConfirm"
    | "heatManagement"
    | "victoryCheck"
  currentTurn: "p1_unit1" | "p1_unit2" | "p2_unit1" | "p2_unit2"
  turnNumber: number
  playerIds: PlayerId[]
  movesLeftThisTurn: number
  lastCombatMessage: CombatMessage | null
  unitsThatHaveMovedThisPhase?: (
    | "p1_unit1"
    | "p1_unit2"
    | "p2_unit1"
    | "p2_unit2"
  )[] // tracks which units have moved in current movement phase
  tacticPhaseRolls?: { [playerId: string]: number } // 2D6 rolls during tactic phase
  tacticWinner?: PlayerId // who won the tactic phase
  tacticResultMessage?: string // message showing tactic winner and who starts
  currentShootingUnit?: string // "p1_unit1" | "p1_unit2" | "p2_unit1" | "p2_unit2"
  shootOrder?: ("p1_unit1" | "p2_unit1" | "p1_unit2" | "p2_unit2")[] // units that will shoot this phase, determined at phase start
  availableTargets?: Array<{
    unitKey: string // "p1_unit1" | "p1_unit2" | "p2_unit1" | "p2_unit2"
    distance: number
    unitName: string
  }>
  victoryConditionsMet?: {
    p1InCorner: boolean
    p2InCorner: boolean
    p1AllDead: boolean
    p2AllDead: boolean
    turnLimitReached: boolean
    assassinationTargetKilled?: boolean
  }
  victoryCheckConfirmed?: { [playerId: string]: boolean }
  assassinationEnabled?: boolean // assassination victory condition active
  assassinationTarget?: { playerId: PlayerId; unitIndex: 1 | 2 } // target unit for assassination
  deploymentRoster?: { [playerId: string]: string[] } // array of unit type names selected by each player
  deploymentConfirmed?: { [playerId: string]: boolean }
  heatManagementMessages?: string[] // messages from heat management process
  shootingPhaseComplete?: boolean // flag when all shooting done
  shootingPhaseConfirmed?: { [playerId: string]: boolean } // track confirmations for shooting phase
  heatManagementConfirmed?: { [playerId: string]: boolean } // track confirmations for heat management phase
}

type GameActions = {
  addUnitToRoster: (unitTypeName: string) => void
  removeUnitFromRoster: (index: number) => void
  confirmDeployment: () => void
  rollTactics: (roll: number) => void
  movePlayer: (cellIndex: number) => void
  endTurn: () => void
  shootTarget: (params: { targetUnitKey?: string; overheat?: number }) => void
  cooldown: () => void
  continueShooting: () => void
  continueHeatManagement: () => void
  checkVictory: () => void
}

declare global {
  const Rune: RuneClient<GameState, GameActions>
}

function getAdjacentCells(
  cellIndex: number,
  canMoveDiagonally: boolean = false
): number[] {
  const gridCols = 10
  const gridRows = 15
  const row = Math.floor(cellIndex / gridCols)
  const col = cellIndex % gridCols
  const adjacent = []

  // Up
  if (row > 0) adjacent.push(cellIndex - gridCols)
  // Down
  if (row < gridRows - 1) adjacent.push(cellIndex + gridCols)
  // Left
  if (col > 0) adjacent.push(cellIndex - 1)
  // Right
  if (col < gridCols - 1) adjacent.push(cellIndex + 1)

  // Diagonal moves if allowed
  if (canMoveDiagonally) {
    // Up-left
    if (row > 0 && col > 0) adjacent.push(cellIndex - gridCols - 1)
    // Up-right
    if (row > 0 && col < gridCols - 1) adjacent.push(cellIndex - gridCols + 1)
    // Down-left
    if (row < gridRows - 1 && col > 0) adjacent.push(cellIndex + gridCols - 1)
    // Down-right
    if (row < gridRows - 1 && col < gridCols - 1)
      adjacent.push(cellIndex + gridCols + 1)
  }

  return adjacent
}

function getDistance(fromIndex: number, toIndex: number): number {
  const gridCols = 10
  const fromRow = Math.floor(fromIndex / gridCols)
  const fromCol = fromIndex % gridCols
  const toRow = Math.floor(toIndex / gridCols)
  const toCol = toIndex % gridCols

  // Chebyshev distance (max of horizontal and vertical distance)
  return Math.max(Math.abs(fromRow - toRow), Math.abs(fromCol - toCol))
}

function calculateDamage(
  distance: number,
  weaponShort: number,
  weaponMedium: number,
  weaponLong: number
): number {
  if (distance >= 1 && distance <= 2) {
    return weaponShort
  } else if (distance >= 3 && distance <= 5) {
    return weaponMedium
  } else if (distance >= 6 && distance <= 8) {
    return weaponLong
  }
  return 0
}

function getRangeModifier(distance: number): number {
  if (distance >= 1 && distance <= 2) {
    return 1
  } else if (distance >= 3 && distance <= 5) {
    return 2
  } else if (distance >= 6 && distance <= 8) {
    return 4
  }
  return 0
}

function generateTreeCells(
  gridCols: number,
  excludePositions: number[],
  gridRows: number
): number[] {
  const treeCells: number[] = []
  const totalCells = gridCols * gridRows
  const treeCount = Math.floor(totalCells * 0.15) // 15% of cells are trees
  const usedCells = new Set(excludePositions)

  while (treeCells.length < treeCount) {
    const randomCell = Math.floor(Math.random() * totalCells)
    if (!usedCells.has(randomCell)) {
      treeCells.push(randomCell)
      usedCells.add(randomCell)
    }
  }

  return treeCells
}

function generateRockFormations(
  gridCols: number,
  gridRows: number,
  excludePositions: number[],
  treeCells: number[]
): number[] {
  const rockFormations: number[] = []
  const usedCells = new Set([...excludePositions, ...treeCells])

  const maxRocks = Math.floor(gridCols * gridRows * 0.08) // ~8% of board
  const rockCount = Math.floor(maxRocks / 2.5) // Average 2-3 rocks per formation

  for (let i = 0; i < rockCount; i++) {
    const isHorizontal = Math.random() > 0.5
    const maxLength = 4
    const length = Math.floor(Math.random() * (maxLength - 1)) + 2 // 2-4 cells
    const formationType = length === 4 && Math.random() > 0.5 ? "block" : "line"

    let formation: number[] = []
    let attempts = 0
    const maxAttempts = 20

    // Try to find valid placement
    while (formation.length === 0 && attempts < maxAttempts) {
      const randomCell = Math.floor(Math.random() * (gridCols * gridRows))
      const row = Math.floor(randomCell / gridCols)
      const col = randomCell % gridCols

      formation = []
      if (formationType === "block" && length === 4) {
        // 2×2 block
        const blockCells = [
          randomCell,
          randomCell + 1,
          randomCell + gridCols,
          randomCell + gridCols + 1,
        ]
        // Check if valid 2×2 block (not wrapping rows, all within grid)
        if (
          col < gridCols - 1 &&
          row < gridRows - 1 &&
          !blockCells.some((c) => usedCells.has(c))
        ) {
          formation = blockCells
        }
      } else {
        // Line formation
        let current = randomCell
        for (let j = 0; j < length; j++) {
          if (usedCells.has(current)) break
          formation.push(current)

          if (isHorizontal) {
            const nextCol = (current % gridCols) + 1
            if (nextCol >= gridCols || nextCol === 0) break // Don't wrap rows
            current = current + 1
          } else {
            current = current + gridCols
            if (current >= gridCols * gridRows) break // Out of bounds
          }
        }
      }

      if (formation.length > 0) {
        formation.forEach((cell) => {
          rockFormations.push(cell)
          usedCells.add(cell)
        })
      }

      attempts++
    }
  }

  return rockFormations
}

function isLineOfSightBlocked(
  fromCell: number,
  toCell: number,
  rockFormations: number[],
  gridCols: number
): boolean {
  const rockSet = new Set(rockFormations)

  // Bresenham's line algorithm to check all cells between shooter and target
  const fromRow = Math.floor(fromCell / gridCols)
  const fromCol = fromCell % gridCols
  const toRow = Math.floor(toCell / gridCols)
  const toCol = toCell % gridCols

  const dx = Math.abs(toCol - fromCol)
  const dy = Math.abs(toRow - fromRow)
  const sx = fromCol < toCol ? 1 : -1
  const sy = fromRow < toRow ? 1 : -1

  let err = dx - dy
  let x = fromCol
  let y = fromRow

  while (true) {
    const currentCell = y * gridCols + x

    // Skip origin and destination cells
    if (currentCell !== fromCell && currentCell !== toCell) {
      if (rockSet.has(currentCell)) {
        return true // Line of sight blocked
      }
    }

    if (x === toCol && y === toRow) break

    const err2 = 2 * err
    if (err2 > -dy) {
      err -= dy
      x += sx
    }
    if (err2 < dx) {
      err += dx
      y += sy
    }
  }

  return false // Line of sight clear
}

function determineAssassinationTarget(
  allPlayerIds: PlayerId[],
  game: GameState
): { enabled: boolean; target?: { playerId: PlayerId; unitIndex: 1 | 2 } } {
  // Calculate tactical values for each player
  const p1TacticalValue =
    game.unitTypes[allPlayerIds[0]][0].attributes.tacticalValue +
    game.unitTypes[allPlayerIds[0]][1].attributes.tacticalValue
  const p2TacticalValue =
    game.unitTypes[allPlayerIds[1]][0].attributes.tacticalValue +
    game.unitTypes[allPlayerIds[1]][1].attributes.tacticalValue

  const stronger = Math.max(p1TacticalValue, p2TacticalValue)
  const weaker = Math.min(p1TacticalValue, p2TacticalValue)

  // Check if difference is > 30%
  if ((stronger - weaker) / weaker > 0.3) {
    // Find which player has the stronger roster
    const strongerPlayerId =
      p1TacticalValue > p2TacticalValue ? allPlayerIds[0] : allPlayerIds[1]

    // Get the stronger unit of the stronger player
    const unit0Value =
      game.unitTypes[strongerPlayerId][0].attributes.tacticalValue
    const unit1Value =
      game.unitTypes[strongerPlayerId][1].attributes.tacticalValue

    const targetUnitIndex = unit0Value >= unit1Value ? 1 : 2

    return {
      enabled: true,
      target: {
        playerId: strongerPlayerId,
        unitIndex: targetUnitIndex as 1 | 2,
      },
    }
  }

  return { enabled: false }
}

function calculateAvailableTargets(
  shooterPlayerId: string,
  allPlayerIds: string[],
  game: GameState,
  shooterState: PlayerState,
  opponentState: PlayerState,
  isUnit1: boolean
): Array<{
  unitKey: string
  distance: number
  unitName: string
}> {
  const currentToken = isUnit1 ? shooterState.unit1 : shooterState.unit2
  const opponent = allPlayerIds.find((p) => p !== shooterPlayerId)!

  // Filter only non-destroyed opponent tokens
  const aliveOpponentTokens: Array<{
    unitKey: string
    unitIndex: 1 | 2
    token: TokenState
    unitType: UnitType
  }> = []
  if (!opponentState.unit1.isDestroyed) {
    aliveOpponentTokens.push({
      unitKey: opponent === allPlayerIds[0] ? "p1_unit1" : "p2_unit1",
      unitIndex: 1,
      token: opponentState.unit1,
      unitType: game.unitTypes[opponent][0],
    })
  }
  if (!opponentState.unit2.isDestroyed) {
    aliveOpponentTokens.push({
      unitKey: opponent === allPlayerIds[0] ? "p1_unit2" : "p2_unit2",
      unitIndex: 2,
      token: opponentState.unit2,
      unitType: game.unitTypes[opponent][1],
    })
  }

  // Direction mapping for rear arc detection
  const dirMap: { [k: string]: Orientation } = {
    "-1,0": "top",
    "-1,1": "topright",
    "0,1": "right",
    "1,1": "bottomright",
    "1,0": "bottom",
    "1,-1": "bottomleft",
    "0,-1": "left",
    "-1,-1": "topleft",
  }

  // Find all targets in range (distance <= 8) and exclude rear-arc
  const targetsInRange = aliveOpponentTokens.filter((opToken) => {
    const dist = getDistance(currentToken.position, opToken.token.position)
    if (dist > 8) return false

    // Exclude if target is in the shooter's rear arc (3-cell wide: center + one on each side)
    const gridCols = 10
    const fromRow = Math.floor(currentToken.position / gridCols)
    const fromCol = currentToken.position % gridCols
    const toRow = Math.floor(opToken.token.position / gridCols)
    const toCol = opToken.token.position % gridCols
    const rowDiff = Math.sign(toRow - fromRow)
    const colDiff = Math.sign(toCol - fromCol)
    const dirKey = `${rowDiff},${colDiff}`
    const dir = dirMap[dirKey]

    // Check if target is in rear arc
    const dirs: Orientation[] = [
      "top",
      "topright",
      "right",
      "bottomright",
      "bottom",
      "bottomleft",
      "left",
      "topleft",
    ]
    const dirIndex = dir ? dirs.indexOf(dir) : -1
    const shooterIndex = currentToken.orientation
      ? dirs.indexOf(currentToken.orientation)
      : -1

    if (dirIndex !== -1 && shooterIndex !== -1) {
      const oppIndex = (shooterIndex + 4) % dirs.length
      const rearIndexes = [
        (oppIndex + dirs.length - 1) % dirs.length,
        oppIndex,
        (oppIndex + 1) % dirs.length,
      ]
      if (rearIndexes.includes(dirIndex)) {
        return false // Exclude rear arc targets
      }
    }

    // Exclude if line of sight is blocked by rocks
    if (
      isLineOfSightBlocked(
        currentToken.position,
        opToken.token.position,
        game.rockFormations,
        10
      )
    ) {
      return false
    }

    return true
  })

  // Sort by distance
  targetsInRange.sort((a, b) => {
    const distA = getDistance(currentToken.position, a.token.position)
    const distB = getDistance(currentToken.position, b.token.position)
    return distA - distB
  })

  // Return available targets for UI to display
  return targetsInRange.map((t) => ({
    unitKey: t.unitKey,
    distance: getDistance(currentToken.position, t.token.position),
    unitName: t.unitType.attributes.name,
  }))
}

function processHeatManagement(
  game: GameState,
  allPlayerIds: PlayerId[]
): void {
  const messages: string[] = []

  for (const playerId of allPlayerIds) {
    const playerUnits = game.playerState[playerId]
    const unitTypes = game.unitTypes[playerId]

    // Process Unit 1
    const unit1 = playerUnits.unit1
    const unitType1Name = unitTypes[0].attributes.name
    if (unit1.coolingDown) {
      messages.push(`${unitType1Name} cooled down: Heat reset to 0`)
      unit1.heatLevel = 0
      unit1.coolingDown = false
    } else if (unit1.heatLevel > 0) {
      // Unit had overheat
      if (unit1.heatLevel > 4) {
        const excessHeat = unit1.heatLevel - 4
        messages.push(
          `${unitType1Name} overheated: Final heat level ${unit1.heatLevel}, Critical Heat Damage! Takes ${excessHeat} HP damage, heat capped to 4`
        )
        unit1.currentHitPoints -= excessHeat
        unit1.heatLevel = 4
      } else {
        messages.push(
          `${unitType1Name} used Heat this turn: Heat level ${unit1.heatLevel}`
        )
      }
    }

    // Process Unit 2
    const unit2 = playerUnits.unit2
    const unitType2Name = unitTypes[1].attributes.name
    if (unit2.coolingDown) {
      messages.push(`${unitType2Name} cooled down: Heat reset to 0`)
      unit2.heatLevel = 0
      unit2.coolingDown = false
    } else if (unit2.heatLevel > 0) {
      // Unit had overheat
      if (unit2.heatLevel > 4) {
        const excessHeat = unit2.heatLevel - 4
        messages.push(
          `${unitType2Name} overheated: Final heat level ${unit2.heatLevel}, Critical Heat Damage! Takes ${excessHeat} HP damage, heat capped to 4`
        )
        unit2.currentHitPoints -= excessHeat
        unit2.heatLevel = 4
      } else {
        messages.push(
          `${unitType2Name} used Heat this turn: Heat level ${unit2.heatLevel}`
        )
      }
    }
  }

  game.heatManagementMessages = messages
}

function shootAtTarget(
  selectedTarget: {
    unitKey: string
    unitIndex: 1 | 2
    token: TokenState
    unitType: UnitType
  },
  currentToken: TokenState,
  attackerAttrs: UnitAttributes,
  isUnit1: boolean,
  game: GameState,
  overheatUsed: number = 0
): void {
  const opponentToken = selectedTarget.token
  const opponentAttrs = selectedTarget.unitType.attributes
  const distance = getDistance(currentToken.position, opponentToken.position)

  let damage = calculateDamage(
    distance,
    attackerAttrs.weaponShort,
    attackerAttrs.weaponMedium,
    attackerAttrs.weaponLong
  )

  // Determine range type first
  let baseRange: "short" | "medium" | "long" = "short"
  if (distance >= 6 && distance <= 8) {
    baseRange = "long"
  } else if (distance >= 3 && distance <= 5) {
    baseRange = "medium"
  }

  // Check if attacker has OVL special
  const hasOVL = attackerAttrs.special.includes("OVL")

  // Validate overheat - only allowed at short and medium range, or long range if OVL special
  if (overheatUsed > 0 && baseRange === "long" && !hasOVL) {
    throw Rune.invalidAction()
  }

  // Apply overheat bonus for short and medium range, or long range if OVL special
  if (
    (baseRange === "short" ||
      baseRange === "medium" ||
      (baseRange === "long" && hasOVL)) &&
    overheatUsed > 0
  ) {
    damage += overheatUsed
  }

  // Check if shooter is in target's rear arc for damage bonus
  const gridCols = 10
  const targetRow = Math.floor(opponentToken.position / gridCols)
  const targetCol = opponentToken.position % gridCols
  const shooterRow = Math.floor(currentToken.position / gridCols)
  const shooterCol = currentToken.position % gridCols
  const rowDiff = Math.sign(shooterRow - targetRow)
  const colDiff = Math.sign(shooterCol - targetCol)
  const dirKey = `${rowDiff},${colDiff}`

  const dirMap: { [k: string]: Orientation } = {
    "-1,0": "top",
    "-1,1": "topright",
    "0,1": "right",
    "1,1": "bottomright",
    "1,0": "bottom",
    "1,-1": "bottomleft",
    "0,-1": "left",
    "-1,-1": "topleft",
  }
  const shooterDir = dirMap[dirKey]
  const dirs: Orientation[] = [
    "top",
    "topright",
    "right",
    "bottomright",
    "bottom",
    "bottomleft",
    "left",
    "topleft",
  ]
  const shooterDirIndex = shooterDir ? dirs.indexOf(shooterDir) : -1
  const targetOriIndex = opponentToken.orientation
    ? dirs.indexOf(opponentToken.orientation)
    : -1

  let rearBonus = 0
  if (shooterDirIndex !== -1 && targetOriIndex !== -1) {
    const targetRearIndex = (targetOriIndex + 4) % dirs.length
    const rearArcIndexes = [
      (targetRearIndex + dirs.length - 1) % dirs.length,
      targetRearIndex,
      (targetRearIndex + 1) % dirs.length,
    ]
    if (rearArcIndexes.includes(shooterDirIndex)) {
      rearBonus = 1 // Damage bonus for rear arc shot
      damage += rearBonus
    }
  }

  if (damage > 0) {
    // Check if line of sight is blocked by rocks
    if (
      isLineOfSightBlocked(
        currentToken.position,
        opponentToken.position,
        game.rockFormations,
        10 // gridCols
      )
    ) {
      throw Rune.invalidAction()
    }

    // Pilot dice mechanics
    const pilotDie = Math.floor(Math.random() * 6) + 1 // Roll 1D6 for pilot
    const rangeModifier = getRangeModifier(distance)
    const coverModifier = game.treeCells.includes(opponentToken.position)
      ? 1
      : 0

    // Pilot skill modifier to shooting difficulty (higher = harder to hit)
    const pilotModifiers: {
      [key in "Recruit" | "Regular" | "Veteran" | "Elite" | "Hero"]: number
    } = {
      Recruit: 5,
      Regular: 4,
      Veteran: 3,
      Elite: 2,
      Hero: 1,
    }
    const pilotModifier = pilotModifiers[attackerAttrs.pilot]

    let shotDifficulty =
      opponentAttrs.evasion + rangeModifier + coverModifier + pilotModifier

    // Apply heat penalty to shooting (each heat point increases difficulty by 1)
    const heatPenalty = currentToken.heatLevel
    shotDifficulty += heatPenalty

    // Roll damage dice and count hits, including critical hits
    let totalDamageDealt = 0
    const damageDiceRolls: number[] = []
    const criticalHits: number[] = []
    for (let i = 0; i < damage; i++) {
      const damageDie = Math.floor(Math.random() * 6) + 1
      damageDiceRolls.push(damageDie)
      const combinedRoll = pilotDie + damageDie
      if (combinedRoll >= shotDifficulty) {
        // Check for critical hit (sum of 12)
        if (combinedRoll === 12) {
          criticalHits.push(i) // Track index of critical hit
          totalDamageDealt += 2 // Double damage for critical hit
        } else {
          totalDamageDealt++
        }
      }
    }

    let armorDamage = 0
    let hpDamage = 0

    if (totalDamageDealt > 0) {
      // Apply damage in real time (armor first, then HP)
      armorDamage = Math.min(totalDamageDealt, opponentToken.currentArmor)
      opponentToken.currentArmor -= armorDamage

      const remainingDamage = totalDamageDealt - armorDamage
      if (remainingDamage > 0) {
        opponentToken.currentHitPoints -= remainingDamage
        hpDamage = remainingDamage
      }

      // Set recent hit marker (hp takes precedence over armor)
      if (hpDamage > 0) {
        opponentToken.recentHit = "hp"
      } else if (armorDamage > 0) {
        opponentToken.recentHit = "armor"
      }
    }

    // Determine range type
    let rangeType: "short" | "medium" | "long" = "short"
    if (distance >= 6 && distance <= 8) {
      rangeType = "long"
    } else if (distance >= 3 && distance <= 5) {
      rangeType = "medium"
    }

    // Create combat message
    game.lastCombatMessage = {
      attacker: attackerAttrs.name,
      attackerUnitIndex: isUnit1 ? 1 : 2,
      target: opponentAttrs.name,
      targetUnitIndex: selectedTarget.unitIndex,
      range: rangeType,
      pilotDie,
      shotDifficulty,
      damageDiceRolls,
      criticalHits,
      totalDamage: totalDamageDealt,
      armorDamage,
      hpDamage,
      damageRating: damage,
      evasion: opponentAttrs.evasion,
      rangeModifier,
      coverModifier,
      pilotModifier,
      rearBonus,
      heatPenalty,
      overheatUsed,
      baseRange,
    }

    // Increase unit heat level by overheat used (penalty applies to next shot)
    currentToken.heatLevel += overheatUsed
  }
}

Rune.initLogic({
  minPlayers: 2,
  maxPlayers: 2,
  setup: (allPlayerIds) => {
    // Define unit types
    const LCST: UnitType = {
      name: "Locust LCT-3M",
      attributes: {
        name: "Locust LCT-3M",
        size: 1,
        evasion: 3,
        speed: 5,
        armor: 2,
        hitPoints: 2,
        canMoveDiagonally: false,
        weaponShort: 2,
        weaponMedium: 1,
        weaponLong: 0,
        pilot: "Regular",
        tacticalValue: 20,
        special: ["AMS", "CASE"],
        role: "scout",
        overheat: 0,
        shootProfile: "laser",
      },
    }

    const WSP: UnitType = {
      name: "Wasp WSP-3W",
      attributes: {
        name: "Wasp WSP-3W",
        size: 1,
        evasion: 2,
        speed: 4,
        armor: 1,
        hitPoints: 2,
        canMoveDiagonally: true,
        weaponShort: 2,
        weaponMedium: 0,
        weaponLong: 0,
        pilot: "Regular",
        tacticalValue: 10,
        special: ["ENE"],
        role: "scout",
        overheat: 0,
        shootProfile: "laser",
      },
    }

    const PMP: UnitType = {
      name: "Pouncer Prime",
      attributes: {
        name: "Pouncer Prime",
        size: 2,
        evasion: 2,
        speed: 3,
        armor: 4,
        hitPoints: 2,
        canMoveDiagonally: true,
        weaponShort: 3,
        weaponMedium: 3,
        weaponLong: 3,
        pilot: "Regular",
        tacticalValue: 31,
        special: ["ENE", "OMNI", "OVL"],
        role: "sniper",
        overheat: 1,
        shootProfile: "ppc",
      },
    }

    const ARC: UnitType = {
      name: "Archer ARC-5R",
      attributes: {
        name: "Archer ARC-5R",
        size: 3,
        evasion: 1,
        speed: 2,
        armor: 6,
        hitPoints: 6,
        canMoveDiagonally: false,
        weaponShort: 3,
        weaponMedium: 3,
        weaponLong: 3,
        pilot: "Regular",
        tacticalValue: 37,
        special: ["CASE", "IF1", "OVL"],
        role: "missile boat",
        overheat: 1,
        shootProfile: "lrm",
      },
    }

    const BHK: UnitType = {
      name: "Black Hawk (Nova) Prime",
      attributes: {
        name: "Black Hawk (Nova) Prime",
        size: 2,
        evasion: 2,
        speed: 2,
        armor: 5,
        hitPoints: 3,
        canMoveDiagonally: true,
        weaponShort: 5,
        weaponMedium: 5,
        weaponLong: 0,
        pilot: "Regular",
        tacticalValue: 41,
        special: ["ENE", "OMNI"],
        role: "skirmisher",
        overheat: 4,
        shootProfile: "ac5",
      },
    }

    // Fixed configuration: P1 has 2 LCSTs, P2 has 1 LCST + 1 WSP
    const unitTypes: { [playerId: string]: [UnitType, UnitType] } = {
      [allPlayerIds[0]]: [LCST, LCST],
      [allPlayerIds[1]]: [LCST, WSP],
    }

    return {
      playerState: {
        [allPlayerIds[0]]: {
          unit1: {
            position: 0,
            currentArmor: LCST.attributes.armor,
            currentHitPoints: LCST.attributes.hitPoints,
            isDestroyed: false,
            orientation: "bottom",
            heatLevel: 0,
          },
          unit2: {
            position: 0,
            currentArmor: LCST.attributes.armor,
            currentHitPoints: LCST.attributes.hitPoints,
            isDestroyed: false,
            orientation: "bottom",
            heatLevel: 0,
          },
        },
        [allPlayerIds[1]]: {
          unit1: {
            position: 99,
            currentArmor: LCST.attributes.armor,
            currentHitPoints: LCST.attributes.hitPoints,
            isDestroyed: false,
            orientation: "top",
            heatLevel: 0,
          },
          unit2: {
            position: 99,
            currentArmor: WSP.attributes.armor,
            currentHitPoints: WSP.attributes.hitPoints,
            isDestroyed: false,
            orientation: "top",
            heatLevel: 0,
          },
        },
      },
      unitTypes,
      availableUnits: [LCST, WSP, PMP, ARC, BHK],
      ...(() => {
        const generatedTreeCells = generateTreeCells(
          10,
          [0, 1, 10, 11, 138, 139, 148, 149],
          15
        )
        return {
          treeCells: generatedTreeCells,
          rockFormations: generateRockFormations(
            10,
            15,
            [0, 1, 10, 11, 138, 139, 148, 149],
            generatedTreeCells
          ),
        }
      })(),
      currentPhase: "deployment",
      currentTurn: "p1_unit1",
      turnNumber: 1,
      playerIds: allPlayerIds,
      movesLeftThisTurn: unitTypes[allPlayerIds[0]][0].attributes.speed,
      lastCombatMessage: null,
      tacticPhaseRolls: {},
      tacticWinner: undefined,
      currentShootingUnit: undefined,
      deploymentRoster: {},
      deploymentConfirmed: {},
    }
  },
  actions: {
    addUnitToRoster: (unitTypeName, { game, playerId }) => {
      if (game.currentPhase !== "deployment") {
        throw Rune.invalidAction()
      }

      if (!game.deploymentRoster) {
        game.deploymentRoster = {}
      }
      if (!game.deploymentRoster[playerId]) {
        game.deploymentRoster[playerId] = []
      }

      // Check roster size limit (max 2)
      if (game.deploymentRoster[playerId].length >= 2) {
        throw Rune.invalidAction()
      }

      // Add unit to roster
      game.deploymentRoster[playerId].push(unitTypeName)
    },
    removeUnitFromRoster: (index, { game, playerId }) => {
      if (game.currentPhase !== "deployment") {
        throw Rune.invalidAction()
      }

      if (!game.deploymentRoster?.[playerId]) {
        throw Rune.invalidAction()
      }

      // Validate index for removal
      if (index < 0 || index >= game.deploymentRoster[playerId].length) {
        throw Rune.invalidAction()
      }

      // Remove unit from roster
      game.deploymentRoster[playerId].splice(index, 1)
    },
    confirmDeployment: (_, { game, playerId, allPlayerIds }) => {
      if (game.currentPhase !== "deployment") {
        throw Rune.invalidAction()
      }

      if (
        !game.deploymentRoster?.[playerId] ||
        game.deploymentRoster[playerId].length !== 2
      ) {
        throw Rune.invalidAction()
      }

      // Check roster size (exactly 2)
      const rosterSize = game.deploymentRoster[playerId].length
      if (rosterSize !== 2) {
        throw Rune.invalidAction()
      }

      // Mark this player as confirmed
      if (!game.deploymentConfirmed) {
        game.deploymentConfirmed = {}
      }
      game.deploymentConfirmed[playerId] = true

      // Check if both players have confirmed
      if (
        Object.keys(game.deploymentConfirmed).length < 2 ||
        !allPlayerIds.every((p) => game.deploymentConfirmed![p])
      ) {
        // Not all players confirmed yet
        return
      }

      // Both players confirmed - deploy units and start tactics phase

      const startingCorners = {
        [allPlayerIds[0]]: [0, 1, 10, 11], // Top-left
        [allPlayerIds[1]]: [138, 139, 148, 149], // Bottom-right
      }

      // Map roster selection strings to actual UnitType objects (support both short codes and full names)
      const mapToUnitType = (name?: string) => {
        // Collect known unit types from availableUnits
        const known = game.availableUnits || []
        if (known.length === 0) {
          throw new Error("No known unit types available")
        }

        if (!name) return known[0]

        // Accept short codes as well
        const short =
          name === "LCST"
            ? "Locust"
            : name === "WSP"
              ? "Wasp"
              : name === "PMP"
                ? "Pouncer"
                : name === "ARC"
                  ? "Archer"
                  : name === "BHK"
                    ? "Black Hawk"
                    : name

        const found = known.find(
          (u) => u.name.startsWith(short) || u.name === name
        )
        return found || known[0]
      }

      // Update unitTypes based on players' confirmed rosters (use first two selections per player)
      for (const pId of allPlayerIds) {
        const roster = game.deploymentRoster[pId] || []
        const t0 = mapToUnitType(roster[0])
        const t1 = mapToUnitType(roster[1] || roster[0])
        game.unitTypes[pId] = [t0, t1]
      }

      // Deploy units from confirmed rosters
      for (const pId of allPlayerIds) {
        const roster = game.deploymentRoster[pId]
        const corners = startingCorners[pId]

        // Place units in corners (up to 4)
        for (let i = 0; i < roster.length && i < corners.length; i++) {
          const unitKey = i === 0 ? "unit1" : "unit2"
          const token = game.playerState[pId][unitKey]
          token.position = corners[i]
          token.currentHitPoints = game.unitTypes[pId][i].attributes.hitPoints
          token.currentArmor = game.unitTypes[pId][i].attributes.armor
          token.isDestroyed = false
          // Default orientation based on starting side (player 0 starts on top -> face bottom)
          token.orientation = pId === allPlayerIds[0] ? "bottom" : "top"
        }
      }

      // Transition to tactics phase
      game.currentPhase = "tactics"
      game.tacticPhaseRolls = {}
      game.deploymentRoster = {}
      game.deploymentConfirmed = {}

      // Check for assassination victory condition
      const assassinationCheck = determineAssassinationTarget(
        allPlayerIds,
        game
      )
      game.assassinationEnabled = assassinationCheck.enabled
      game.assassinationTarget = assassinationCheck.target
    },
    rollTactics: (roll, { game, playerId, allPlayerIds }) => {
      // Store the roll for this player
      if (!game.tacticPhaseRolls) {
        game.tacticPhaseRolls = {}
      }
      game.tacticPhaseRolls[playerId] = roll

      // Check if both players have rolled
      if (Object.keys(game.tacticPhaseRolls).length === 2) {
        // Determine winner
        const [player1, player2] = allPlayerIds
        const roll1 = game.tacticPhaseRolls[player1]
        const roll2 = game.tacticPhaseRolls[player2]

        game.tacticWinner = roll1 > roll2 ? player1 : player2
        const loser = game.tacticWinner === player1 ? player2 : player1

        // Set result message
        const winnerName =
          game.tacticWinner === player1 ? "Player 1" : "Player 2"
        const loserName = loser === player1 ? "Player 1" : "Player 2"
        game.tacticResultMessage = `${winnerName} won tactics with a roll of ${game.tacticWinner === player1 ? roll1 : roll2}. ${loserName} will move first and shoot first.`

        // Transition to movement phase
        game.currentPhase = "movement"
        game.unitsThatHaveMovedThisPhase = []

        // Winner plays second (so loser goes first)
        const loserIsFirstPlayer = loser === allPlayerIds[0]
        game.currentTurn = loserIsFirstPlayer ? "p1_unit1" : "p2_unit1"

        // Reset moves for the starting player
        const startingPlayerIndex = loserIsFirstPlayer ? 0 : 1
        const startingUnitType =
          game.unitTypes[allPlayerIds[startingPlayerIndex]][0]
        game.movesLeftThisTurn = startingUnitType.attributes.speed
      }
    },
    movePlayer: (targetCellIndex, { game, playerId, allPlayerIds }) => {
      // Can only move during movement phase
      if (game.currentPhase !== "movement") {
        throw Rune.invalidAction()
      }

      // Determine which player and unit is active
      const isUnit1 = game.currentTurn.endsWith("_unit1")

      // Check if it's the correct player's turn
      const expectedPlayer = game.currentTurn.startsWith("p1")
        ? allPlayerIds[0]
        : allPlayerIds[1]
      if (playerId !== expectedPlayer) {
        throw Rune.invalidAction()
      }

      // Get current token state
      const playerState = game.playerState[playerId]
      const tokenState = isUnit1 ? playerState.unit1 : playerState.unit2
      const unitType = game.unitTypes[playerId][isUnit1 ? 0 : 1]

      // Check if current token is destroyed
      if (tokenState.isDestroyed || tokenState.currentHitPoints <= 0) {
        throw Rune.invalidAction()
      }

      // Check if player has moves left
      if (game.movesLeftThisTurn <= 0) {
        throw Rune.invalidAction()
      }
      const attributes = unitType.attributes

      const currentPos = tokenState.position
      const adjacentCells = getAdjacentCells(
        currentPos,
        attributes.canMoveDiagonally
      )

      // Check if target is adjacent to current position
      if (!adjacentCells.includes(targetCellIndex)) {
        throw Rune.invalidAction()
      }

      // Check if another token is on the target cell
      for (const otherId of allPlayerIds) {
        const otherState = game.playerState[otherId]
        if (otherId === playerId) {
          // Can't move to where own other unit is
          const ownOtherToken = isUnit1
            ? otherState.unit2.position
            : otherState.unit1.position
          if (ownOtherToken === targetCellIndex) {
            throw Rune.invalidAction()
          }
        } else {
          // Can't move to where opponent's units are
          if (
            otherState.unit1.position === targetCellIndex ||
            otherState.unit2.position === targetCellIndex
          ) {
            throw Rune.invalidAction()
          }
        }
      }

      // Check if target is a rock (rocks are impassable)
      if (game.rockFormations.includes(targetCellIndex)) {
        throw Rune.invalidAction()
      }

      // Check move cost (trees cost 2 moves, normal cells cost 1)
      const moveCost = game.treeCells.includes(targetCellIndex) ? 2 : 1
      if (game.movesLeftThisTurn < moveCost) {
        throw Rune.invalidAction()
      }

      // Determine orientation from move direction
      const gridCols = 10
      const fromRow = Math.floor(currentPos / gridCols)
      const fromCol = currentPos % gridCols
      const toRow = Math.floor(targetCellIndex / gridCols)
      const toCol = targetCellIndex % gridCols
      const rowDiff = toRow - fromRow
      const colDiff = toCol - fromCol

      const dirKey = `${rowDiff},${colDiff}`
      const dirMap: {
        [k: string]:
          | "top"
          | "topright"
          | "right"
          | "bottomright"
          | "bottom"
          | "bottomleft"
          | "left"
          | "topleft"
      } = {
        "-1,0": "top",
        "-1,1": "topright",
        "0,1": "right",
        "1,1": "bottomright",
        "1,0": "bottom",
        "1,-1": "bottomleft",
        "0,-1": "left",
        "-1,-1": "topleft",
      }

      const newOrientation = dirMap[dirKey]
      if (newOrientation) {
        tokenState.orientation = newOrientation
      }

      // Move the token
      tokenState.position = targetCellIndex
      game.movesLeftThisTurn -= moveCost
    },
    endTurn: (_, { game, playerId, allPlayerIds }) => {
      // Can only end turn during movement phase
      if (game.currentPhase !== "movement") {
        throw Rune.invalidAction()
      }

      // Verify it's actually this player's turn
      const expectedPlayer = game.currentTurn.startsWith("p1")
        ? allPlayerIds[0]
        : allPlayerIds[1]

      if (playerId !== expectedPlayer) {
        throw Rune.invalidAction()
      }

      // Mark current unit as having moved this phase
      if (!game.unitsThatHaveMovedThisPhase) {
        game.unitsThatHaveMovedThisPhase = []
      }
      if (!game.unitsThatHaveMovedThisPhase.includes(game.currentTurn)) {
        game.unitsThatHaveMovedThisPhase.push(game.currentTurn)
      }

      // Switch to next unit in movement, skipping destroyed units
      const turnOrder: ("p1_unit1" | "p2_unit1" | "p1_unit2" | "p2_unit2")[] = [
        "p1_unit1",
        "p2_unit1",
        "p1_unit2",
        "p2_unit2",
      ]
      const currentIndex = turnOrder.indexOf(game.currentTurn)
      let nextIndex = (currentIndex + 1) % turnOrder.length
      let isMovementComplete = false

      // Skip destroyed units
      let skippedCount = 0
      while (skippedCount < 4) {
        const nextTurn = turnOrder[nextIndex]
        const nextPlayerId = nextTurn.startsWith("p1")
          ? allPlayerIds[0]
          : allPlayerIds[1]
        const isUnit1 = nextTurn.endsWith("_unit1")
        const nextUnit = isUnit1
          ? game.playerState[nextPlayerId].unit1
          : game.playerState[nextPlayerId].unit2

        // If this unit is not destroyed, check if it has already moved
        if (!nextUnit.isDestroyed) {
          // If this unit hasn't moved yet, it's next
          if (!game.unitsThatHaveMovedThisPhase.includes(nextTurn)) {
            game.currentTurn = nextTurn
            break
          }
        }

        // Otherwise, move to next unit
        nextIndex = (nextIndex + 1) % turnOrder.length
        skippedCount++

        // If we've checked all 4 units, movement phase is complete
        if (skippedCount === 4) {
          isMovementComplete = true
          break
        }
      }

      // Debug log: show turn switch
      if (typeof console !== "undefined") {
        console.log(
          `[movement] switched to ${game.currentTurn} (nextIndex=${nextIndex}), moved: ${game.unitsThatHaveMovedThisPhase?.join(", ") || "none"}`
        )
      }

      // Check if movement phase is complete
      if (isMovementComplete) {
        // Debug log: movement complete
        if (typeof console !== "undefined") {
          console.log(
            "[movement] movement complete — transitioning to shooting phase"
          )
        }

        // Transition to shooting phase
        game.currentPhase = "shooting"
        game.unitsThatHaveMovedThisPhase = undefined

        // First player to shoot is the tactic loser (stored as first player index in tacticWinner)
        const firstShooterPlayerId =
          allPlayerIds[game.tacticWinner === allPlayerIds[1] ? 0 : 1]
        const isFirstUnit1 = true // First shooter is always unit1
        game.currentShootingUnit =
          firstShooterPlayerId === allPlayerIds[0] ? "p1_unit1" : "p2_unit1"
        game.lastCombatMessage = null

        // Calculate available targets for the first shooting unit
        const firstShooterState = game.playerState[firstShooterPlayerId]
        const firstShooterOpponent = allPlayerIds.find(
          (p) => p !== firstShooterPlayerId
        )!
        const firstShooterOpponentState = game.playerState[firstShooterOpponent]
        game.availableTargets = calculateAvailableTargets(
          firstShooterPlayerId,
          allPlayerIds,
          game,
          firstShooterState,
          firstShooterOpponentState,
          isFirstUnit1
        )

        // Build shoot order - all units that have HP > 0 at start of shooting phase
        const shootOrderList: (
          | "p1_unit1"
          | "p1_unit2"
          | "p2_unit1"
          | "p2_unit2"
        )[] = []
        const secondShooterPlayerId =
          game.tacticWinner === allPlayerIds[1]
            ? allPlayerIds[1]
            : allPlayerIds[0]

        // Add first player's units that are not destroyed
        if (!game.playerState[firstShooterPlayerId].unit1.isDestroyed) {
          shootOrderList.push(
            firstShooterPlayerId === allPlayerIds[0] ? "p1_unit1" : "p2_unit1"
          )
        }
        if (!game.playerState[firstShooterPlayerId].unit2.isDestroyed) {
          shootOrderList.push(
            firstShooterPlayerId === allPlayerIds[0] ? "p1_unit2" : "p2_unit2"
          )
        }

        // Add second player's units that are not destroyed
        if (!game.playerState[secondShooterPlayerId].unit1.isDestroyed) {
          shootOrderList.push(
            secondShooterPlayerId === allPlayerIds[0] ? "p1_unit1" : "p2_unit1"
          )
        }
        if (!game.playerState[secondShooterPlayerId].unit2.isDestroyed) {
          shootOrderList.push(
            secondShooterPlayerId === allPlayerIds[0] ? "p1_unit2" : "p2_unit2"
          )
        }

        game.shootOrder = shootOrderList

        if (typeof console !== "undefined") {
          console.log("[movement] shootOrder:", game.shootOrder)
        }
      } else {
        // Get the new active player's speed
        const newIsUnit1 = game.currentTurn.endsWith("_unit1")
        const newPlayerTurn = game.currentTurn.startsWith("p1")
          ? allPlayerIds[0]
          : allPlayerIds[1]
        const newUnitType = game.unitTypes[newPlayerTurn][newIsUnit1 ? 0 : 1]
        game.movesLeftThisTurn = newUnitType.attributes.speed

        if (typeof console !== "undefined") {
          console.log(
            `[movement] movesLeft set to ${game.movesLeftThisTurn} for ${game.currentTurn}`
          )
        }
      }
    },
    shootTarget: (params, { game, playerId, allPlayerIds }) => {
      const targetUnitKey = params.targetUnitKey || ""
      const overheatUsed = params.overheat || 0

      // Can only shoot during shooting phase
      if (game.currentPhase !== "shooting") {
        throw Rune.invalidAction()
      }

      if (!game.currentShootingUnit) {
        throw Rune.invalidAction()
      }

      // Get the shooting unit and attacker info
      const isUnit1 = game.currentShootingUnit.endsWith("_unit1")
      const shooterPlayerId = game.currentShootingUnit.startsWith("p1")
        ? allPlayerIds[0]
        : allPlayerIds[1]

      // Verify it's the right player's turn to shoot
      if (playerId !== shooterPlayerId) {
        throw Rune.invalidAction()
      }

      const shooterState = game.playerState[shooterPlayerId]
      const currentToken = isUnit1 ? shooterState.unit1 : shooterState.unit2
      const unitType = game.unitTypes[shooterPlayerId][isUnit1 ? 0 : 1]
      const attributes = unitType.attributes

      // Validate overheat parameter
      if (
        overheatUsed < 0 ||
        overheatUsed > attributes.overheat ||
        !Number.isInteger(overheatUsed)
      ) {
        throw Rune.invalidAction()
      }

      // Find opponent
      const opponent = allPlayerIds.find((p) => p !== shooterPlayerId)!
      const opponentState = game.playerState[opponent]

      // Case 1: No targetUnitKey provided - this means "skip shooting"
      if (!targetUnitKey) {
        game.lastCombatMessage = null
      } else {
        // Case 2: Target was selected - perform the shot
        // Verify the selected target is in availableTargets
        if (!game.availableTargets || game.availableTargets.length === 0) {
          throw Rune.invalidAction()
        }

        const selectedTargetInfo = game.availableTargets.find(
          (t) => t.unitKey === targetUnitKey
        )
        if (!selectedTargetInfo) {
          throw Rune.invalidAction()
        }

        // Get the actual target token
        const isTargetUnit1 = targetUnitKey.endsWith("_unit1")
        const selectedTarget = isTargetUnit1
          ? opponentState.unit1
          : opponentState.unit2

        const selectedTargetType =
          game.unitTypes[opponent][isTargetUnit1 ? 0 : 1]

        // Perform the shot
        shootAtTarget(
          {
            unitKey: targetUnitKey,
            unitIndex: isTargetUnit1 ? 1 : 2,
            token: selectedTarget,
            unitType: selectedTargetType,
          },
          currentToken,
          attributes,
          isUnit1,
          game,
          overheatUsed
        )
      }

      // Clear available targets for the current shooter
      game.availableTargets = []

      // Move to next shooter
      if (!game.shootOrder) {
        throw Rune.invalidAction()
      }

      const currentIndex = game.shootOrder.indexOf(
        game.currentShootingUnit as
          | "p1_unit1"
          | "p2_unit1"
          | "p1_unit2"
          | "p2_unit2"
      )
      const nextIndex = currentIndex + 1

      if (nextIndex < game.shootOrder.length) {
        // More units to shoot
        game.currentShootingUnit = game.shootOrder[nextIndex]

        // Calculate available targets for the new shooting unit
        const newIsUnit1 = game.currentShootingUnit.endsWith("_unit1")
        const newShooterPlayerId = game.currentShootingUnit.startsWith("p1")
          ? allPlayerIds[0]
          : allPlayerIds[1]
        const newShooterState = game.playerState[newShooterPlayerId]
        const newOpponentPlayerId = allPlayerIds.find(
          (p) => p !== newShooterPlayerId
        )!
        const newOpponentState = game.playerState[newOpponentPlayerId]

        game.availableTargets = calculateAvailableTargets(
          newShooterPlayerId,
          allPlayerIds,
          game,
          newShooterState,
          newOpponentState,
          newIsUnit1
        )
      } else {
        // All shooting is complete
        // Mark units as destroyed based on their HP
        for (const playerId of allPlayerIds) {
          const playerUnits = game.playerState[playerId]
          if (playerUnits.unit1.currentHitPoints <= 0) {
            playerUnits.unit1.isDestroyed = true
          }
          if (playerUnits.unit2.currentHitPoints <= 0) {
            playerUnits.unit2.isDestroyed = true
          }
        }

        // Move to next turn
        game.turnNumber += 1

        // Calculate victory conditions
        const player1CornerCells = [138, 139, 148, 149] // Bottom-right corner
        const player2CornerCells = [0, 1, 10, 11] // Top-left corner

        const p1State = game.playerState[allPlayerIds[0]]
        const p2State = game.playerState[allPlayerIds[1]]

        const p1InCorner =
          player1CornerCells.includes(p1State.unit1.position) ||
          player1CornerCells.includes(p1State.unit2.position)
        const p2InCorner =
          player2CornerCells.includes(p2State.unit1.position) ||
          player2CornerCells.includes(p2State.unit2.position)
        const p1AllDead = p1State.unit1.isDestroyed && p1State.unit2.isDestroyed
        const p2AllDead = p2State.unit1.isDestroyed && p2State.unit2.isDestroyed
        const turnLimitReached = game.turnNumber > 8

        game.victoryConditionsMet = {
          p1InCorner,
          p2InCorner,
          p1AllDead,
          p2AllDead,
          turnLimitReached,
        }

        // Transition to shooting phase confirmation
        game.currentPhase = "shootingPhaseConfirm"
        game.currentShootingUnit = undefined
        game.shootingPhaseComplete = true
      }
    },
    cooldown: (_, { game, playerId, allPlayerIds }) => {
      // Can only cooldown during shooting phase
      if (game.currentPhase !== "shooting") {
        throw Rune.invalidAction()
      }

      if (!game.currentShootingUnit) {
        throw Rune.invalidAction()
      }

      // Get the shooting unit
      const isUnit1 = game.currentShootingUnit.endsWith("_unit1")
      const shooterPlayerId = game.currentShootingUnit.startsWith("p1")
        ? allPlayerIds[0]
        : allPlayerIds[1]

      // Verify it's the right player's turn
      if (playerId !== shooterPlayerId) {
        throw Rune.invalidAction()
      }

      const shooterState = game.playerState[shooterPlayerId]
      const currentToken = isUnit1 ? shooterState.unit1 : shooterState.unit2

      // Mark unit as cooling down
      currentToken.coolingDown = true

      // Clear combat message
      game.lastCombatMessage = null

      // Clear available targets for the current shooter
      game.availableTargets = []

      // Move to next shooter
      if (!game.shootOrder) {
        throw Rune.invalidAction()
      }

      const currentIndex = game.shootOrder.indexOf(
        game.currentShootingUnit as
          | "p1_unit1"
          | "p2_unit1"
          | "p1_unit2"
          | "p2_unit2"
      )
      const nextIndex = currentIndex + 1

      if (nextIndex < game.shootOrder.length) {
        // More units to shoot
        game.currentShootingUnit = game.shootOrder[nextIndex]

        // Calculate available targets for the new shooting unit
        const newIsUnit1 = game.currentShootingUnit.endsWith("_unit1")
        const newShooterPlayerId = game.currentShootingUnit.startsWith("p1")
          ? allPlayerIds[0]
          : allPlayerIds[1]
        const newShooterState = game.playerState[newShooterPlayerId]
        const newOpponentPlayerId = allPlayerIds.find(
          (p) => p !== newShooterPlayerId
        )!
        const newOpponentState = game.playerState[newOpponentPlayerId]

        game.availableTargets = calculateAvailableTargets(
          newShooterPlayerId,
          allPlayerIds,
          game,
          newShooterState,
          newOpponentState,
          newIsUnit1
        )
      } else {
        // All shooting is complete
        // Mark units as destroyed based on their HP
        for (const playerId of allPlayerIds) {
          const playerUnits = game.playerState[playerId]
          if (playerUnits.unit1.currentHitPoints <= 0) {
            playerUnits.unit1.isDestroyed = true
          }
          if (playerUnits.unit2.currentHitPoints <= 0) {
            playerUnits.unit2.isDestroyed = true
          }
        }

        // Move to next turn
        game.turnNumber += 1

        // Calculate victory conditions
        const player1CornerCells = [138, 139, 148, 149] // Bottom-right corner
        const player2CornerCells = [0, 1, 10, 11] // Top-left corner

        const p1State = game.playerState[allPlayerIds[0]]
        const p2State = game.playerState[allPlayerIds[1]]

        const p1InCorner =
          player1CornerCells.includes(p1State.unit1.position) ||
          player1CornerCells.includes(p1State.unit2.position)
        const p2InCorner =
          player2CornerCells.includes(p2State.unit1.position) ||
          player2CornerCells.includes(p2State.unit2.position)
        const p1AllDead = p1State.unit1.isDestroyed && p1State.unit2.isDestroyed
        const p2AllDead = p2State.unit1.isDestroyed && p2State.unit2.isDestroyed
        const turnLimitReached = game.turnNumber > 8

        game.victoryConditionsMet = {
          p1InCorner,
          p2InCorner,
          p1AllDead,
          p2AllDead,
          turnLimitReached,
        }

        // Transition to shooting phase confirmation
        game.currentPhase = "shootingPhaseConfirm"
        game.currentShootingUnit = undefined
        game.shootingPhaseComplete = true
      }
    },
    continueShooting: (_, { game, playerId, allPlayerIds }) => {
      // Can only continue shooting during shooting phase confirm
      if (game.currentPhase !== "shootingPhaseConfirm") {
        throw Rune.invalidAction()
      }

      // Track this player's confirmation
      if (!game.shootingPhaseConfirmed) {
        game.shootingPhaseConfirmed = {}
      }
      game.shootingPhaseConfirmed[playerId] = true

      // Check if both players have confirmed
      if (
        Object.keys(game.shootingPhaseConfirmed).length < 2 ||
        !allPlayerIds.every((p) => game.shootingPhaseConfirmed![p])
      ) {
        // Not all players confirmed yet, wait for them
        return
      }

      // Both players confirmed - process heat and move to heat management phase
      game.currentPhase = "heatManagement"
      game.shootingPhaseConfirmed = {}

      // Heat management step - process overheat and cooling down
      processHeatManagement(game, allPlayerIds)
    },
    continueHeatManagement: (_, { game, playerId, allPlayerIds }) => {
      // Can only continue heat management during heat management phase
      if (game.currentPhase !== "heatManagement") {
        throw Rune.invalidAction()
      }

      // Track this player's confirmation
      if (!game.heatManagementConfirmed) {
        game.heatManagementConfirmed = {}
      }
      game.heatManagementConfirmed[playerId] = true

      // Check if both players have confirmed
      if (
        Object.keys(game.heatManagementConfirmed).length < 2 ||
        !allPlayerIds.every((p) => game.heatManagementConfirmed![p])
      ) {
        // Not all players confirmed yet, wait for them
        return
      }

      // Both players confirmed - move to victory check phase
      game.currentPhase = "victoryCheck"
      game.heatManagementConfirmed = {}
      game.heatManagementMessages = []

      // Mark units as destroyed based on their HP
      for (const playerId of allPlayerIds) {
        const playerUnits = game.playerState[playerId]
        if (playerUnits.unit1.currentHitPoints <= 0) {
          playerUnits.unit1.isDestroyed = true
        }
        if (playerUnits.unit2.currentHitPoints <= 0) {
          playerUnits.unit2.isDestroyed = true
        }
      }

      // Move to next turn
      game.turnNumber += 1

      // Calculate victory conditions
      const player1CornerCells = [138, 139, 148, 149] // Bottom-right corner
      const player2CornerCells = [0, 1, 10, 11] // Top-left corner

      const p1State = game.playerState[allPlayerIds[0]]
      const p2State = game.playerState[allPlayerIds[1]]

      const p1InCorner =
        player1CornerCells.includes(p1State.unit1.position) ||
        player1CornerCells.includes(p1State.unit2.position)
      const p2InCorner =
        player2CornerCells.includes(p2State.unit1.position) ||
        player2CornerCells.includes(p2State.unit2.position)
      const p1AllDead = p1State.unit1.isDestroyed && p1State.unit2.isDestroyed
      const p2AllDead = p2State.unit1.isDestroyed && p2State.unit2.isDestroyed
      const turnLimitReached = game.turnNumber > MAX_TURNS

      // Check assassination target death
      let assassinationTargetKilled = false
      if (game.assassinationEnabled && game.assassinationTarget) {
        const targetUnit =
          game.playerState[game.assassinationTarget.playerId][
            `unit${game.assassinationTarget.unitIndex}`
          ]
        if (targetUnit.isDestroyed) {
          assassinationTargetKilled = true
        }
      }

      game.victoryConditionsMet = {
        p1InCorner,
        p2InCorner,
        p1AllDead,
        p2AllDead,
        turnLimitReached,
        assassinationTargetKilled,
      }
    },
    checkVictory: (_, { game, playerId, allPlayerIds }) => {
      // Can only check victory during victory check phase
      if (game.currentPhase !== "victoryCheck") {
        throw Rune.invalidAction()
      }

      if (!game.victoryConditionsMet) {
        throw Rune.invalidAction()
      }

      // Track this player's confirmation
      if (!game.victoryCheckConfirmed) {
        game.victoryCheckConfirmed = {}
      }
      game.victoryCheckConfirmed[playerId] = true

      // Check if both players have confirmed
      if (
        Object.keys(game.victoryCheckConfirmed).length < 2 ||
        !allPlayerIds.every((p) => game.victoryCheckConfirmed![p])
      ) {
        // Not all players confirmed yet, wait for them
        return
      }

      const conditions = game.victoryConditionsMet

      // Check assassination victory first (highest priority)
      if (conditions.assassinationTargetKilled) {
        const assassinatedPlayerId = game.assassinationTarget!.playerId
        const assassinatedPlayerIndex =
          allPlayerIds.indexOf(assassinatedPlayerId)
        const winnerPlayerId = assassinatedPlayerIndex === 0 ? 1 : 0

        Rune.gameOver({
          players: {
            [allPlayerIds[winnerPlayerId]]: "WON",
            [allPlayerIds[assassinatedPlayerIndex]]: "LOST",
          },
        })
        return
      }

      // Check in order: corner reach > all units destroyed > turn limit
      if (conditions.p1InCorner) {
        Rune.gameOver({
          players: {
            [allPlayerIds[0]]: "WON",
            [allPlayerIds[1]]: "LOST",
          },
        })
        return
      }

      if (conditions.p2InCorner) {
        Rune.gameOver({
          players: {
            [allPlayerIds[0]]: "LOST",
            [allPlayerIds[1]]: "WON",
          },
        })
        return
      }

      if (conditions.p1AllDead) {
        Rune.gameOver({
          players: {
            [allPlayerIds[0]]: "LOST",
            [allPlayerIds[1]]: "WON",
          },
        })
        return
      }

      if (conditions.p2AllDead) {
        Rune.gameOver({
          players: {
            [allPlayerIds[0]]: "WON",
            [allPlayerIds[1]]: "LOST",
          },
        })
        return
      }

      if (conditions.turnLimitReached) {
        Rune.gameOver({
          players: {
            [allPlayerIds[0]]: "TIE",
            [allPlayerIds[1]]: "TIE",
          },
        })
        return
      }
      // Reset victory check confirmations for next turn
      game.victoryCheckConfirmed = {}
      // Clear recent hit markers at the beginning of the next turn
      for (const p of allPlayerIds) {
        game.playerState[p].unit1.recentHit = undefined
        game.playerState[p].unit2.recentHit = undefined
      }
      // No victory condition met, start new tactic phase
      game.currentPhase = "tactics"
      game.tacticPhaseRolls = {}
      game.tacticWinner = undefined
    },
  },
})
