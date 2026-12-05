// Types only: both tsconfigs include this file, so no runtime imports here.

// starter: the app's own rotations/ folder; user: the folder under the user-data folder
export type Source = 'starter' | 'user'

// file: path under the source's folder with forward slashes on every OS, e.g. 'wuwa/x.json'
export type RawFile = { file: string; text: string; source: Source }

export type OverlayApi = {
  fit(height: number): void
  rotations: {
    list(): Promise<RawFile[]>
    onChange(cb: (files: RawFile[]) => void): () => void
    openFolder(): void
    edit(id: string): void
  }
}
