import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { IPC } from '../shared/ipc'
import { WINDOW_SIZE } from '../shared/window'
import { editTarget, listSources, watchSources } from './rotations'
import { fitHeight, nextWidth } from './windowSize'

let stopWatching: (() => void) | undefined

// the app's own rotations; packaging changes this one line
const starterDir = (): string => join(app.getAppPath(), 'rotations')
// the user's rotations; an app update leaves this folder alone
const userDir = (): string => join(app.getPath('userData'), 'rotations')

// the user folder, with an empty subfolder per game folder the starter has
function makeUserDir(starter: string, user: string): void {
  try {
    mkdirSync(user, { recursive: true })
    for (const e of readdirSync(starter, { withFileTypes: true })) {
      if (e.isDirectory()) mkdirSync(join(user, e.name), { recursive: true })
    }
  } catch (e) {
    console.error(`could not set up ${user}:`, e)
  }
}

function createWindow(): void {
  const win = new BrowserWindow({
    ...WINDOW_SIZE,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    alwaysOnTop: true,
    maximizable: false, // double-clicking the drag bar would otherwise maximise
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })
  win.setAlwaysOnTop(true, 'screen-saver') // stays over borderless games

  let width: number = WINDOW_SIZE.width
  ipcMain.on(IPC.fit, (_e, content: unknown) => {
    const height = fitHeight(Number(content), WINDOW_SIZE.height)
    const [w] = win.getSize()
    if (height === undefined || w === undefined) return
    width = nextWidth(width, w)
    win.setSize(width, height)
  })

  const dirs = { starter: starterDir(), user: userDir() }
  ipcMain.handle(IPC.rotationsList, () => listSources(dirs))
  ipcMain.on(IPC.rotationsOpenFolder, () => {
    void shell.openPath(dirs.user)
  })
  ipcMain.on(IPC.rotationsEdit, (_e, id: unknown) => {
    editTarget(dirs, id).then(
      (path) => {
        if (path) shell.showItemInFolder(path)
      },
      (e: unknown) => console.error('rotation edit failed:', e)
    )
  })
  // make the dirs first: watching a missing one is a silent no-op, so a dir created later would
  // never be watched. A failure here leaves the list static.
  makeUserDir(dirs.starter, dirs.user)
  try {
    mkdirSync(dirs.starter, { recursive: true })
    stopWatching = watchSources(dirs, (files) => win.webContents.send(IPC.rotationsChanged, files))
  } catch (e) {
    console.error('rotation watch off:', e)
  }

  // electron-vite sets this under `dev` only; a build loads its own html
  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (devUrl) void win.loadURL(devUrl)
  else void win.loadFile(join(import.meta.dirname, '../renderer/index.html'))
}

void app.whenReady().then(createWindow)
app.on('window-all-closed', () => {
  stopWatching?.()
  app.quit()
})
