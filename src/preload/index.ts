import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC } from '../shared/ipc'
import type { OverlayApi, RawFile } from './api'

const api: OverlayApi = {
  fit: (height) => ipcRenderer.send(IPC.fit, height),
  rotations: {
    list: () => ipcRenderer.invoke(IPC.rotationsList),
    openFolder: () => ipcRenderer.send(IPC.rotationsOpenFolder),
    edit: (id) => ipcRenderer.send(IPC.rotationsEdit, id),
    onChange(cb) {
      // wrapped so the event object never crosses the bridge, and so off() has a handle
      const listener = (_e: IpcRendererEvent, files: RawFile[]) => cb(files)
      ipcRenderer.on(IPC.rotationsChanged, listener)
      return () => {
        ipcRenderer.removeListener(IPC.rotationsChanged, listener)
      }
    }
  }
}

contextBridge.exposeInMainWorld('overlay', api)
