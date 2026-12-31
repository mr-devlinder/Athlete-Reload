import { useMemo, useState } from 'react'
import { AppIcon } from '../ui/AppIcon'
import { Dialog, Menu } from '../ui/overlays/OverlayPrimitives'
import { dateFilters, filterHistory, formatHistoryDay, getChoices, getHistoryList } from './historyList'
import { ClearHistoryModal } from './records/ClearHistoryModal'
import { HistoryModal } from './records/HistoryModal'

const pageSize = 10
const noFilters = { date: 'any', day: '', team: 'all', type: 'all' }

export function TrendHistory({ onClear, onDeleteEntry, savedRoutines, today, ...records }) {
  const { checkouts, history, recoveryCompletions, recoveryPlans, schedule } = records
  const [filters, setFilters] = useState(noFilters)
  const [shown, setShown] = useState(pageSize)
  const [openItem, setOpenItem] = useState(null)
  const [isClearing, setIsClearing] = useState(false)
  const items = useMemo(() => getHistoryList({ checkouts, history, recoveryCompletions, recoveryPlans, schedule }), [checkouts, history, recoveryCompletions, recoveryPlans, schedule])
  const found = filterHistory(items, filters, today)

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
      {items.length === 0 ? <p className="empty-note">Your check-ins and checkouts will be listed here.</p> : <>
        <div className="history-filters">
          <Filter label="Team" onChange={(value) => choose('team', value)} options={[['all', 'All teams'], ...getChoices(items, 'team').map((name) => [name, name])]} value={filters.team} />
          <Filter label="Type of training" onChange={(value) => choose('type', value)} options={[['all', 'All types'], ...getChoices(items, 'type').map((name) => [name, name])]} value={filters.type} />
          <Filter label="Date" onChange={(value) => choose('date', value)} options={dateFilters} value={filters.date} />
          {filters.date === 'day' && <input aria-label="Day" max={today} onChange={(event) => choose('day', event.target.value)} type="date" value={filters.day} />}
        </div>
        {found.length === 0
          ? <p className="empty-note">Nothing matches. <button className="text-button" onClick={() => setFilters(noFilters)} type="button">Clear filters</button></p>
          : <ul>{found.slice(0, shown).map((item) => <HistoryRow item={item} key={`${item.kind}-${item.entry.id ?? item.entry.createdAt ?? item.date}`} onDelete={onDeleteEntry} onOpen={() => setOpenItem(item)} today={today} />)}</ul>}
        <footer>
          {found.length > shown && <button className="text-button" onClick={() => setShown((count) => count + 20)} type="button">Show more</button>}
          <button className="text-button history-clear" onClick={() => setIsClearing(true)} type="button">Clear history</button>
        </footer>
      </>}

      {openItem && <Dialog className="history-overlay-dialog" onClose={() => setOpenItem(null)} open title="Record details">
        <HistoryModal entry={openItem.kind === 'check-in' ? openItem.entry : { ...openItem.entry, historyKind: openItem.kind }} onClose={() => setOpenItem(null)} savedRoutines={savedRoutines} />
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

function HistoryRow({ item, onDelete, onOpen, today }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState('')

  async function remove() {
    setError('')
    setIsDeleting(true)
    try {
      await onDelete(item.entry, item.kind)
    } catch {
      setIsDeleting(false)
      setError('Couldn’t delete that. Check your connection and try again.')
    }
  }

  return (
    <li>
      <button className="history-open" onClick={onOpen} type="button">
        <strong>{item.title}</strong>
        <small>{[formatHistoryDay(item.date, today), item.detail].filter(Boolean).join(' · ')}</small>
      </button>
      <Menu className="history-overlay-menu" label={`${item.title} options`} onOpenChange={setIsMenuOpen} open={isMenuOpen} placement="bottom-end" trigger={<button aria-label={`Options for ${item.title}`} className="history-more-button" type="button"><AppIcon name="more" size={20} /></button>}>
        <button className="overlay-menu-danger" disabled={isDeleting} onClick={remove} role="menuitem" type="button">
          <span className="overlay-menu-icon"><AppIcon name="close" size={18} /></span>
          <span><strong>{isDeleting ? 'Deleting…' : 'Delete'}</strong></span>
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
