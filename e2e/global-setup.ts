import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
export const appDir = join(root, 'e2e', '.app')

// Builds the app into its own folder (never the repo's out/) and sets it up so that
// app.getAppPath() is e2e/.app, which makes e2e/.app/rotations the starter pack.
export default function globalSetup(): void {
  const out = join(appDir, 'out')
  rmSync(appDir, { recursive: true, force: true })
  mkdirSync(appDir, { recursive: true })

  // an absolute outDir: a relative one puts the renderer under src/renderer
  const bin = join(root, 'node_modules', 'electron-vite', 'bin', 'electron-vite.js')
  execFileSync(process.execPath, [bin, 'build', '--outDir', out], { cwd: root, stdio: 'inherit' })

  const pkg = {
    name: 'rotation-overlay-e2e',
    version: '0.0.0',
    type: 'module',
    main: './out/main/index.js'
  }
  writeFileSync(join(appDir, 'package.json'), JSON.stringify(pkg, null, 2))
  cpSync(join(root, 'e2e', 'fixtures', 'rotations'), join(appDir, 'rotations'), {
    recursive: true
  })
}
