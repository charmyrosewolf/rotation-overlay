import { renderHook } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installOverlay } from '../test/overlay'
import { stubResizeObserver } from '../test/resizeObserver'
import { useFitWindow } from './useFitWindow'

// main.tsx mounts in StrictMode, so mount effects run twice. reactStrictMode does that here; a
// wrapper component rendering <StrictMode> does not, which 'test harness' pins.
const strict = { reactStrictMode: true }

let overlay: ReturnType<typeof installOverlay>['overlay']
let observers: ReturnType<typeof stubResizeObserver>
let bodyHeight: number

beforeEach(() => {
  overlay = installOverlay().overlay
  observers = stubResizeObserver()
  bodyHeight = 37.2
  vi.spyOn(document.body, 'getBoundingClientRect').mockImplementation(
    () => ({ height: bodyHeight }) as DOMRect
  )
})
afterEach(() => {
  delete window.overlay
  vi.restoreAllMocks()
})

describe('test harness', () => {
  it('StrictMode runs a mount effect twice', () => {
    let runs = 0
    renderHook(() => {
      useEffect(() => {
        runs++
      }, [])
    }, strict)
    expect(runs).toBe(2)
  })
})

describe('useFitWindow', () => {
  it('sends the body height rounded up on mount', () => {
    renderHook(() => useFitWindow())
    expect(overlay.fit).toHaveBeenCalledExactlyOnceWith(38)
  })

  it('observes the body', () => {
    renderHook(() => useFitWindow())
    expect(observers.created).toHaveLength(1)
    expect(observers.created[0]?.observe).toHaveBeenCalledWith(document.body)
  })

  it('sends again when the observed height changes', () => {
    renderHook(() => useFitWindow())
    bodyHeight = 120.5
    observers.fire()
    expect(overlay.fit).toHaveBeenCalledTimes(2)
    expect(overlay.fit).toHaveBeenLastCalledWith(121)
  })

  it('does not resend the same height', () => {
    renderHook(() => useFitWindow())
    observers.fire()
    bodyHeight = 37.9 // rounds to the same 38
    observers.fire()
    expect(overlay.fit).toHaveBeenCalledExactlyOnceWith(38)
  })

  it('sends one per height under StrictMode', () => {
    renderHook(() => useFitWindow(), strict)
    expect(overlay.fit).toHaveBeenCalledExactlyOnceWith(38)

    bodyHeight = 90
    observers.fire()
    observers.fire()
    expect(overlay.fit).toHaveBeenCalledTimes(2)
    expect(overlay.fit).toHaveBeenLastCalledWith(90)
  })

  it('sends nothing without window.overlay', () => {
    delete window.overlay
    const before = observers.created.length
    renderHook(() => useFitWindow(), strict)
    expect(observers.created).toHaveLength(before)
    expect(overlay.fit).not.toHaveBeenCalled()
  })

  it('disconnects on unmount and sends nothing after', () => {
    const { unmount } = renderHook(() => useFitWindow())
    unmount()
    expect(observers.created[0]?.disconnect).toHaveBeenCalledTimes(1)

    bodyHeight = 200
    observers.fire()
    expect(overlay.fit).toHaveBeenCalledExactlyOnceWith(38)
  })
})
