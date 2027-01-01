import { AppIcon } from '../../ui/AppIcon'

export function BookmarkButton({ food, isSaved, onToggle }) {
  return (
    <button aria-label={isSaved ? `Remove ${food.name} from saved foods` : `Save ${food.name}`} aria-pressed={isSaved} className="icon-button bookmark-button" onClick={() => onToggle(food)} type="button">
      <AppIcon name="bookmark" size={20} />
    </button>
  )
}
