import { act } from '@testing-library/react'
import { vi, type Mock } from 'vitest'
import type { OverlayApi, RawFile } from '../../../preload/api'
import { stubResizeObserver } from './resizeObserver'

// spelled out: declaration emit (composite) cannot name vitest's inferred mock type
type Installed = {
  overlay: OverlayApi & { fit: Mock }
  off: Mock
  push(files: RawFile[]): void
  resize(): void
}

// Puts a stub on window.overlay (the test deletes it afterwards). list() is the one given;
// onChange keeps the latest callback and hands it back as push(), and off is its unsubscribe.
// It also fakes ResizeObserver, which the window fit needs; resize() fires it.
export function installOverlay(list: OverlayApi['rotations']['list'] = async () => []): Installed {
  let pushed: (files: RawFile[]) => void = () => {
    throw new Error('not subscribed')
  }
  const off = vi.fn()
  const overlay = {
    fit: vi.fn(),
    rotations: {
      list,
      onChange: (cb: (files: RawFile[]) => void) => {
        pushed = cb
        return off
      },
      openFolder: vi.fn(),
      edit: vi.fn()
    }
  } satisfies OverlayApi
  window.overlay = overlay
  const observers = stubResizeObserver()
  return {
    overlay,
    off,
    push: (files: RawFile[]) => act(() => pushed(files)),
    resize: observers.fire
  }
}
