import { access, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test } from './app'

const exists = (path: string) =>
  access(path).then(
    () => true,
    () => false
  )

const teamFile = (label: string) =>
  JSON.stringify({
    label,
    variants: [
      {
        id: 'standard',
        label: 'Standard',
        units: [{ icon: '⭐', name: `${label} opener`, steps: [[{ type: 'skill', label: 'Skill' }]] }]
      }
    ]
  })

test('starts on the picker', async ({ overlay }) => {
  const { page } = overlay
  await expect(page.getByRole('button', { name: /Genshin Impact/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Wuthering Waves/ })).toBeVisible()

  await page.getByRole('button', { name: /Genshin Impact/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Genshin Impact' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Alpha Hypercarry' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Echo Quickswap' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'India Resonance' })).toHaveCount(0)

  await page.getByTitle('back to the picker').click()
  await expect(page.getByRole('button', { name: /Genshin Impact/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Wuthering Waves/ })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(0)
})

test('opens a rotation and remembers it', async ({ overlay, launch }) => {
  const { page } = overlay
  await page.getByRole('button', { name: /Genshin Impact/ }).click()
  await page.getByRole('button', { name: 'Alpha Hypercarry' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Alpha Hypercarry' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: /Alpha opener/ })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: /Bravo support/ })).toBeVisible()

  await page.getByRole('button', { name: 'Burst window' }).click()
  await expect(page.getByRole('heading', { level: 2, name: /Charlie burst setup/ })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: /Alpha opener/ })).toHaveCount(0)

  await overlay.close()
  const again = (await launch()).page
  await expect(again.getByRole('heading', { level: 1, name: 'Alpha Hypercarry' })).toBeVisible()
  // the variant is remembered too
  await expect(again.getByRole('heading', { level: 2, name: /Charlie burst setup/ })).toBeVisible()
})

test('window follows content', async ({ overlay }) => {
  const { page } = overlay
  await page.getByRole('button', { name: /Genshin Impact/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Genshin Impact' })).toBeVisible()
  await expect.poll(async () => (await overlay.windowSize()).height).toBeLessThan(760)
  const picker = await overlay.windowSize()
  expect(picker.width).toBe(300)

  await page.getByRole('button', { name: 'Alpha Hypercarry' }).click()
  await expect.poll(async () => (await overlay.windowSize()).height).toBeGreaterThan(picker.height)
  const rotation = await overlay.windowSize()
  expect(rotation.width).toBe(300)
  expect(rotation.height).toBeLessThanOrEqual(760)

  await page.getByTitle('collapse to a bar').click()
  await expect.poll(async () => (await overlay.windowSize()).height).toBeLessThan(100)
  expect((await overlay.windowSize()).width).toBe(300)

  await page.getByTitle('expand').click()
  await expect.poll(async () => (await overlay.windowSize()).height).toBe(rotation.height)
  expect((await overlay.windowSize()).width).toBe(300)
})

test('legend hides and shows, and the choice is remembered', async ({ overlay, launch }) => {
  const { page } = overlay
  await page.getByRole('button', { name: /Genshin Impact/ }).click()
  await page.getByRole('button', { name: 'Alpha Hypercarry' }).click()

  const legendChip = (p: typeof page) => p.getByTitle('Normal Attack', { exact: true })
  await expect(legendChip(page)).toBeVisible()

  await page.getByTitle('hide the key legend').click()
  await expect(legendChip(page)).toHaveCount(0)
  await page.getByTitle('show the key legend').click()
  await expect(legendChip(page)).toBeVisible()

  await page.getByTitle('hide the key legend').click()
  await expect(legendChip(page)).toHaveCount(0)

  await overlay.close()
  const again = (await launch()).page
  await expect(again.getByRole('heading', { level: 1, name: 'Alpha Hypercarry' })).toBeVisible()
  await expect(again.getByTitle('show the key legend')).toBeVisible()
  await expect(legendChip(again)).toHaveCount(0)
})

test('compact view hides the legend and chip rows, and is remembered', async ({
  overlay,
  launch
}) => {
  const { page } = overlay
  await page.getByRole('button', { name: /Genshin Impact/ }).click()
  await page.getByRole('button', { name: 'Alpha Hypercarry' }).click()
  await expect(page.getByRole('button', { name: /Keys/ })).toBeVisible()
  await expect(page.getByText('N3', { exact: true })).toBeVisible()

  await page.getByTitle('compact view').click()
  await expect(page.getByRole('button', { name: /Keys/ })).toHaveCount(0)
  await expect(page.getByTitle('Normal Attack', { exact: true })).toHaveCount(0)
  await expect(page.getByText('N3', { exact: true })).toHaveCount(0)
  // the summary is what's left of a card
  await expect(page.getByText('skill, burst', { exact: true })).toBeVisible()

  await overlay.close()
  const again = (await launch()).page
  await expect(again.getByRole('heading', { level: 1, name: 'Alpha Hypercarry' })).toBeVisible()
  await expect(again.getByTitle('full view')).toBeVisible()
  await expect(again.getByRole('button', { name: /Keys/ })).toHaveCount(0)
  await expect(again.getByText('N3', { exact: true })).toHaveCount(0)
})

test('user folder is set up and opens from the picker', async ({ overlay, userData }) => {
  const rotations = join(userData, 'rotations')
  await expect.poll(() => readdir(rotations).catch(() => [])).toEqual(['genshin', 'wuwa'])

  await overlay.page.getByRole('button', { name: '📂 My rotations' }).click()
  await expect.poll(async () => (await overlay.shellCalls()).openPath).toEqual([rotations])
})

test('Edit a copy puts the team in the user folder', async ({ overlay, userData }) => {
  const { page } = overlay
  const copy = join(userData, 'rotations', 'genshin', 'echo-foxtrot-golf-hotel.json')
  await page.getByRole('button', { name: /Genshin Impact/ }).click()
  await page.getByRole('button', { name: 'Echo Quickswap' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Echo Quickswap' })).toBeVisible()
  expect(await exists(copy)).toBe(false)

  await page.getByRole('button', { name: '✏️ Edit a copy' }).click()

  await expect.poll(() => exists(copy)).toBe(true)
  await expect.poll(async () => (await overlay.shellCalls()).showItemInFolder).toEqual([copy])
  await expect(page.getByRole('button', { name: '📄 Show file' })).toBeVisible()
  await expect(page.getByRole('button', { name: '✏️ Edit a copy' })).toHaveCount(0)

  await page.getByTitle('back to the picker').click()
  const row = page.getByRole('button', { name: /Echo Quickswap/ })
  await expect(row).toContainText('yours')
  await expect(page.getByRole('button', { name: /Alpha Hypercarry/ })).not.toContainText('yours')
})

test('picks up files written to the user folder while running', async ({ overlay, userData }) => {
  const { page } = overlay
  const dir = join(userData, 'rotations', 'genshin')
  await page.getByRole('button', { name: /Genshin Impact/ }).click()
  await expect(page.getByRole('button', { name: 'Alpha Hypercarry' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mike Newcomer' })).toHaveCount(0)

  await expect.poll(() => exists(dir)).toBe(true)
  await writeFile(join(dir, 'mike-november-oscar-papa.json'), teamFile('Mike Newcomer'))
  const added = page.getByRole('button', { name: /Mike Newcomer/ })
  await expect(added).toBeVisible()
  await expect(added).toContainText('yours')

  await writeFile(join(dir, 'quebec-romeo-sierra-tango.json'), '{ "label": nope')
  await expect(page.getByText('genshin/quebec-romeo-sierra-tango.json')).toBeVisible()
  await expect(page.getByText(/^JSON:/)).toBeVisible()
})
