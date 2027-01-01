import { describeUpdate } from '../helpers/dayUpdate'

export function createUpdateActions(ctx) {
  // Called with what a change will set, before the screen catches up with it.
  function noteUpdate(changes, cause, { always = false, undo = null } = {}) {
    const text = describeUpdate({ after: { ...ctx, ...changes }, always, before: ctx, cause })
    if (text) ctx.setDayUpdate({ at: Date.now(), text, undo })
  }

  return { noteUpdate }
}
