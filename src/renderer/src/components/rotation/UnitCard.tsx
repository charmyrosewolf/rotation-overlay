import type { Unit } from '../../data/schema'
import { cx } from '../../styles/cx'
import { Note } from './Note'
import { StepRow } from './StepRow'
import * as styles from './UnitCard.css'

type Props = {
  unit: Unit
  position: number
  marked: boolean
  onClick: () => void
  compact?: boolean
}

export function UnitCard({ unit, position, marked, onClick, compact = false }: Props) {
  // compact trusts the summary; a unit without one keeps its steps so the card is not empty
  const short = compact && Boolean(unit.summary)
  const cls = cx(styles.card, marked && styles.marked, unit.element && styles.edge[unit.element])
  return (
    <section className={cls} onClick={onClick}>
      <h2 className={cx(styles.title, compact && styles.titleCompact)}>
        <span className={styles.who}>
          <span className={styles.position}>{position}</span>
          {unit.icon} {unit.name}
        </span>
        {unit.summary ? (
          <small className={cx(styles.summary, compact && styles.summaryCompact)}>
            {unit.summary}
          </small>
        ) : null}
      </h2>
      {!short && (
        <ul className={styles.rows}>
          {unit.steps.map((step, i) => (
            <StepRow key={i} step={step} n={unit.steps.length > 1 ? i + 1 : undefined} />
          ))}
        </ul>
      )}
      {unit.note && !compact ? <Note text={unit.note} block /> : null}
    </section>
  )
}
