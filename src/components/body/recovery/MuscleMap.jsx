import Body from 'react-muscle-highlighter'
import { nameMuscles } from '../../../domain/recovery/routineIdea'

const backMuscles = ['gluteal', 'hamstring', 'lower-back', 'trapezius', 'triceps', 'upper-back']
// The drawing has no hip flexors, so those light up the top of the thigh next to them.
const drawn = { 'hip-flexors': 'quadriceps' }

// Where to feel it. Shows the back only when that's where the main muscle is.
export function MuscleMap({ muscles }) {
  const view = backMuscles.includes(muscles[0]) ? 'back' : 'front'
  return (
    <div aria-label={`Works your ${nameMuscles(muscles)}`} className="muscle-map" role="img">
      <Body
        border="var(--ui-line-strong)"
        data={[...muscles].reverse().map((muscle, index, list) => ({ slug: drawn[muscle] ?? muscle, styles: { fill: index === list.length - 1 ? 'var(--ui-accent)' : 'color-mix(in srgb, var(--ui-accent) 45%, var(--ui-surface-soft))' } }))}
        defaultFill="var(--ui-surface-soft)"
        defaultStroke="var(--ui-line-strong)"
        defaultStrokeWidth={1}
        gender="male"
        scale={0.72}
        side={view}
      />
    </div>
  )
}
