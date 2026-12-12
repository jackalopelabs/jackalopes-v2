// The left bumper and D-pad already control movement. Use just RB/R1.
export function createTrackButton() {
  let held = false
  let pressedAt: number | undefined
  return (down: boolean, enabled: boolean, now: number): -1 | 0 | 1 => {
    if (!enabled) pressedAt = undefined
    else if (down && !held) pressedAt = now
    held = down
    if (pressedAt === undefined) return 0
    const long = now - pressedAt >= 550
    if (down && !long) return 0
    pressedAt = undefined
    return long ? -1 : 1
  }
}
