import * as styles from './CompactToggle.css'

type Props = { compact: boolean; onToggle(): void }

export function CompactToggle({ compact, onToggle }: Props) {
  return (
    <button
      type="button"
      className={styles.toggle}
      title={compact ? 'full view' : 'compact view'}
      aria-pressed={compact}
      onClick={onToggle}
    >
      ☰
    </button>
  )
}
