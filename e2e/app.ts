import {
  _electron as electron,
  test as base,
  type ElectronApplication,
  type Page
} from '@playwright/test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { appDir } from './global-setup'

type ShellCalls = { openPath: string[]; showItemInFolder: string[] }

export type Overlay = {
  app: ElectronApplication
  page: Page
  windowSize(): Promise<{ width: number; height: number }>
  shellCalls(): Promise<ShellCalls>
  close(): Promise<void>
}

type Fixtures = {
  // a throwaway user-data folder, so the real settings and rotations are never touched
  userData: string
  // launches the app on that folder; call it again after close() to relaunch on the same one
  launch: () => Promise<Overlay>
  overlay: Overlay
}

export const test = base.extend<Fixtures>({
  userData: async ({}, use) => {
    const dir = await mkdtemp(join(tmpdir(), 'rotation-overlay-e2e-'))
    await use(dir)
    await rm(dir, { recursive: true, force: true })
  },

  launch: async ({ userData }, use) => {
    const opened: Overlay[] = []
    await use(async () => {
      const app = await electron.launch({ args: [appDir, `--user-data-dir=${userData}`] })
      // the real calls would open Explorer windows; record the argument instead
      await app.evaluate(({ shell }) => {
        const calls = { openPath: [] as string[], showItemInFolder: [] as string[] }
        ;(globalThis as Record<string, unknown>)['shellCalls'] = calls
        shell.openPath = async (path: string) => {
          calls.openPath.push(path)
          return ''
        }
        shell.showItemInFolder = (path: string) => {
          calls.showItemInFolder.push(path)
        }
      })
      const page = await app.firstWindow()
      let closed = false
      const overlay: Overlay = {
        app,
        page,
        windowSize: () =>
          app.evaluate(({ BrowserWindow }) => {
            const [width = 0, height = 0] = BrowserWindow.getAllWindows()[0]!.getSize()
            return { width, height }
          }),
        shellCalls: () =>
          app.evaluate(() => (globalThis as Record<string, unknown>)['shellCalls'] as ShellCalls),
        close: async () => {
          if (closed) return
          closed = true
          await app.close()
        }
      }
      opened.push(overlay)
      return overlay
    })
    for (const o of opened) await o.close()
  },

  overlay: async ({ launch }, use) => {
    await use(await launch())
  }
})

export { expect } from '@playwright/test'
