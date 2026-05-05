import {
  Container,
  Graphics,
  PixiRef,
  Sprite,
  Stage,
  useApp,
  useTick,
} from "@pixi/react"
import { Texture } from "pixi.js"
import { useEffect, useRef, useState } from "react"
import { PlayerId } from "rune-sdk"

import selectSoundAudio from "./assets/select.wav"
import laserSoundAudio from "./assets/laser.mp3"
import lrmSoundAudio from "./assets/lrm.mp3"
import ppcSoundAudio from "./assets/ppc.wav"
import ac5SoundAudio from "./assets/ac5.mp3"
import locustBlue from "./assets/Locust LCT-3M_BLUE.png"
import locustGreen from "./assets/Locust LCT-3M_GREEN.png"
import waspBlue from "./assets/Wasp WSP-3W_BLUE.png"
import waspGreen from "./assets/Wasp WSP-3W_GREEN.png"
import pouncerBlue from "./assets/Pouncer Prime_BLUE.png"
import pouncerGreen from "./assets/Pouncer Prime_GREEN.png"
import archerBlue from "./assets/ARC-5R_BLUE.png"
import archerGreen from "./assets/ARC-5R_GREEN.png"
import blackhawkBlue from "./assets/Black Hawk (Nova) Prime_BLUE.png"
import blackhawkGreen from "./assets/Black Hawk (Nova) Prime_GREEN.png"
import xSvg from "./assets/x.svg"
import oSvg from "./assets/o.svg"
import noShootIcon from "./assets/NO_SHOOT.png"
import { GameState, Orientation, MAX_TURNS } from "./logic.ts"

const selectSound = new Audio(selectSoundAudio)
const shootSounds = {
  laser: new Audio(laserSoundAudio),
  lrm: new Audio(lrmSoundAudio),
  ppc: new Audio(ppcSoundAudio),
  ac5: new Audio(ac5SoundAudio),
}

function App() {
  const [game, setGame] = useState<GameState>()
  const [yourPlayerId, setYourPlayerId] = useState<PlayerId | undefined>()
  const [, setUnhandledRejection] = useState<string | null>(null)
  const [selectingTarget, setSelectingTarget] = useState(false)
  const [selectedOverheat, setSelectedOverheat] = useState(0)

  useEffect(() => {
    Rune.initClient({
      onChange: ({ game, action, yourPlayerId }) => {
        setGame(game)
        setYourPlayerId(yourPlayerId)

        if (action && action.name === "movePlayer") {
          selectSound.play().catch(() => {
            // Silently ignore audio playback errors
          })
        }

        if (action && action.name === "shootTarget") {
          // Get the shooting unit and play appropriate sound
          if (game.currentShootingUnit) {
            const isUnit1 = game.currentShootingUnit.endsWith("_unit1")
            const playerIdFromUnit = game.currentShootingUnit.startsWith("p1")
              ? game.playerIds[0]
              : game.playerIds[1]
            const unitIndex = isUnit1 ? 0 : 1
            const shooterProfile =
              game.unitTypes[playerIdFromUnit][unitIndex].attributes
                .shootProfile

            shootSounds[shooterProfile].play().catch(() => {
              // Silently ignore audio playback errors
            })
          }
        }
      },
    })
  }, [])

  // Global listener to capture unhandled promise rejections and show a small debug banner
  useEffect(() => {
    const onUnhandled = (e: PromiseRejectionEvent) => {
      // Log as much as possible to the console for debugging
      console.error("Unhandled promise rejection:", e.reason, e)
      try {
        const msg =
          typeof e.reason === "string"
            ? e.reason
            : e.reason && (e.reason.message || JSON.stringify(e.reason))
        setUnhandledRejection(msg ? String(msg) : "Unknown rejection")
      } catch {
        setUnhandledRejection(String(e.reason))
      }
    }

    window.addEventListener("unhandledrejection", onUnhandled as EventListener)
    return () =>
      window.removeEventListener(
        "unhandledrejection",
        onUnhandled as EventListener
      )
  }, [])

  // Reset target selection when shooting unit changes (but only during shooting phase)
  useEffect(() => {
    if (game?.currentPhase === "shooting") {
      setSelectingTarget(false)
    }
  }, [game?.currentShootingUnit, game?.currentPhase])

  if (!game) {
    // Rune only shows your game after an onChange() so no need for loading screen
    return
  }

  const { currentTurn, playerIds, playerState, currentPhase, turnNumber } = game

  // Determine the first player of the movement phase
  const getFirstPlayer = () => {
    if (currentPhase === "movement" && game.tacticWinner) {
      const loser =
        game.tacticWinner === playerIds[0] ? playerIds[1] : playerIds[0]
      return Rune.getPlayerInfo(loser).displayName
    }
    return null
  }

  // Format unit display consistently: "UnitType (unitId)"
  const formatUnitDisplay = (unitId: string) => {
    if (!unitId) return ""
    const isUnit1 = unitId.endsWith("_unit1")
    const playerId = unitId.startsWith("p1") ? playerIds[0] : playerIds[1]
    const unitType = game.unitTypes?.[playerId]?.[isUnit1 ? 0 : 1]
    const unitName = unitType?.attributes.name || "Unknown"
    return `${unitName} (${unitId})`
  }

  return (
    <>
      <div id="phaseInfo">
        <span>
          Turn {turnNumber}/{MAX_TURNS} -{" "}
          {currentPhase === "tactics"
            ? "Tactics Phase"
            : currentPhase === "movement"
              ? "Movement Phase"
              : currentPhase === "shooting"
                ? "Shooting Phase"
                : "Victory Check"}
        </span>
        {currentPhase === "movement" && getFirstPlayer() && (
          <span> - {getFirstPlayer()} starts</span>
        )}
        {currentPhase === "shooting" && game.currentShootingUnit && (
          <span> - {formatUnitDisplay(game.currentShootingUnit)} shoots</span>
        )}
      </div>
      <div id="board">
        <Stage options={{ backgroundAlpha: 0 }}>
          <Board yourPlayerId={yourPlayerId} game={game} />
        </Stage>
      </div>
      {currentPhase === "deployment" && (
        <div id="deploymentPhase">
          <p>Unit Deployment (Select exactly 2 units)</p>
          {playerIds.map((playerId) => {
            const rosterUnits = game.deploymentRoster?.[playerId] || []
            const getTacticalValue = (unitName: string) => {
              if (unitName === "Locust LCT-3M") return 20
              if (unitName === "Wasp WSP-3W") return 10
              if (unitName === "Pouncer Prime") return 31
              if (unitName === "Archer ARC-5R") return 37
              if (unitName === "Black Hawk (Nova) Prime") return 41
              return 0
            }
            const totalValue = rosterUnits.reduce(
              (sum, unit) => sum + getTacticalValue(unit),
              0
            )

            return (
              <div key={playerId} style={{ marginBottom: "1vw" }}>
                <strong>{Rune.getPlayerInfo(playerId).displayName}</strong>
                {yourPlayerId === playerId && (
                  <div style={{ marginTop: "0.5vw" }}>
                    <div style={{ marginBottom: "0.5vw" }}>
                      <button
                        onClick={() =>
                          Rune.actions.addUnitToRoster("Locust LCT-3M")
                        }
                        disabled={rosterUnits.length >= 2}
                      >
                        Add Locust LCT-3M (20 pts)
                      </button>
                      <button
                        onClick={() =>
                          Rune.actions.addUnitToRoster("Wasp WSP-3W")
                        }
                        disabled={rosterUnits.length >= 2}
                      >
                        Add Wasp WSP-3W (10 pts)
                      </button>
                      <button
                        onClick={() =>
                          Rune.actions.addUnitToRoster("Pouncer Prime")
                        }
                        disabled={rosterUnits.length >= 2}
                      >
                        Add Pouncer Prime (31 pts)
                      </button>
                      <button
                        onClick={() =>
                          Rune.actions.addUnitToRoster("Archer ARC-5R")
                        }
                        disabled={rosterUnits.length >= 2}
                      >
                        Add Archer ARC-5R (37 pts)
                      </button>
                      <button
                        onClick={() =>
                          Rune.actions.addUnitToRoster(
                            "Black Hawk (Nova) Prime"
                          )
                        }
                        disabled={rosterUnits.length >= 2}
                      >
                        Add Black Hawk (Nova) Prime (41 pts)
                      </button>
                    </div>
                    <div style={{ marginBottom: "0.5vw" }}>
                      <p>
                        Your Roster ({rosterUnits.length}/2) - Total:{" "}
                        {totalValue} pts:
                      </p>
                      {rosterUnits.map((unit, idx) => (
                        <div key={idx} style={{ marginBottom: "0.3vw" }}>
                          {unit} ({getTacticalValue(unit)} pts)
                          {rosterUnits.length >= 1 && (
                            <button
                              onClick={() =>
                                Rune.actions.removeUnitFromRoster(idx)
                              }
                              style={{ marginLeft: "0.5vw" }}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {rosterUnits.length === 2 &&
                      !game.deploymentConfirmed?.[playerId] && (
                        <button
                          onClick={() => Rune.actions.confirmDeployment()}
                        >
                          Confirm Roster
                        </button>
                      )}
                    {game.deploymentConfirmed?.[playerId] && (
                      <p style={{ color: "gold" }}>
                        ✓ Ready with {rosterUnits.length} unit(s) - {totalValue}{" "}
                        pts
                      </p>
                    )}
                  </div>
                )}
                {yourPlayerId !== playerId &&
                  game.deploymentConfirmed?.[playerId] && (
                    <p style={{ color: "gold" }}>
                      ✓ Ready with {rosterUnits.length} unit(s)
                    </p>
                  )}
              </div>
            )
          })}
        </div>
      )}
      {currentPhase === "tactics" && (
        <div id="tacticPhase">
          <p>Rolling for tactics...</p>
          {playerIds.map((playerId) => (
            <div key={playerId}>
              <strong>{Rune.getPlayerInfo(playerId).displayName}</strong>:{" "}
              {game.tacticPhaseRolls?.[playerId]
                ? game.tacticPhaseRolls[playerId]
                : "waiting..."}
            </div>
          ))}
          {game.tacticWinner && game.tacticResultMessage && (
            <p>
              <strong>{game.tacticResultMessage}</strong>
            </p>
          )}
          {yourPlayerId && !game.tacticPhaseRolls?.[yourPlayerId] && (
            <button
              onClick={() => {
                const roll =
                  Math.floor(Math.random() * 6) +
                  1 +
                  Math.floor(Math.random() * 6) +
                  1
                Rune.actions.rollTactics(roll)
              }}
            >
              Roll Tactics
            </button>
          )}
        </div>
      )}
      {currentPhase === "movement" && (
        <div id="movementPhase" key={currentTurn}>
          {game.tacticWinner && game.tacticPhaseRolls && (
            <div style={{ marginBottom: "1rem" }}>
              <p style={{ fontWeight: "bold", marginBottom: "0.5rem" }}>
                Tactics Phase Results:
              </p>
              <p>
                {playerIds.map((playerId, index) => (
                  <span key={playerId}>
                    <strong>{Rune.getPlayerInfo(playerId).displayName}</strong>:{" "}
                    {game.tacticPhaseRolls![playerId]}
                    {index === 0 ? " vs " : ""}
                  </span>
                ))}
              </p>
              <p style={{ color: "gold" }}>
                {
                  Rune.getPlayerInfo(
                    game.tacticWinner === playerIds[0]
                      ? playerIds[1]
                      : playerIds[0]
                  ).displayName
                }{" "}
                lost the tactics phase and will move and shoot first this turn.
              </p>
              <p style={{ fontSize: "0.9em", marginTop: "10px" }}>
                <strong>Active Victory Conditions:</strong>
              </p>
              <div style={{ fontSize: "0.85em", margin: "0 0 0 0" }}>
                {game.assassinationEnabled && game.assassinationTarget && (
                  <p
                    style={{
                      color: "purple",
                      fontWeight: "bold",
                      margin: "2px 0",
                    }}
                  >
                    💀 Assassination: Destroy{" "}
                    {
                      Rune.getPlayerInfo(game.assassinationTarget.playerId)
                        .displayName
                    }
                    &apos;s{" "}
                    {
                      game.unitTypes[game.assassinationTarget.playerId][
                        game.assassinationTarget.unitIndex - 1
                      ].name
                    }
                  </p>
                )}
                <p style={{ margin: "2px 0" }}>
                  🎪 Corner Capture - Reach opponent&apos;s corner
                </p>
                <p style={{ margin: "2px 0" }}>
                  ⚔️ Elimination - Destroy both opponent units
                </p>
                <p style={{ margin: "2px 0" }}>
                  ⏱️ Turn Limit - Survive 12 turns for a draw
                </p>
              </div>
            </div>
          )}
          <p>Movement Phase</p>
          <p>
            Current Unit: <strong>{formatUnitDisplay(currentTurn)}</strong>
          </p>
          <p>
            Moves Left: <strong>{game.movesLeftThisTurn}</strong>
          </p>
          {yourPlayerId &&
            ((currentTurn.startsWith("p1") && yourPlayerId === playerIds[0]) ||
              (currentTurn.startsWith("p2") &&
                yourPlayerId === playerIds[1])) && (
              <button onClick={() => Rune.actions.endTurn()}>End Move</button>
            )}
        </div>
      )}
      {currentPhase === "shooting" && (
        <div id="shootingPhase">
          <p>Shooting Phase</p>
          {game.currentShootingUnit && (
            <>
              <p>
                Current shooter:{" "}
                <strong>
                  {game.currentShootingUnit.startsWith("p1")
                    ? game.unitTypes[playerIds[0]][
                        game.currentShootingUnit.endsWith("_unit1") ? 0 : 1
                      ].name
                    : game.unitTypes[playerIds[1]][
                        game.currentShootingUnit.endsWith("_unit1") ? 0 : 1
                      ].name}
                </strong>
              </p>
              {yourPlayerId &&
                ((game.currentShootingUnit.startsWith("p1") &&
                  yourPlayerId === playerIds[0]) ||
                  (game.currentShootingUnit.startsWith("p2") &&
                    yourPlayerId === playerIds[1])) && (
                  <>
                    {selectingTarget ? (
                      // Step 2: Show target list with overheat controls
                      game.availableTargets &&
                      game.availableTargets.length > 0 ? (
                        <>
                          <p>Choose target:</p>
                          <div>
                            {game.availableTargets.map((target) => {
                              // Determine if overheat is allowed (short or medium range, or long range with OVL)
                              const isShortOrMedium = target.distance <= 5
                              const currentShooter = game.currentShootingUnit
                              const isShooterUnit1 =
                                currentShooter?.endsWith("_unit1")
                              const shooterPlayerId =
                                currentShooter?.startsWith("p1")
                                  ? game.playerIds[0]
                                  : game.playerIds[1]
                              const shooterUnitType =
                                game.unitTypes[shooterPlayerId][
                                  isShooterUnit1 ? 0 : 1
                                ]
                              const maxOverheat =
                                shooterUnitType?.attributes.overheat || 0
                              const hasOVL =
                                shooterUnitType?.attributes.special.includes(
                                  "OVL"
                                ) || false
                              const canUseOverheat =
                                isShortOrMedium ||
                                (target.distance > 5 && hasOVL)

                              return (
                                <div key={target.unitKey}>
                                  <div>
                                    <button
                                      onClick={() =>
                                        Rune.actions.shootTarget({
                                          targetUnitKey: target.unitKey,
                                          overheat: selectedOverheat,
                                        })
                                      }
                                    >
                                      {target.unitName} (Range:{" "}
                                      {target.distance})
                                    </button>
                                  </div>
                                  {canUseOverheat && maxOverheat > 0 && (
                                    <div
                                      style={{
                                        marginLeft: "20px",
                                        marginBottom: "10px",
                                      }}
                                    >
                                      <label>
                                        Overheat (0-{maxOverheat}):{" "}
                                        <input
                                          type="range"
                                          min="0"
                                          max={maxOverheat}
                                          value={selectedOverheat}
                                          onChange={(e) =>
                                            setSelectedOverheat(
                                              parseInt(e.target.value)
                                            )
                                          }
                                        />
                                        {selectedOverheat}
                                      </label>
                                    </div>
                                  )}
                                </div>
                              )
                            })}
                          </div>
                        </>
                      ) : (
                        // This shouldn't happen if logic is correct
                        <>
                          <p>No targets available!</p>
                          <button
                            onClick={() => {
                              setSelectingTarget(false)
                              setSelectedOverheat(0)
                              Rune.actions.shootTarget({
                                targetUnitKey: "",
                              })
                            }}
                          >
                            Back
                          </button>
                        </>
                      )
                    ) : (
                      <>
                        {(() => {
                          // Get current shooter's heat level
                          const currentShooter = game.currentShootingUnit
                          const isShooterUnit1 =
                            currentShooter?.endsWith("_unit1")
                          const shooterPlayerId = currentShooter?.startsWith(
                            "p1"
                          )
                            ? playerIds[0]
                            : playerIds[1]
                          const shooterState = game.playerState[shooterPlayerId]
                          const shooterToken = isShooterUnit1
                            ? shooterState.unit1
                            : shooterState.unit2
                          const currentHeat = shooterToken.heatLevel

                          return (
                            <>
                              {game.availableTargets &&
                              game.availableTargets.length > 0 ? (
                                <>
                                  <p>Targets available!</p>
                                  <button
                                    onClick={() => {
                                      setSelectingTarget(true)
                                      setSelectedOverheat(0)
                                    }}
                                  >
                                    Shoot!
                                  </button>
                                  <button
                                    onClick={() => Rune.actions.cooldown()}
                                    style={{ marginLeft: "10px" }}
                                  >
                                    {`Cool Down [${currentHeat}]`}
                                  </button>
                                </>
                              ) : (
                                <>
                                  <p>No enemy unit in shooting range!</p>
                                  <button
                                    onClick={() =>
                                      Rune.actions.shootTarget({
                                        targetUnitKey: "",
                                      })
                                    }
                                  >
                                    Skip Shooting
                                  </button>
                                  <button
                                    onClick={() => Rune.actions.cooldown()}
                                    style={{ marginLeft: "10px" }}
                                  >
                                    {`Cool Down [${currentHeat}]`}
                                  </button>
                                </>
                              )}
                            </>
                          )
                        })()}
                      </>
                    )}
                  </>
                )}
            </>
          )}
        </div>
      )}
      {currentPhase === "shootingPhaseConfirm" && (
        <div id="shootingPhaseConfirmPhase">
          <p style={{ fontWeight: "bold" }}>
            <strong>Shooting Phase Complete</strong>
          </p>
          {game.lastCombatMessage &&
            (() => {
              const msg = game.lastCombatMessage
              return (
                <div id="lastCombatMessage">
                  <p>
                    <strong>{msg.attacker}</strong> attacked{" "}
                    <strong>{msg.target}</strong>
                  </p>
                  <p>
                    Damage: <strong>{msg.totalDamage}</strong> (
                    {msg.armorDamage} armor, {msg.hpDamage} HP)
                    {msg.criticalHits.length > 0 && (
                      <span style={{ color: "gold" }}>
                        {" "}
                        - {msg.criticalHits.length} critical hit(s)!
                      </span>
                    )}
                  </p>
                </div>
              )
            })()}
          <p style={{ fontWeight: "bold" }}>
            <strong>Destroyed Units:</strong>
          </p>
          <div>
            {(() => {
              const destroyedUnits: string[] = []
              playerIds.forEach((playerId) => {
                if (playerState[playerId].unit1.isDestroyed) {
                  destroyedUnits.push(
                    formatUnitDisplay(
                      `${playerId === playerIds[0] ? "p1" : "p2"}_unit1`
                    )
                  )
                }
                if (playerState[playerId].unit2.isDestroyed) {
                  destroyedUnits.push(
                    formatUnitDisplay(
                      `${playerId === playerIds[0] ? "p1" : "p2"}_unit2`
                    )
                  )
                }
              })
              return destroyedUnits.length > 0 ? (
                <ul style={{ listStyle: "disc", padding: "0 0 0 1.5em" }}>
                  {destroyedUnits.map((unit, idx) => (
                    <li key={idx} style={{ color: "red" }}>
                      {unit}
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ fontStyle: "italic" }}>No units destroyed</p>
              )
            })()}
          </div>
          <p style={{ fontWeight: "bold" }}>
            <strong>Players ready to proceed:</strong>
          </p>
          <div>
            {playerIds.map((p) => (
              <div key={p}>
                <strong>{Rune.getPlayerInfo(p).displayName}</strong>:{" "}
                {game.shootingPhaseConfirmed?.[p] ? "✓ Ready" : "waiting..."}
              </div>
            ))}
          </div>
          {yourPlayerId && !game.shootingPhaseConfirmed?.[yourPlayerId] && (
            <button onClick={() => Rune.actions.continueShooting()}>
              Continue
            </button>
          )}
        </div>
      )}
      {currentPhase === "heatManagement" && (
        <div id="heatManagementPhase">
          <p style={{ fontWeight: "bold" }}>
            <strong>Heat Management Phase</strong>
          </p>
          {game.heatManagementMessages &&
            game.heatManagementMessages.length > 0 && (
              <div>
                <p style={{ fontWeight: "bold" }}>
                  <strong>Heat Status:</strong>
                </p>
                <ul style={{ listStyle: "disc", padding: "0 0 0 1.5em" }}>
                  {game.heatManagementMessages.map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              </div>
            )}
          <p style={{ fontWeight: "bold" }}>
            <strong>Players ready to proceed:</strong>
          </p>
          <div>
            {playerIds.map((p) => (
              <div key={p}>
                <strong>{Rune.getPlayerInfo(p).displayName}</strong>:{" "}
                {game.heatManagementConfirmed?.[p] ? "✓ Ready" : "waiting..."}
              </div>
            ))}
          </div>
          {yourPlayerId && !game.heatManagementConfirmed?.[yourPlayerId] && (
            <button onClick={() => Rune.actions.continueHeatManagement()}>
              Continue
            </button>
          )}
        </div>
      )}
      {currentPhase === "victoryCheck" && (
        <div id="victoryCheckPhase">
          <p>Checking for victory conditions...</p>
          {game.victoryConditionsMet && (
            <div>
              {game.victoryConditionsMet.assassinationTargetKilled && (
                <p style={{ color: "purple" }}>
                  💀 Assassination target eliminated! Victory!
                </p>
              )}
              {game.victoryConditionsMet.p1InCorner && (
                <p style={{ color: "gold" }}>
                  ✓ {Rune.getPlayerInfo(playerIds[0]).displayName}
                  {" has a unit in the opposing corner!"}
                </p>
              )}
              {game.victoryConditionsMet.p2InCorner && (
                <p style={{ color: "gold" }}>
                  ✓ {Rune.getPlayerInfo(playerIds[1]).displayName}
                  {" has a unit in the opposing corner!"}
                </p>
              )}
              {game.victoryConditionsMet.p1AllDead && (
                <p style={{ color: "red" }}>
                  ✗ All units of {Rune.getPlayerInfo(playerIds[0]).displayName}
                  {" are destroyed!"}
                </p>
              )}
              {game.victoryConditionsMet.p2AllDead && (
                <p style={{ color: "red" }}>
                  ✗ All units of {Rune.getPlayerInfo(playerIds[1]).displayName}
                  {" are destroyed!"}
                </p>
              )}
              {game.victoryConditionsMet.turnLimitReached && (
                <p style={{ color: "orange" }}>
                  ⚠ Maximum turn limit (8 turns) reached - Draw!
                </p>
              )}
              {!game.victoryConditionsMet.assassinationTargetKilled &&
                !game.victoryConditionsMet.p1InCorner &&
                !game.victoryConditionsMet.p2InCorner &&
                !game.victoryConditionsMet.p1AllDead &&
                !game.victoryConditionsMet.p2AllDead &&
                !game.victoryConditionsMet.turnLimitReached && (
                  <p>No victory condition met. Starting new turn...</p>
                )}
            </div>
          )}
          <div>
            {playerIds.map((p) => (
              <div key={p}>
                <strong>{Rune.getPlayerInfo(p).displayName}</strong>:{" "}
                {game.victoryCheckConfirmed?.[p] ? "✓ Ready" : "waiting..."}
              </div>
            ))}
          </div>
          {yourPlayerId && !game.victoryCheckConfirmed?.[yourPlayerId] && (
            <button onClick={() => Rune.actions.checkVictory()}>
              Continue
            </button>
          )}
        </div>
      )}
      {game.lastCombatMessage &&
        (() => {
          const msg = game.lastCombatMessage
          return (
            <div id="combatMessage">
              <p>
                <strong>{msg.attacker}</strong> (Unit {msg.attackerUnitIndex})
                fires at <strong>{msg.target}</strong> (Unit{" "}
                {msg.targetUnitIndex}) at {msg.range} range
                <br />
                Damage Rating: <strong>{msg.damageRating}</strong>
                {msg.rearBonus > 0 && (
                  <span style={{ color: "orange" }}>
                    {" "}
                    (+{msg.rearBonus} rear bonus)
                  </span>
                )}
                {msg.overheatUsed > 0 && (
                  <span style={{ color: "red" }}>
                    {" "}
                    (+{msg.overheatUsed} overheat)
                  </span>
                )}
                <br />
                Pilot Die: <strong>{msg.pilotDie}</strong> + Damage Dice:{" "}
                <strong>
                  [
                  {msg.damageDiceRolls.map((roll, idx) => (
                    <span
                      key={idx}
                      style={{
                        color: msg.criticalHits.includes(idx)
                          ? "red"
                          : "inherit",
                        fontWeight: msg.criticalHits.includes(idx)
                          ? "bold"
                          : "normal",
                      }}
                    >
                      {roll}
                      {msg.criticalHits.includes(idx) && "✦"}
                      {idx < msg.damageDiceRolls.length - 1 ? ", " : ""}
                    </span>
                  ))}
                  ]
                </strong>
                <br />
                Difficulty: {msg.evasion} (evasion) + {msg.rangeModifier}{" "}
                (range) + {msg.coverModifier} (cover) + {msg.pilotModifier}{" "}
                (pilot)
                {msg.heatPenalty > 0 && (
                  <>
                    {" "}
                    + {msg.heatPenalty}{" "}
                    <span style={{ color: "red" }}>(heat)</span>
                  </>
                )}
                {" = "}
                <strong>{msg.shotDifficulty}</strong>
                <br />
                {msg.totalDamage > 0 ? (
                  <>
                    <span style={{ color: "green" }}>
                      Hits: <strong>{msg.totalDamage}</strong> damage
                    </span>
                    {msg.criticalHits.length > 0 && (
                      <span style={{ color: "red", marginLeft: "0.5em" }}>
                        ({msg.criticalHits.length} Critical Hit
                        {msg.criticalHits.length > 1 ? "s" : ""}
                        !)
                      </span>
                    )}
                    <br />
                    Inflicts <strong>{msg.totalDamage} damage</strong> (
                    {msg.armorDamage} armor, {msg.hpDamage} HP)
                  </>
                ) : (
                  <span style={{ color: "red" }}>NO DAMAGE!</span>
                )}
              </p>
            </div>
          )
        })()}
      <ul id="playersSection">
        {playerIds.map((playerId, index) => {
          const player = Rune.getPlayerInfo(playerId)
          const isCurrentPlayer = currentTurn.startsWith(
            index === 0 ? "p1" : "p2"
          )
          const isUnit1 = currentTurn.endsWith("_unit1")

          return (
            <li
              key={playerId}
              data-player={index.toString()}
              data-your-turn={String(
                isCurrentPlayer && playerId === yourPlayerId
              )}
            >
              <div>
                <img src={player.avatarUrl} />
                <div
                  className={`player-marker ${index === 0 ? "blue" : "green"}`}
                >
                  {index === 0 ? "Blue" : "Green"}
                </div>
              </div>
              <span>
                {player.displayName}
                {player.playerId === yourPlayerId && (
                  <span>
                    <br />
                    {Rune.t("(You)")}
                  </span>
                )}
              </span>
              <div>
                Current Token:{" "}
                {isCurrentPlayer
                  ? isUnit1
                    ? game.unitTypes[playerId][0].name
                    : game.unitTypes[playerId][1].name
                  : "-"}
              </div>
              <div
                style={{
                  color: playerState[playerId].unit1.isDestroyed
                    ? "red"
                    : "inherit",
                }}
              >
                {game.unitTypes[playerId][0].name} - Armor:{" "}
                {playerState[playerId].unit1.currentArmor} | HP:{" "}
                {playerState[playerId].unit1.currentHitPoints} | Heat:{" "}
                {playerState[playerId].unit1.heatLevel}
                {playerState[playerId].unit1.isDestroyed && " (DESTROYED)"}
              </div>
              <div
                style={{
                  color: playerState[playerId].unit2.isDestroyed
                    ? "red"
                    : "inherit",
                }}
              >
                {game.unitTypes[playerId][1].name} - Armor:{" "}
                {playerState[playerId].unit2.currentArmor} | HP:{" "}
                {playerState[playerId].unit2.currentHitPoints} | Heat:{" "}
                {playerState[playerId].unit2.heatLevel}
                {playerState[playerId].unit2.isDestroyed && " (DESTROYED)"}
              </div>
              <div>
                Moves left: {isCurrentPlayer ? game.movesLeftThisTurn : "-"}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

type BoardProps = {
  yourPlayerId?: PlayerId
  game?: GameState
}

export function Board({ yourPlayerId, game }: BoardProps) {
  const app = useApp()
  app.resizeTo = document.getElementById("board") as HTMLElement

  if (!game) {
    return null
  }

  const { currentTurn, playerIds, playerState } = game

  // Asset map to resolve unit images (player 0 -> index 0 (blue), player 1 -> index 1 (green))
  const assetMap: { [key: string]: [string, string] } = {
    "Locust LCT-3M": [locustBlue, locustGreen],
    "Wasp WSP-3W": [waspBlue, waspGreen],
    "Pouncer Prime": [pouncerBlue, pouncerGreen],
    "Archer ARC-5R": [archerBlue, archerGreen],
    "Black Hawk (Nova) Prime": [blackhawkBlue, blackhawkGreen],
  }

  const isPlayer1Turn = currentTurn.startsWith("p1")
  const currentPlayerId = isPlayer1Turn ? playerIds[0] : playerIds[1]
  const canMove = currentPlayerId === yourPlayerId
  const showHighlights = true
  const gridCols = 10
  const gridRows = 15
  const cellWidth = app.view.width / devicePixelRatio / gridCols
  const cellHeight = app.view.height / devicePixelRatio / gridRows

  // Calculate distance between two cells
  const getDistance = (fromIndex: number, toIndex: number): number => {
    const fromRow = Math.floor(fromIndex / gridCols)
    const fromCol = fromIndex % gridCols
    const toRow = Math.floor(toIndex / gridCols)
    const toCol = toIndex % gridCols
    return Math.max(Math.abs(fromRow - toRow), Math.abs(fromCol - toCol))
  }

  // Get current active token position
  const isUnit1 = currentTurn.endsWith("_unit1")
  const currentTokenState = isUnit1
    ? playerState[currentPlayerId].unit1
    : playerState[currentPlayerId].unit2
  const currentPlayerPos = currentTokenState.position

  return (
    <>
      {Array.from({ length: gridCols * gridRows }, (_, index) => {
        const x = index % gridCols
        const y = Math.floor(index / gridCols)

        // Check which tokens are on this cell
        const tokensOnCell: Array<{ playerId: PlayerId; unitIndex: 1 | 2 }> = []
        for (const playerId of playerIds) {
          if (playerState[playerId].unit1.position === index) {
            tokensOnCell.push({ playerId, unitIndex: 1 })
          }
          if (playerState[playerId].unit2.position === index) {
            tokensOnCell.push({ playerId, unitIndex: 2 })
          }
        }

        const isTree = game.treeCells.includes(index)
        const isRock = game.rockFormations.includes(index)

        if (tokensOnCell.length > 0) {
          // Render tokens on this cell
          return (
            <Container key={index} x={x * cellWidth} y={y * cellHeight}>
              {isTree && <Tree />}
              {isRock && <Rock />}
              {tokensOnCell.map((token, i) => {
                const playerIndex = playerIds.indexOf(token.playerId)
                const tokenState =
                  token.unitIndex === 2
                    ? playerState[token.playerId].unit2
                    : playerState[token.playerId].unit1
                const isDestroyed = tokenState.isDestroyed

                // Determine unit type name and map to asset base name
                const unitCode =
                  game.unitTypes[token.playerId][token.unitIndex - 1].name
                // Resolve image from assetMap if available; use generic during deployment
                const imageFile =
                  game.currentPhase === "deployment"
                    ? undefined
                    : assetMap[unitCode]
                      ? assetMap[unitCode][playerIndex]
                      : undefined

                // Determine if this token is the currently active unit in movement or shooting phase
                const isActive = !!(
                  (game.currentPhase === "movement" &&
                    ((token.playerId === playerIds[0] &&
                      game.currentTurn === `p1_unit${token.unitIndex}`) ||
                      (token.playerId === playerIds[1] &&
                        game.currentTurn === `p2_unit${token.unitIndex}`))) ||
                  (game.currentPhase === "shooting" &&
                    game.currentShootingUnit &&
                    game.currentShootingUnit ===
                      (token.playerId === playerIds[0]
                        ? `p1_unit${token.unitIndex}`
                        : `p2_unit${token.unitIndex}`))
                )

                // Determine if this token is in the shooter's rear arc (only in shooting phase)
                let isNoShoot = false
                if (
                  game.currentPhase === "shooting" &&
                  game.currentShootingUnit
                ) {
                  const shooterIsUnit1 =
                    game.currentShootingUnit.endsWith("_unit1")
                  const shooterPlayerId = game.currentShootingUnit.startsWith(
                    "p1"
                  )
                    ? playerIds[0]
                    : playerIds[1]

                  if (token.playerId !== shooterPlayerId) {
                    const shooterToken = shooterIsUnit1
                      ? game.playerState[shooterPlayerId].unit1
                      : game.playerState[shooterPlayerId].unit2

                    const gridCols = 10
                    const fromRow = Math.floor(shooterToken.position / gridCols)
                    const fromCol = shooterToken.position % gridCols
                    const toRow = Math.floor(tokenState.position / gridCols)
                    const toCol = tokenState.position % gridCols
                    const rowDiff = Math.sign(toRow - fromRow)
                    const colDiff = Math.sign(toCol - fromCol)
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

                    const dir = dirMap[dirKey]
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
                    const shooterIndex = shooterToken.orientation
                      ? dirs.indexOf(shooterToken.orientation)
                      : -1
                    if (dirIndex !== -1 && shooterIndex !== -1) {
                      const oppIndex = (shooterIndex + 4) % dirs.length
                      const rearIndexes = [
                        (oppIndex + dirs.length - 1) % dirs.length,
                        oppIndex,
                        (oppIndex + 1) % dirs.length,
                      ]
                      if (rearIndexes.includes(dirIndex)) {
                        isNoShoot = true
                      }
                    }
                  }
                }

                return (
                  <Container key={`${token.playerId}-${token.unitIndex}`}>
                    {isDestroyed && (
                      <Graphics
                        draw={(g) => {
                          g.beginFill(0xff0000, 0.4)
                          const size =
                            app.view.width / devicePixelRatio / gridCols
                          g.drawRect(0, 0, size, size)
                          g.endFill()
                        }}
                      />
                    )}
                    <PlayerPosition
                      playerIndex={playerIndex}
                      image={imageFile}
                      offsetX={i * 10}
                      opacity={isDestroyed ? 0.5 : 1}
                      orientation={tokenState.orientation}
                      isActive={isActive}
                      recentHit={tokenState.recentHit}
                      noShoot={isNoShoot}
                      unitSize={
                        game.unitTypes[token.playerId][token.unitIndex - 1]
                          .attributes.size
                      }
                    />
                  </Container>
                )
              })}
            </Container>
          )
        }

        // Determine highlight color based on range from current player
        let rangeColor: string | null = null
        if (showHighlights) {
          const distance = getDistance(currentPlayerPos, index)
          if (distance >= 1 && distance <= 2) {
            rangeColor = "#00aa00" // Green for short range
          } else if (distance >= 3 && distance <= 5) {
            rangeColor = "#aaaa00" // Yellow for medium range
          } else if (distance >= 6 && distance <= 8) {
            rangeColor = "#ff8800" // Orange for long range
          }
        }

        return (
          <Container key={index} x={x * cellWidth} y={y * cellHeight}>
            {isTree && <Tree />}
            {isRock && <Rock />}
            <EmptySpace
              canMove={canMove}
              rangeColor={rangeColor}
              onpointerdown={() => Rune.actions.movePlayer(index)}
            />
          </Container>
        )
      })}
      <Grid />
    </>
  )
}

function Grid() {
  const app = useApp()

  const width = app.view.width / devicePixelRatio
  const height = app.view.height / devicePixelRatio
  const gridCols = 10
  const gridRows = 15

  return (
    <Graphics
      draw={(g) => {
        g.lineStyle(4, 0x555555)

        for (let i = 1; i < gridCols; i++) {
          g.moveTo((i * width) / gridCols, 0)
          g.lineTo((i * width) / gridCols, height)
        }
        for (let i = 1; i < gridRows; i++) {
          g.moveTo(0, (i * height) / gridRows)
          g.lineTo(width, (i * height) / gridRows)
        }
      }}
    />
  )
}

type PlayerPositionProps = {
  playerIndex: number
  image?: string
  offsetX?: number
  opacity?: number
  orientation?: Orientation
  isActive?: boolean
  recentHit?: "armor" | "hp"
  noShoot?: boolean
  unitSize?: number
}

function PlayerPosition({
  playerIndex,
  image,
  offsetX = 0,
  opacity = 1,
  orientation = "top",
  isActive = false,
  recentHit,
  noShoot = false,
  unitSize = 2,
}: PlayerPositionProps) {
  const app = useApp()
  const spriteRef = useRef<PixiRef<typeof Sprite>>(null)
  const gridSize = 10
  const width = app.view.width / devicePixelRatio / gridSize

  // Calculate target size percentage based on unit size (1-4)
  // Size 1 = 40%, Size 4 = 85%, linear interpolation for sizes 2-3
  const targetPercentage = 0.4 + ((unitSize - 1) * 0.45) / 3
  const targetSize = width * targetPercentage

  useTick((delta) => {
    if (spriteRef.current) {
      if (spriteRef.current.width < targetSize) {
        spriteRef.current.width += delta * 5
        spriteRef.current.height += delta * 5
      }
    }
  })

  // Fallback sprite if no image provided (generic X/O)
  const fallbackImage = playerIndex === 0 ? xSvg : oSvg

  // Compute rotation from orientation (default 'top')
  const rotationMap: { [k in Orientation]: number } = {
    top: 0,
    topright: Math.PI / 4,
    right: Math.PI / 2,
    bottomright: (3 * Math.PI) / 4,
    bottom: Math.PI,
    bottomleft: -(3 * Math.PI) / 4,
    left: -Math.PI / 2,
    topleft: -Math.PI / 4,
  }

  const rot = rotationMap[orientation || "top"] ?? 0

  return (
    <>
      {isActive && (
        <Graphics
          draw={(g) => {
            g.clear()
            const outlineSize = width * 0.7
            g.lineStyle(4, playerIndex === 0 ? 0x2a6cff : 0x2acc6f)
            g.drawRect(
              width / 4 + offsetX - outlineSize / 2,
              width / 2 - outlineSize / 2,
              outlineSize,
              outlineSize
            )
          }}
        />
      )}
      <Sprite
        ref={spriteRef}
        image={image || fallbackImage}
        width={0}
        height={0}
        x={width / 4 + offsetX}
        y={width / 2}
        anchor={0.5}
        rotation={rot}
        alpha={opacity}
      />

      {/* Recent hit icon (small, <= 1/4 of unit) */}
      {recentHit && (
        <Graphics
          draw={(g) => {
            g.clear()
            const iconSize = Math.max(8, Math.floor((width * 0.5) / 4)) // max 1/4 of unit
            // position at top-right of the sprite
            const cx = width / 4 + offsetX + width * 0.2
            const cy = width / 2 - width * 0.25

            if (recentHit === "armor") {
              // Draw small shield-like badge (blue)
              g.beginFill(0x2d6cff)
              g.drawRoundedRect(
                cx - iconSize / 2,
                cy - iconSize / 2,
                iconSize,
                iconSize,
                2
              )
              g.endFill()
              g.lineStyle(2, 0xffffff)
              // simple cross to indicate armor damage
              g.moveTo(cx - iconSize * 0.25, cy)
              g.lineTo(cx + iconSize * 0.25, cy)
              g.moveTo(cx, cy - iconSize * 0.25)
              g.lineTo(cx, cy + iconSize * 0.25)
            } else if (recentHit === "hp") {
              // Draw small heart-like badge (red)
              g.beginFill(0xff4444)
              // Draw simple heart using two circles and a triangle-ish shape
              const r = iconSize * 0.18
              g.drawCircle(cx - r, cy - r, r)
              g.drawCircle(cx + r, cy - r, r)
              g.moveTo(cx - iconSize * 0.35, cy)
              g.lineTo(cx, cy + iconSize * 0.35)
              g.lineTo(cx + iconSize * 0.35, cy)
              g.closePath()
              g.endFill()
            }
          }}
        />
      )}

      {/* Direction triangle overlay */}
      <Graphics
        draw={(g) => {
          g.clear()
          const triangleSize = width * 0.25
          const cx = width / 4 + offsetX
          const cy = width / 2

          // Draw a triangle pointing in the direction of orientation
          g.beginFill(playerIndex === 0 ? 0x2a6cff : 0x2acc6f, 0.7)
          g.lineStyle(1.5, 0xffffff, 0.8)

          // Triangle pointing in the direction of rot
          const tipAngle = rot - Math.PI / 2
          const angles = [
            tipAngle - Math.PI / 6, // left point
            tipAngle + Math.PI / 6, // right point
            tipAngle, // tip point
          ]

          const points = angles.map((angle) => [
            cx + triangleSize * Math.cos(angle),
            cy + triangleSize * Math.sin(angle),
          ])

          g.moveTo(points[0][0], points[0][1])
          g.lineTo(points[1][0], points[1][1])
          g.lineTo(points[2][0], points[2][1])
          g.closePath()
          g.endFill()
        }}
      />

      {/* NO_SHOOT marker for units in rear arc (small icon at top-left) */}
      {noShoot && (
        <Sprite
          image={noShootIcon}
          width={Math.max(8, Math.floor((width * 0.5) / 4))}
          height={Math.max(8, Math.floor((width * 0.5) / 4))}
          x={width / 4 + offsetX - width * 0.2}
          y={width / 2 - width * 0.25}
          anchor={0.5}
          alpha={0.95}
        />
      )}
    </>
  )
}

function EmptySpace({
  canMove,
  rangeColor,
  onpointerdown,
}: {
  canMove: boolean
  rangeColor: string | null
  onpointerdown: () => void
}) {
  const [hovering, setHovering] = useState(false)
  const app = useApp()
  const gridSize = 10
  const width = app.view.width / devicePixelRatio / gridSize

  // Always render if there's a range color to show, otherwise only render if canMove
  if (!canMove && !rangeColor) {
    return null
  }

  return (
    <>
      {rangeColor && (
        <Graphics
          draw={(g) => {
            g.clear()
            g.lineStyle(2, parseInt(rangeColor.replace("#", ""), 16), 1)
            g.drawRect(2, 2, width - 4, width - 4)
          }}
        />
      )}
      {hovering && canMove && (
        <Graphics
          draw={(g) => {
            g.lineStyle(2, 0xffffff)
            g.drawCircle(width / 2, width / 2, 8)
          }}
        />
      )}
      <Sprite
        interactive={canMove}
        texture={Texture.EMPTY}
        width={width}
        height={width}
        onpointerover={() => canMove && setHovering(true)}
        onpointerout={() => setHovering(false)}
        onpointerdown={canMove ? onpointerdown : undefined}
      />
    </>
  )
}

function Tree() {
  const app = useApp()
  const gridSize = 10
  const width = app.view.width / devicePixelRatio / gridSize

  return (
    <Graphics
      draw={(g) => {
        // Draw tree as a green triangle
        g.beginFill(0x228822)
        g.moveTo(width / 2, width / 4)
        g.lineTo(width / 4, width * 0.7)
        g.lineTo(width * 0.75, width * 0.7)
        g.closePath()
        g.endFill()

        // Draw trunk as brown rectangle
        g.beginFill(0x8b4513)
        g.drawRect(width / 2 - 3, width * 0.65, 6, width / 4)
        g.endFill()
      }}
    />
  )
}

function Rock() {
  const app = useApp()
  const gridSize = 10
  const width = app.view.width / devicePixelRatio / gridSize

  return (
    <Graphics
      draw={(g) => {
        // Draw rock as gray/brown irregular polygon
        g.beginFill(0x8b7355)
        // Draw irregular rock shape
        g.moveTo(width * 0.2, width * 0.3)
        g.lineTo(width * 0.5, width * 0.1)
        g.lineTo(width * 0.8, width * 0.25)
        g.lineTo(width * 0.85, width * 0.6)
        g.lineTo(width * 0.65, width * 0.85)
        g.lineTo(width * 0.3, width * 0.8)
        g.lineTo(width * 0.15, width * 0.55)
        g.closePath()
        g.endFill()

        // Draw rock outline for definition
        g.lineStyle(2, 0x5a4a3a)
        g.moveTo(width * 0.2, width * 0.3)
        g.lineTo(width * 0.5, width * 0.1)
        g.lineTo(width * 0.8, width * 0.25)
        g.lineTo(width * 0.85, width * 0.6)
        g.lineTo(width * 0.65, width * 0.85)
        g.lineTo(width * 0.3, width * 0.8)
        g.lineTo(width * 0.15, width * 0.55)
        g.closePath()
      }}
    />
  )
}

export default App
