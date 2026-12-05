import { act } from '@testing-library/react'
import { vi, type Mock } from 'vitest'

type Callback = ResizeObserverCallback

export type FakeObserver = { observe: Mock; disconnect: Mock; callback: Callback }

// jsdom has no ResizeObserver. This puts a fake on globalThis; fire() runs every observer that
// has not disconnected, and created lists them all.
export function stubResizeObserver(): { created: FakeObserver[]; fire(): void } {
  const created: FakeObserver[] = []
  const live = new Set<FakeObserver>()
  class Fake {
    observe = vi.fn()
    disconnect = vi.fn(() => {
      live.delete(this)
    })
    constructor(public callback: Callback) {
      created.push(this)
      live.add(this)
    }
  }
  globalThis.ResizeObserver = Fake as unknown as typeof ResizeObserver
  return {
    created,
    fire: () => act(() => live.forEach((o) => o.callback([], o as unknown as ResizeObserver)))
  }
}
