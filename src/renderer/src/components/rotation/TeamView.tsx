import { useState } from 'react'
import { pop } from '../../App.css'
import type { Team } from '../../data/loadRotations'
import type { Variant } from '../../data/schema'
import { cx } from '../../styles/cx'
import { Heading } from '../heading/Heading'
import { Tabs } from '../nav/Tabs'
import * as styles from './TeamView.css'
import { Tips } from './Tips'
import { UnitCard } from './UnitCard'

type Props = {
  team: Team
  variant: Variant
  onSelectVariant(id: string): void
  compact?: boolean
  onEdit?: () => void
}

type UnitsProps = { variant: Variant; compact: boolean }

// Holds the mark. TeamView keys it on team + variant, so a switch remounts it unmarked.
function Units({ variant, compact }: UnitsProps) {
  const [marked, setMarked] = useState<number | null>(null)
  return (
    <>
      {variant.units.map((unit, i) => (
        <UnitCard
          key={i}
          unit={unit}
          position={i + 1}
          marked={marked === i}
          compact={compact}
          onClick={() => setMarked(i)}
        />
      ))}
    </>
  )
}

export function TeamView({ team, variant, onSelectVariant, compact = false, onEdit }: Props) {
  return (
    <div>
      <Heading>{team.label}</Heading>
      {/* nothing to switch between with one variant */}
      {team.variants.length > 1 && (
        <Tabs items={team.variants} activeId={variant.id} onSelect={onSelectVariant} />
      )}
      <Units key={JSON.stringify([team.id, variant.id])} variant={variant} compact={compact} />
      {!compact && variant.tips?.length ? <Tips tips={variant.tips} /> : null}
      {!compact && onEdit && (
        <button
          type="button"
          className={cx(pop, styles.edit)}
          title={
            team.source === 'user'
              ? "show this rotation's file in your folder"
              : 'copy this rotation to your folder and show the file'
          }
          onClick={onEdit}
        >
          {team.source === 'user' ? '📄 Show file' : '✏️ Edit a copy'}
        </button>
      )}
    </div>
  )
}
