import { constants, watch, type FSWatcher } from 'node:fs'
import { copyFile, mkdir, readdir, readFile } from 'node:fs/promises'
import { dirname, join, sep } from 'node:path'
import type { RawFile, Source } from '../preload/api'

type Listed = Omit<RawFile, 'source'>
export type Dirs = Record<Source, string>
const SOURCES: Source[] = ['starter', 'user']

export async function listRotations(dir: string): Promise<Listed[]> {
  let entries: string[]
  try {
    entries = await readdir(dir, { recursive: true })
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw e
  }
  // ids use '/' on every OS so a stored selection means the same thing in browser and Electron
  const ids = entries
    .filter((p) => p.endsWith('.json'))
    .map((p) => p.split(sep).join('/'))
    .sort()
  return Promise.all(
    ids.map(async (file) => ({ file, text: await readFile(join(dir, file), 'utf8') }))
  )
}

export function watchRotations(
  dir: string,
  onChange: (files: Listed[]) => void,
  debounceMs = 150
): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined
  let stopped = false
  let latest = 0 // lists can resolve out of order; only the newest call may push
  let watcher: FSWatcher
  try {
    watcher = watch(dir, { recursive: true }, () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const mine = ++latest
        // a failed read (file caught mid-rename) is retried by the next event
        listRotations(dir).then(
          (files) => {
            if (!stopped && mine === latest) onChange(files)
          },
          (e) => {
            if (!stopped) console.error(`rotation list failed for ${dir}:`, e)
          }
        )
      }, debounceMs)
    })
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return () => {}
    throw e
  }
  watcher.on('error', (e) => {
    console.error(`rotation watcher failed for ${dir}:`, e)
    clearTimeout(timer) // a dead watcher must not push a list armed before it died
    watcher.close()
  })
  return () => {
    stopped = true
    clearTimeout(timer)
    watcher.close()
  }
}

const tag = (files: Listed[], source: Source): RawFile[] => files.map((f) => ({ ...f, source }))

export async function listSources(dirs: Dirs): Promise<RawFile[]> {
  const [starter, user] = await Promise.all(SOURCES.map((s) => listRotations(dirs[s])))
  return [...tag(starter!, 'starter'), ...tag(user!, 'user')]
}

// Watches both folders; a change in one pushes both lists together.
export function watchSources(
  dirs: Dirs,
  onChange: (files: RawFile[]) => void,
  debounceMs = 150
): () => void {
  const latest: Partial<Record<Source, Listed[]>> = {}
  let stopped = false
  let pushes = 0 // an older push that resolves late must not overwrite a newer one
  const stops = SOURCES.map((source) => {
    const other = source === 'starter' ? 'user' : 'starter'
    return watchRotations(
      dirs[source],
      async (files) => {
        latest[source] = files
        const mine = ++pushes
        try {
          // the other folder may not have changed yet, so list it once
          // fill only an empty slot: the other watcher may have stored a newer list meanwhile
          const listed = latest[other] ?? (await listRotations(dirs[other]))
          latest[other] ??= listed
        } catch (e) {
          if (!stopped) console.error(`rotation list failed for ${dirs[other]}:`, e)
          return
        }
        if (stopped || mine !== pushes) return
        onChange([...tag(latest.starter!, 'starter'), ...tag(latest.user!, 'user')])
      },
      debounceMs
    )
  })
  return () => {
    stopped = true
    for (const stop of stops) stop()
  }
}

// The user's file for a team id, for the app to reveal. A starter team is copied there first,
// never over an existing file. Paths come from the listed entry, never from the id.
export async function editTarget(dirs: Dirs, id: unknown): Promise<string | undefined> {
  if (typeof id !== 'string') return undefined
  const want = `${id}.json`
  const files = await listSources(dirs)
  const mine = files.find((f) => f.source === 'user' && f.file === want)
  if (mine) return join(dirs.user, mine.file)
  const starter = files.find((f) => f.source === 'starter' && f.file === want)
  if (!starter) return undefined
  const dest = join(dirs.user, starter.file)
  await mkdir(dirname(dest), { recursive: true })
  try {
    await copyFile(join(dirs.starter, starter.file), dest, constants.COPYFILE_EXCL)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
  }
  return dest
}
