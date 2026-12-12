import { useEffect, useMemo, useRef } from 'react'
import { useCaveAtmosphere } from './CaveAtmosphere'
import { createCaveSwitchPeer, type SwitchChannel } from './cave-party-state'

export type PartyNetwork = {
  getPlayerId(): string | null
  sendMessage(message: unknown): unknown
  on(event: string, listener: (...args: any[]) => void): unknown
  off(event: string, listener: (...args: any[]) => void): unknown
}

export function useCaveSwitchPeer(channel: SwitchChannel, setOn: (on: boolean) => void, network?: PartyNetwork | false) {
  const bedtime = useCaveAtmosphere()?.bedtime
  const manager = useRef<PartyNetwork | undefined>()
  const peer = useMemo(() => createCaveSwitchPeer(channel, channel + '-' + Date.now() + '-' + Math.random().toString(36).slice(2),
    event => manager.current?.sendMessage({ type: 'game_event', event }),
    () => manager.current?.getPlayerId(), state => setOn(state.on), bedtime), [channel, setOn, bedtime])
  useEffect(() => {
    if (network === false) return
    let retries: ReturnType<typeof setTimeout>[] = []
    const request = () => {
      retries.forEach(clearTimeout)
      peer.request()
      retries = [750, 2500, 7000].map(delay => setTimeout(() => peer.request(), delay))
    }
    const detach = () => {
      manager.current?.off('game_event', peer.receive)
      manager.current?.off('initialized', request)
      manager.current?.off('connected', request)
      retries.forEach(clearTimeout); retries = []
    }
    const bind = () => {
      const next = network || (window as unknown as { connectionManager?: PartyNetwork }).connectionManager
      if (next === manager.current) return
      detach(); manager.current = next
      if (!next) return
      next.on('game_event', peer.receive)
      next.on('initialized', request)
      next.on('connected', request)
      request()
    }
    bind()
    const poll = setInterval(bind, 500)
    return () => { clearInterval(poll); detach(); manager.current = undefined }
  }, [network, peer])
  return peer
}
