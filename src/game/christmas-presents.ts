export const PRESENTS = [
  { x: -10.45, z: -184.95, width: .93, height: .82, wrap: '#e33554', ribbon: '#ffdf7e', toy: 'duck' },
  { x: -8.84, z: -184.05, width: .73, height: .53, wrap: '#ff92b7', ribbon: '#fff6ce', toy: 'pig' },
  { x: -7.18, z: -184, width: 1.03, height: .75, wrap: '#108480', ribbon: '#ffd85d', toy: 'snowbunny' },
  { x: -5.58, z: -184.97, width: .72, height: .56, wrap: '#f3c046', ribbon: '#d02245', toy: 'pickle' },
  // Append only: the index is the gift ID in multiplayer. Leave an aisle to the tree.
  { x: -12.2, z: -184.65, width: .86, height: 1.02, wrap: '#7754dc', ribbon: '#ffd466', toy: 'axolotl' },
  { x: -14.05, z: -183.55, width: .97, height: .59, wrap: '#20bca7', ribbon: '#fff3cc', toy: 'octopus' },
  { x: -12.12, z: -181.12, width: .79, height: .71, wrap: '#ff723c', ribbon: '#fff2cb', toy: 'pancakes' },
  { x: -10.22, z: -179.75, width: 1.02, height: .84, wrap: '#eb4c9e', ribbon: '#94f6fc', toy: 'kittycorn' },
  { x: -3.8, z: -184.65, width: .88, height: .93, wrap: '#337bd7', ribbon: '#c9faff', toy: 'penguin' },
  { x: -1.95, z: -183.55, width: .93, height: .62, wrap: '#ab3fc9', ribbon: '#acf65d', toy: 'saucer' },
  { x: -3.88, z: -181.12, width: .74, height: .8, wrap: '#ffcb42', ribbon: '#732baf', toy: 'banana' },
  { x: -5.78, z: -179.75, width: .99, height: .73, wrap: '#2caa63', ribbon: '#ff99c5', toy: 'dino' },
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
