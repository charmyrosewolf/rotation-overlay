import { pop } from '../../App.css'
import { GAMES } from '../../data/games'
import { cx } from '../../styles/cx'
import { ActionChip } from '../rotation/ActionChip'
import * as styles from './Legend.css'

type Props = { game: string; open: boolean; onToggle(): void }

export function Legend({ game, open, onToggle }: Props) {
  const chips = Object.entries(GAMES[game]?.chips ?? {})
  return (
    <div className={styles.legend}>
      <button
        type="button"
        className={cx(pop, styles.toggle)}
        title={open ? 'hide the key legend' : 'show the key legend'}
        aria-expanded={open}
        onClick={onToggle}
      >
        {open ? 'Keys ▾' : 'Keys ▸'}
      </button>
      {open &&
        chips.map(([type, def]) => (
          <ActionChip
            key={type}
            chip={{ type, label: def.label, key: def.key }}
            title={def.title}
            small
          />
        ))}
    </div>
  )
}
