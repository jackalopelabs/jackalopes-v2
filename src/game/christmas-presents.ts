export const PRESENTS = [
  { x: -10.45, z: -184.95, width: .93, height: .82, wrap: '#e33554', ribbon: '#ffdf7e', toy: 'duck' },
  { x: -8.84, z: -184.05, width: .73, height: .53, wrap: '#ff92b7', ribbon: '#fff6ce', toy: 'pig' },
  { x: -7.18, z: -184, width: 1.03, height: .75, wrap: '#108480', ribbon: '#ffd85d', toy: 'snowbunny' },
  { x: -5.58, z: -184.97, width: .72, height: .56, wrap: '#f3c046', ribbon: '#d02245', toy: 'pickle' },
] as const
export type Present = typeof PRESENTS[number]
export const REWRAP_MS = 9000
export const UNWRAP_EVENT = 'christmas_unwrap'

/** A single button press opens just the nearest available box, even where their ranges overlap. */
export function closestPresent(player: { x: number; y: number; z: number } | undefined,
  floor: number, opened: readonly number[], now: number) {
  if (!player || !(player.y >= floor + .4 && player.y <= floor + 4)) return -1
  let closest = -1
  let distance = 2.45
  for (let i = 0; i < PRESENTS.length; i++) {
    if (now - opened[i] < REWRAP_MS) continue
    const gift = PRESENTS[i]
    const gap = Math.hypot(player.x - gift.x, player.z - gift.z)
    if (gap < distance) {
      closest = i
      distance = gap
    }
  }
  return closest
}

/** The server echoes events to their sender. Use local time for animations and deduplicate echoes. */
export function createPresentState() {
  const opened = PRESENTS.map(() => -Infinity)
  const seen = new Set<string>()
  function receive(message: unknown, now: number) {
    if (!message || typeof message !== 'object') return false
    const event = message as { event_type?: string; id?: string; gift?: number }
    const { id, gift } = event
    if (event.event_type !== UNWRAP_EVENT || typeof id !== 'string' || !id || id.length > 120 ||
      typeof gift !== 'number' || !Number.isInteger(gift) || gift < 0 || gift >= PRESENTS.length || seen.has(id)) return false
    seen.add(id)
    if (seen.size > 48) seen.delete(seen.values().next().value!)
    if (now - opened[gift] < REWRAP_MS) return false
    opened[gift] = now
    return true
  }
  return { opened, receive }
}
