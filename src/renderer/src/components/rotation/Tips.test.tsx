import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Tips } from './Tips'

describe('Tips', () => {
  it('renders one list item per tip, no separators, and bolds **x**', () => {
    const { container } = render(<Tips tips={['**a** b', 'c']} />)
    const list = container.firstElementChild!
    expect(list.tagName).toBe('UL')
    const items = Array.from(list.children)
    expect(items.map((li) => li.tagName)).toEqual(['LI', 'LI'])
    expect(items.map((li) => li.textContent)).toEqual(['a b', 'c'])
    expect(list.textContent).not.toContain('·')
    const bolds = container.querySelectorAll('b')
    expect(bolds).toHaveLength(1)
    expect(bolds[0]?.textContent).toBe('a')
  })

  it('bolds each **x** pair on its own, not everything between the outer markers', () => {
    const { container } = render(<Tips tips={['**a** and **b**']} />)
    const bolds = Array.from(container.querySelectorAll('b')).map((b) => b.textContent)
    expect(bolds).toEqual(['a', 'b'])
    expect(container.querySelector('li')?.textContent).toBe('a and b')
  })

  it('leaves an unclosed ** as plain text', () => {
    const { container } = render(<Tips tips={['2 ** 3']} />)
    expect(container.querySelector('b')).toBeNull()
    expect(container.querySelector('li')?.textContent).toBe('2 ** 3')
  })

  it('keeps markup in the text literal, no HTML injection', () => {
    const { container } = render(<Tips tips={['x <i>y</i> **z**']} />)
    expect(container.querySelector('i')).toBeNull()
    expect(container.querySelector('li')?.textContent).toBe('x <i>y</i> z')
  })
})
