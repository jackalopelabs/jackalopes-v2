import { DEFAULT_MIX, readDesk, type Desk, type Mix } from './party-dmx'
import { PARTY_TRACKS, PLAYLIST_MS, partyPosition } from './party-dance'
import type { createBedtime } from './bedside-lamps'
import { DEPART_MS, HOME_MS, CUT_MS, NEXT_VISIT_MS, RESTORE_MS, trapArrival, readRaid, type Raid } from './grouch-timing'
import { santaStartForSwitch } from './santa-timing'
import { readSnare, type Snare } from './ribbon-snare'
import type { PartyPoint } from './cave-party-room'

/** Independent room register. Logical versions avoid client clock skew; actor breaks ties. */
export type CavePartyState = { on: boolean; revision: number; actor: string; startedAt?: number; santaStart?: number; raid?: Raid }
export const INITIAL_CAVE_PARTY: CavePartyState = { on: false, revision: 0, actor: '' }
function switchEvents(channel: string) {
  return { set: channel + '_set', request: channel + '_request', snapshot: channel + '_snapshot' }
}
export const PARTY_EVENTS = switchEvents('cave_party')

export function applyCavePartyState(current: CavePartyState, candidate: unknown): CavePartyState {
  if (!candidate || typeof candidate !== 'object') return current
  const next = candidate as CavePartyState
  if (typeof next.on !== 'boolean' || !Number.isSafeInteger(next.revision) || next.revision < 1 ||
    typeof next.actor !== 'string' || !next.actor || next.actor.length > 120) return current
  if (next.revision < current.revision || (next.revision === current.revision && next.actor <= current.actor)) return current
  // Playback time travels in late-join snapshots, but never decides whose switch update wins.
  const result: CavePartyState = { on: next.on, revision: next.revision, actor: next.actor }
  if (next.on && typeof next.startedAt === 'number' && Number.isSafeInteger(next.startedAt) && next.startedAt > 0)
    result.startedAt = next.startedAt
  if (typeof next.santaStart === 'number' && Number.isSafeInteger(next.santaStart) && next.santaStart >= 0 && next.santaStart <= Date.now() + 5000)
    result.santaStart = next.santaStart
  const raid = readRaid(next.raid, Date.now())
  if (raid) {
    // Track skips and switch presses can race the lure or its outcome.
    if (current.raid?.start === raid.start) {
      if (current.raid.defeat && !raid.defeat) raid.defeat = current.raid.defeat
      if (current.raid.baitAt && !raid.baitAt) raid.baitAt = current.raid.baitAt
    }
    result.raid = raid
  }
  return result
}

type PartyEvent = { event_type: string; state?: unknown; desk?: unknown; snare?: unknown; target?: string; player?: string }
/** The same peer request/snapshot relay as the sauna, with its own event namespace. */
export function createCavePartyPeer(actor: string, send: (event: PartyEvent) => void,
  playerId: () => string | null | undefined, changed: (state: CavePartyState) => void) {
  return createCaveSwitchPeer('cave_party', actor, send, playerId, changed)
}

export type SwitchChannel = 'cave_party' | 'everly_lamp' | 'daddy_lamp'

/** Each switch has its own sequence, so toggling a lamp never overwrites the music or another lamp. */
export function createCaveSwitchPeer(channel: SwitchChannel, actor: string, send: (event: PartyEvent) => void,
  playerId: () => string | null | undefined, changed: (state: CavePartyState) => void,
  bedtime?: ReturnType<typeof createBedtime>) {
  const events = switchEvents(channel)
  let desk: Desk = { ...DEFAULT_MIX, revision: 0, actor: '' }
  let snare: Snare | undefined
  let state = { ...INITIAL_CAVE_PARTY, on: channel !== 'cave_party' }
  const accept = (candidate: unknown, snapshot = false) => {
    const next = applyCavePartyState(state, candidate)
    if (next !== state) {
      state = next
      if (channel !== 'cave_party') bedtime?.update(channel, next, snapshot)
      changed(next)
    } else if (channel === 'cave_party' && state.raid && !state.raid.defeat) {
      // A losing simultaneous update can still contain the outcome.
      const other = readRaid((candidate as CavePartyState | null)?.raid, Date.now())
      if (other?.start === state.raid.start && (other.defeat || (other.baitAt && !state.raid.baitAt))) {
        const raid = { ...state.raid }
        if (other.baitAt) raid.baitAt ??= other.baitAt
        if (other.defeat) raid.defeat = other.defeat
        state = { ...state, raid }
      }
    }
  }
  function publish(update: Partial<CavePartyState>) {
    if (state.revision >= Number.MAX_SAFE_INTEGER) return
    accept({ ...state, ...update, revision: state.revision + 1, actor })
    send({ event_type: events.set, state, snare })
  }
  return {
    get state() { return state },
    get desk() { return desk },
    get snare() { return snare?.spent ? undefined : snare },
    baitTrap() {
      if (channel !== 'cave_party') return
      const now = Date.now(), raid = state.raid
      if (raid?.baitAt && !raid.defeat) return
      // Keep the current descent, or call him from home with no idle wait.
      const trip = raid && !raid.defeat && now - raid.start < HOME_MS
        ? raid : { start: now - DEPART_MS, pausedMs: raid?.pausedMs }
      publish({ raid: { ...trip, baitAt: Math.max(now, trip.start) } })
    },
    placeSnare(point: PartyPoint) {
      if (channel !== 'cave_party') return
      const now = Date.now()
      const next = readSnare(snare, { ...point, at: now, actor, revision: (snare?.revision ?? 0) + 1, spent: false }, now)
      if (next === snare) return
      snare = next
      send({ event_type: 'cave_party_snare', snare })
    },
    mix(update: Partial<Mix>) {
      if (channel !== 'cave_party' || !state.on) return
      const next = readDesk(desk, { ...desk, ...update, revision: desk.revision + 1, actor })
      if (next === desk) return
      desk = next
      send({ event_type: 'cave_party_lights', desk })
    },
    set(on: boolean) {
      if (state.on === on) return
      if (channel !== 'cave_party') return publish({ on })
      const now = Date.now()
      const resume = state.raid?.pausedMs ?? 0
      const raid = on && (!state.raid || now - state.raid.start >= RESTORE_MS)
        ? { start: now } : state.raid && { ...state.raid, pausedMs: undefined }
      publish({ on, startedAt: on ? now - resume : undefined, raid, santaStart: santaStartForSwitch(now, state) })
    },
    skip(direction: -1 | 1) {
      if (channel !== 'cave_party' || !state.on) return
      const now = Date.now()
      const { index } = partyPosition(now - (state.startedAt ?? now))
      const next = PARTY_TRACKS[(index + direction + PARTY_TRACKS.length) % PARTY_TRACKS.length]
      // Publish an absolute playhead so echoes cannot skip twice. Use the next
      // loop for track one to keep dancers on the floor through the wrap.
      publish({ startedAt: now - (next.start || PLAYLIST_MS) })
    },
    tickRaid(now: number, catchTime?: (snare: Snare, raid: Raid) => number | undefined) {
      if (channel !== 'cave_party') return
      const raid = state.raid
      const age = raid ? now - raid.start : 0
      const press = bedtime?.consume()
      const baited = raid?.baitAt && !raid.defeat
      if (baited && age >= HOME_MS && !trapArrival(raid))
        return publish({ raid: { start: now - DEPART_MS, baitAt: now, pausedMs: raid.pausedMs } })
      const visit = press && press !== raid?.bedtime ? press :
        raid?.again && !raid.defeat && age >= HOME_MS ? raid.bedtime : undefined
      if (visit && !baited) {
        // Never rewind a moving character. If he's leaving with the gifts,
        // finish the climb and launch again as soon as he reaches his den.
        if (raid && !raid.defeat && age >= 21000 && age < HOME_MS) {
          if (age >= 42000) return publish({ raid: { ...raid, bedtime: visit, again: true } })
        } else {
          const descending = raid && !raid.defeat && age >= DEPART_MS && age < 21000
          const start = descending ? raid.start : now - DEPART_MS
          return publish({ raid: state.on ? { start, bedtime: visit } :
            { start, bedtime: visit, quiet: true, cut: true, pausedMs: raid?.pausedMs } })
        }
      }
      if (!raid) return
      if (state.on && age >= NEXT_VISIT_MS) return publish({ raid: { start: now } })
      const arrival = trapArrival(raid)
      if (snare && !snare.spent && !raid.defeat && age < RESTORE_MS && catchTime) {
        const at = catchTime(snare, raid)
        // Resolve in route order, even if a slow frame crosses the switch deadline.
        if (at !== undefined && at <= now && (arrival ? at < arrival :
          raid.cut || at <= raid.start + CUT_MS || age >= CUT_MS + 1600)) {
          snare = { ...snare, spent: true }
          return publish({ raid: { ...raid, defeat: { at, snared: true } } })
        }
      }
      if (arrival && !raid.defeat) {
        if (now >= arrival) publish({ raid: { ...raid, defeat: { at: arrival, trapped: true } } })
        return
      }
      if (raid.cut || raid.defeat || age < CUT_MS || age >= CUT_MS + 1600) return
      // Only the thief pauses the playlist. Manual switches retain their normal restart.
      const pausedMs = state.on && state.startedAt ? Math.max(0, now - state.startedAt) : undefined
      publish({ on: false, startedAt: undefined, santaStart: santaStartForSwitch(now, state),
        raid: { ...raid, cut: true, pausedMs } })
    },
    defeat(at: number, shark?: number) {
      if (channel !== 'cave_party' || (shark !== undefined && !state.on)) return
      const raid = state.raid && at - state.raid.start < RESTORE_MS ? state.raid : { start: at }
      if (raid.defeat || at < raid.start) return
      publish({ raid: { ...raid, defeat: { at, shark } } })
    },
    request() { send({ event_type: events.request }) },
    receive(candidate: unknown) {
      if (!candidate || typeof candidate !== 'object') return
      const event = candidate as PartyEvent
      if (event.event_type === events.set) accept(event.state)
      const snapshot = event.event_type === events.snapshot && !!event.target && event.target === playerId()
      if (channel === 'cave_party' && (snapshot || event.event_type === events.set || event.event_type === 'cave_party_snare'))
        snare = readSnare(snare, event.snare, Date.now())
      if (snapshot) accept(event.state, true)
      if (channel === 'cave_party' && (snapshot || event.event_type === 'cave_party_lights')) desk = readDesk(desk, event.desk)
      if (event.event_type === events.request && typeof event.player === 'string' &&
        event.player && event.player.length <= 120 && event.player !== playerId()) {
        send({ event_type: events.snapshot, target: event.player, state, snare, desk: channel === 'cave_party' ? desk : undefined })
      }
    },
  }
}

/** Consume the edge even when away/hidden: walking into range while held cannot toggle. */
export function createPartySwitchLatch() {
  let held = false
  return (down: boolean, near: boolean, visible: boolean) => {
    const edge = down && !held
    held = down
    return edge && near && visible
  }
}

export function stepPartyBlend(current: number, on: boolean, delta: number): number {
  const dt = Math.max(0, Math.min(.1, Number.isFinite(delta) ? delta : 0))
  const next = current + ((on ? 1 : 0) - current) * (1 - Math.exp(-dt / .55))
  return Math.abs(next - (on ? 1 : 0)) < .001 ? (on ? 1 : 0) : next
}
