import type { FileProblem, GameGroup } from '../../data/loadRotations'
import { pop } from '../../App.css'
import { cx } from '../../styles/cx'
import { FileError } from '../rotation/FileError'
import * as styles from './Picker.css'

const warning = (n: number) => `⚠ ${n}`

type ProblemsProps = { problems: FileProblem[] }

function Problems({ problems }: ProblemsProps) {
  return (
    <div className={styles.problems}>
      {problems.map((problem) => (
        <FileError key={problem.file} problem={problem} />
      ))}
    </div>
  )
}

type OpenFolderProps = { onOpen(): void }

function OpenFolder({ onOpen }: OpenFolderProps) {
  return (
    <button
      type="button"
      className={cx(pop, styles.folder)}
      title="open the folder your own rotations live in"
      onClick={onOpen}
    >
      📂 My rotations
    </button>
  )
}

type GameListProps = {
  games: GameGroup[]
  other: FileProblem[]
  onPick(game: string): void
  onOpenFolder?: () => void
}

export function GameList({ games, other, onPick, onOpenFolder }: GameListProps) {
  if (games.length === 0 && other.length === 0) {
    return (
      <>
        <p className={styles.empty}>No rotations found in rotations/</p>
        {onOpenFolder && <OpenFolder onOpen={onOpenFolder} />}
      </>
    )
  }
  return (
    <div className={styles.picker}>
      {games.map((game) => (
        <button key={game.id} type="button" className={styles.item} onClick={() => onPick(game.id)}>
          <span className={styles.name}>{game.name}</span>
          <span className={styles.count}>
            {game.teams.length} {game.teams.length === 1 ? 'team' : 'teams'}
          </span>
          {game.errors.length > 0 && (
            <span className={styles.badge}>{warning(game.errors.length)}</span>
          )}
        </button>
      ))}
      {other.length > 0 && (
        <>
          <h2 className={styles.heading}>Other</h2>
          <Problems problems={other} />
        </>
      )}
      {onOpenFolder && <OpenFolder onOpen={onOpenFolder} />}
    </div>
  )
}

type TeamListProps = {
  group: GameGroup
  activeTeamId?: string
  onPick(teamId: string): void
  onBack?: () => void
  onOpenFolder?: () => void
}

export function TeamList({ group, activeTeamId, onPick, onBack, onOpenFolder }: TeamListProps) {
  return (
    <div className={styles.picker}>
      <div className={styles.head}>
        {/* no count: the group's errors are listed below, so the badge would repeat them */}
        {onBack && <BackButton errorCount={0} onClick={onBack} />}
        <h2 className={styles.heading}>{group.name}</h2>
      </div>
      {group.teams.map((team) => (
        <button
          key={team.id}
          type="button"
          className={cx(styles.item, team.id === activeTeamId && styles.active)}
          aria-current={team.id === activeTeamId ? 'true' : undefined}
          onClick={() => onPick(team.id)}
        >
          <span className={styles.name}>{team.label}</span>
          {team.source === 'user' && <span className={styles.count}>yours</span>}
        </button>
      ))}
      {group.errors.length > 0 && <Problems problems={group.errors} />}
      {onOpenFolder && <OpenFolder onOpen={onOpenFolder} />}
    </div>
  )
}

type BackButtonProps = { errorCount: number; onClick(): void }

export function BackButton({ errorCount, onClick }: BackButtonProps) {
  return (
    <button type="button" className={styles.back} title="back to the picker" onClick={onClick}>
      ‹
      {errorCount > 0 && <span className={styles.badge}>{warning(errorCount)}</span>}
    </button>
  )
}
