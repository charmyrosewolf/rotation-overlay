import { useCallback, useState, type ReactNode } from 'react'
import { WINDOW_SIZE } from '../../shared/window'
import * as styles from './App.css'
import { AppBar } from './components/bar/AppBar'
import { CompactToggle } from './components/bar/CompactToggle'
import { CollapsedBar } from './components/bar/CollapsedBar'
import { Legend } from './components/legend/Legend'
import { BackButton, GameList, TeamList } from './components/picker/Picker'
import { FileError } from './components/rotation/FileError'
import { TeamView } from './components/rotation/TeamView'
import { useFitWindow } from './hooks/useFitWindow'
import { useNavigation, type Shown } from './hooks/useNavigation'
import { useRotations } from './hooks/useRotations'
import { isBoolean, useStoredState } from './hooks/useStoredState'
import { cx } from './styles/cx'

// a popup dodges the browser's minimum width for normal windows
const popOut = () =>
  window.open(
    window.location.href,
    'toa-rot',
    `popup,width=${WINDOW_SIZE.width},height=${WINDOW_SIZE.height}`
  )

function PopOut() {
  return (
    <button
      type="button"
      className={styles.pop}
      title="open in a small popup window"
      onClick={popOut}
    >
      ⧉ pop out
    </button>
  )
}

// only the app can open a folder
const openFolder = () => window.overlay?.rotations.openFolder()
const editTeam = (id: string) => window.overlay?.rotations.edit(id)

function barTitle(shown: Shown): ReactNode {
  switch (shown.screen) {
    case 'rotation': {
      const { team, variant } = shown
      const variantLabel = variant === team.variants[0] ? undefined : variant.label
      return <CollapsedBar teamLabel={team.label} variantLabel={variantLabel} />
    }
    case 'broken':
      return shown.problem.file
    default:
      return 'pick a rotation'
  }
}

export function App() {
  // the preload sets this before any script runs, so it never changes under a mounted app
  const appMode = window.overlay !== undefined
  const loaded = useRotations()
  const { shown, errorCount, pickGame, pickTeam, pickVariant, back } = useNavigation(loaded)
  // not stored: the window always opens expanded
  const [collapsed, setCollapsed] = useState(false)
  const toggle = useCallback(() => setCollapsed((c) => !c), [])
  useFitWindow()
  const [compact, setCompact] = useStoredState('compact', false, isBoolean)
  const [legendOpen, setLegendOpen] = useStoredState('legend', true, isBoolean)

  // the app bar holds it in the app; a browser has no bar, so it heads the top row
  const onTeam = shown.screen === 'rotation' || shown.screen === 'broken'
  // the teams list shows its game's errors itself, so its back button carries no count
  const teamsBack = shown.screen === 'teams' && shown.canBack
  const backButton = onTeam ? (
    <BackButton errorCount={errorCount} onClick={back} />
  ) : (
    teamsBack && <BackButton errorCount={0} onClick={back} />
  )

  // the pop-out stays on the right, with or without a back button before it
  const pickerTop = !appMode && (
    <div className={cx(styles.top, !teamsBack && styles.end)}>
      {teamsBack && backButton}
      <PopOut />
    </div>
  )
  // a broken file has no chips to explain, so it gets no legend, and in the app no row at all
  // the density toggle is for a rotation only; the app bar holds it there, a browser the top row
  const densityToggle = shown.screen === 'rotation' && (
    <CompactToggle compact={compact} onToggle={() => setCompact(!compact)} />
  )
  const teamTop = (legend?: ReactNode) =>
    (legend || !appMode) && (
      <div className={styles.top}>
        {!appMode && backButton}
        {legend}
        {!appMode && densityToggle}
        {!appMode && <PopOut />}
      </div>
    )

  return (
    <div className={cx(appMode ? styles.app : styles.browser, collapsed && styles.collapsed)}>
      {appMode && (
        <AppBar
          leading={backButton}
          actions={densityToggle}
          title={barTitle(shown)}
          collapsed={collapsed}
          onToggle={toggle}
        />
      )}
      {/* hidden, not unmounted, so the marked card outlives a collapse */}
      <div hidden={collapsed}>
        {shown.screen === 'games' && (
          <>
            {pickerTop}
            <GameList
              games={shown.games}
              other={shown.other}
              onPick={pickGame}
              onOpenFolder={appMode ? openFolder : undefined}
            />
          </>
        )}
        {shown.screen === 'teams' && (
          <>
            {pickerTop}
            <TeamList
              group={shown.group}
              activeTeamId={shown.activeTeamId}
              onPick={pickTeam}
              onOpenFolder={appMode ? openFolder : undefined}
            />
          </>
        )}
        {shown.screen === 'rotation' && (
          <>
            {teamTop(
              compact ? undefined : (
                <Legend
                  game={shown.team.game}
                  open={legendOpen}
                  onToggle={() => setLegendOpen(!legendOpen)}
                />
              )
            )}
            <TeamView
              team={shown.team}
              variant={shown.variant}
              onSelectVariant={pickVariant}
              compact={compact}
              onEdit={appMode ? () => editTeam(shown.team.id) : undefined}
            />
          </>
        )}
        {shown.screen === 'broken' && (
          <>
            {teamTop()}
            <FileError problem={shown.problem} />
          </>
        )}
      </div>
    </div>
  )
}
