import type { ReactNode } from 'react'
import * as styles from './Heading.css'

export function Heading({ children }: { children: ReactNode }) {
  return <h1 className={styles.heading}>{children}</h1>
}
