import { useMemo, useState } from 'react'
import { formatDay, getHistoryDays } from '../../domain/history/days'
import { eventPicture } from '../../lib/eventPicture'
import { AppIcon } from '../ui/AppIcon'
import { Dialog, Menu } from '../ui/overlays/OverlayPrimitives'
import { DayRecord } from './DayRecord'
import { dateFilters, filterHistory, getChoices } from './historyList'
import { ClearHistoryModal } from './records/ClearHistoryModal'

const pageSize = 7
const noFilters = { date: 'any', day: '', team: 'all', type: 'all' }

export function TrendHistory({ onClear, onDeleteEntry, sport, today, unitSystem, ...records }) {
  const { checkouts, history, nutritionHistory, painReports, recoveryCompletions, schedule } = records
  const [filters, setFilters] = useState(noFilters)
  const [shown, setShown] = useState(pageSize)
  const [openDate, setOpenDate] = useState('')
  const [isClearing, setIsClearing] = useState(false)
  const days = useMemo(() => getHistoryDays({ checkouts, history, nutritionHistory, painReports, recoveryCompletions, schedule }), [checkouts, history, nutritionHistory, painReports, recoveryCompletions, schedule])
  const found = filterHistory(days, filters, today)
  const open = days.find((day) => day.date === openDate)

  function choose(field, value) {
    setFilters((current) => ({ ...current, [field]: value }))
    setShown(pageSize)
  }

  async function clearRange(option) {
    await onClear(option.days == null ? null : cutoffFor(option.days))
    setIsClearing(false)
  }

  return (
    <section aria-labelledby="trend-history" className="card trend-history">
      <h2 id="trend-history">History</h2>
      {days.length === 0 ? <p className="empty-note">Days you train will show up here.</p> : <>
        <div className="history-filters">
          <Filter label="Team" onChange={(value) => choose('team', value)} options={[['all', 'All teams'], ...getChoices(days, 'teams').map((name) => [name, name])]} value={filters.team} />
          <Filter label="Type of training" onChange={(value) => choose('type', value)} options={[['all', 'All types'], ...getChoices(days, 'types').map((name) => [name, name])]} value={filters.type} />
          <Filter label="Date" onChange={(value) => choose('date', value)} options={dateFilters} value={filters.date} />
          {filters.date === 'day' && <input aria-label="Day" max={today} onChange={(event) => choose('day', event.target.value)} type="date" value={filters.day} />}
        </div>
        {found.length === 0
          ? <p className="empty-note">Nothing matches. <button className="text-button" onClick={() => setFilters(noFilters)} type="button">Clear filters</button></p>
          : <ul>{found.slice(0, shown).map((day) => <DayRow day={day} key={day.date} onDelete={onDeleteEntry} onOpen={() => setOpenDate(day.date)} sport={sport} />)}</ul>}
        <footer>
          {found.length > shown && <button className="text-button" onClick={() => setShown((count) => count + 14)} type="button">Show more</button>}
          <button className="text-button history-clear" onClick={() => setIsClearing(true)} type="button">Clear history</button>
        </footer>
      </>}

      {open && <Dialog className="history-overlay-dialog" onClose={() => setOpenDate('')} open title={formatDay(open.date)}>
        <DayRecord day={open} sport={sport} unitSystem={unitSystem} />
      </Dialog>}
      {isClearing && <Dialog className="history-overlay-dialog" onClose={() => setIsClearing(false)} open title="Clear history">
        <ClearHistoryModal onClear={clearRange} onClose={() => setIsClearing(false)} />
      </Dialog>}
    </section>
  )
}

function Filter({ label, onChange, options, value }) {
  return (
    <span className={`history-filter${value === options[0][0] ? '' : ' active'}`}>
      <select aria-label={label} onChange={(event) => onChange(event.target.value)} value={value}>
        {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
      <AppIcon name="chevron" size={16} />
    </span>
  )
}

function DayRow({ day, onDelete, onOpen, sport }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState('')

  async function remove() {
    setError('')
    setIsDeleting(true)
    try {
      for (const { entry, kind } of day.records) await onDelete(entry, kind)
    } catch {
      setIsDeleting(false)
      setError('Couldn’t delete that. Check your connection and try again.')
    }
  }

  return (
    <li>
      <button className="history-open" onClick={onOpen} type="button">
        <img alt="" loading="lazy" src={eventPicture(day.sessions[0]?.event, sport)} />
        <span><small>{formatDay(day.date)}</small><strong>{day.title}</strong></span>
      </button>
      <Menu className="history-overlay-menu" label={`${day.title} options`} onOpenChange={setIsMenuOpen} open={isMenuOpen} placement="bottom-end" trigger={<button aria-label={`Options for ${day.title}`} className="history-more-button" type="button"><AppIcon name="more" size={20} /></button>}>
        <button className="overlay-menu-danger" disabled={isDeleting} onClick={remove} role="menuitem" type="button">
          <span className="overlay-menu-icon"><AppIcon name="close" size={18} /></span>
          <span><strong>{isDeleting ? 'Deleting…' : 'Delete this day'}</strong></span>
        </button>
        {error && <p className="form-error" role="alert">{error}</p>}
      </Menu>
    </li>
  )
}

function cutoffFor(days) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}
