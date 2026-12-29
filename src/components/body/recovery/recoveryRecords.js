import { format, parseISO } from 'date-fns'

export function hasRecoveryPlan(plan) {
  return Boolean(plan && (
    plan.recordType === 'recovery_plan'
    || plan.generationSource === 'ai'
    || plan._source
  ))
}

export function dateValue(item) { return new Date(item?.createdAt ?? `${item?.date ?? '1970-01-01'}T12:00:00`).getTime() }

export function formatCheckoutDate(date) { return date ? format(parseISO(`${date}T12:00:00`), 'MMM d, yyyy') : '' }

export function formatCompletionRecency(value) { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'recently' : format(date, 'MMM d · h:mm a') }
