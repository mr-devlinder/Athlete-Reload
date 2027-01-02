import { nearestOption } from '../../domain/wellness/questions'
import { Chips } from './Chips'

// A list of one-tap questions. Nothing starts chosen.
export function Questions({ answers, onAnswer, questions }) {
  return questions.filter(({ when }) => !when || when(answers)).map(({ field, label, options }) => (
    <Chips even key={field} label={label} onChange={(value) => onAnswer(field, value === '' ? null : value)} options={options.map(([name, value]) => ({ label: name, value }))} value={nearestOption(options, answers[field])} />
  ))
}
