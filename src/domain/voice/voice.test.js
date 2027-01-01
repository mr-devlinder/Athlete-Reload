import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { format } from 'date-fns'
import { describe, expect, it } from 'vitest'
import { getEventChain } from '../../app/helpers/chain'
import { getTimedCards } from '../timedCards'
import { exampleDays } from './exampleDays'

// Words that made the app sound like a machine. Add to this list, don't work around it.
const banned = /\b(demand|demands|context|signals?|supports?|familiar|as tolerated|if tolerated|reassess|decision point|session load|load logged|proof of cause|prescription|optimi[sz]e|appropriate|utili[sz]e|insufficient data|baseline)\b/i
// Something that is only true for this athlete: a time, a number, a day, or what they're doing.
const personal = /\d|yesterday|last night|tomorrow|tonight|today|this (morning|afternoon|evening)|(mon|tues|wednes|thurs|fri|satur|sun)day|\bvs\b|\b(training|practice|match|game|lift|final|knee)\b/i

function messages(day) {
  const schedule = day.schedule
  const chain = getEventChain({
    athleteProfile: day.profile,
    checkouts: day.checkouts,
    dailyWellness: { date: format(day.now, 'yyyy-MM-dd'), nutritionEntries: day.food ? [{ calories: day.food, loggedAt: new Date(day.now.getTime() - 6 * 3_600_000).toISOString() }] : [], mealTiming: {} },
    history: day.history,
    painReports: day.painReports,
    schedule,
    todayIso: format(day.now, 'yyyy-MM-dd'),
  }, day.now)
  const next = [...chain.values()].find((item) => item.plan)
  const { current, earlier, later } = getTimedCards({ athleteProfile: day.profile, checkouts: day.checkouts, now: day.now, plan: next?.plan, schedule })
  return { change: next?.change, current, earlier, later, plan: next?.plan }
}

const heading = (title) => (/[?!]$/.test(title) ? title : `${title}.`)
const read = (day) => {
  const { change, current, later, plan } = messages(day)
  return [
    `## ${day.name}`,
    `*${format(day.now, 'EEEE, h:mm a')}*`,
    plan && `**${plan.label}, ${plan.score} of 100.** ${plan.message.why} ${plan.message.todo}${change ? ` *${change}.*` : ''}`,
    `**Now: ${heading(current.title)}** ${current.detail}`,
    later.length && later.map((row) => `- ${row.time}: **${heading(row.title)}** ${row.detail}`).join('\n'),
  ].filter(Boolean).join('\n\n')
}

describe('how the app talks', () => {
  it.each(exampleDays)('says something true and useful: $name', (day) => {
    const { change, current, later, plan } = messages(day)
    const lines = [current, ...later].map((row) => `${heading(row.title)} ${row.detail}`).concat(plan ? [plan.summary] : [], change || [])
    lines.forEach((line) => {
      expect(line).not.toMatch(banned)
      expect(line).toMatch(personal)
      expect(line).not.toMatch(/undefined|null|NaN|\.\.|\s{2}|\s[.,]/)
    })
    expect(new Set(lines).size).toBe(lines.length)
  })

  it('never says the same thing two days running', () => {
    const on = (date) => getTimedCards({ athleteProfile: { sport: 'Soccer' }, now: new Date(`${date}T10:00:00`), schedule: [{ id: 'a', date, time: '18:00', type: 'Team training', plannedMinutes: 90 }] }).current.detail
    expect(on('2026-10-14')).not.toBe(on('2026-10-15'))
  })

  it('keeps the reading sheet up to date', async () => {
    const sheet = `# What the app says on ${exampleDays.length} example days\n\nWritten by voice.test.js. After changing any wording, run \`npm test -- -u\` and read this top to bottom.\n\n${exampleDays.map(read).join('\n\n')}\n`
    await expect(sheet).toMatchFileSnapshot('./exampleDays.md')
  })

  it('keeps those words off the screens too', () => {
    const files = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(folder, entry.name)) : entry.name.endsWith('.jsx') ? [join(folder, entry.name)] : []))
    const found = files('src/components').filter((file) => !/[\\/](auth|account)[\\/]/.test(file)).flatMap((file) => (
      [...readFileSync(file, 'utf8').matchAll(/>([^<>{}=;]*[a-z][^<>{}=;]*)</g)].map((match) => match[1].trim()).filter((text) => banned.test(text)).map((text) => `${file}: ${text}`)
    ))
    expect(found).toEqual([])
  })
})
