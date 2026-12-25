import { useEffect, useState, type KeyboardEvent } from 'react'
import { z } from 'zod'
import { ActionBar } from '../../components/action-bar'
import { Problems } from '../../components/problems'
import { Button } from '../../components/ui/button'
import { Card, CardContent } from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Toggle } from '../../components/ui/toggle'
import type { RoundEntryProps } from '../../core/game'
import type { CustomConfig, CustomRound } from './rules'

/** Eingetippter Text je Spieler-ID; ein leeres Feld zählt 0. */
const draftSchema = z.record(z.string(), z.string())
type Draft = z.infer<typeof draftSchema>
type Props = RoundEntryProps<CustomConfig, CustomRound>

const MAX_DIGITS = 5

function initialDraft({ round, draft }: Props): Draft {
  if (round) return Object.fromEntries(Object.entries(round.points).map(([id, points]) => [id, String(points)]))
  return draftSchema.safeParse(draft).data ?? {}
}

/** Lässt nur Ziffern und ein Minus am Anfang stehen. */
function clean(text: string): string {
  const sign = /^\s*[-−]/.test(text) ? '-' : ''
  return sign + text.replace(/\D/g, '').slice(0, MAX_DIGITS)
}

/** Enter springt zum nächsten Feld und schliesst nach dem letzten die Tastatur. */
function focusNext(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== 'Enter') return
  const fields = [...(event.currentTarget.closest('ul')?.querySelectorAll('input') ?? [])]
  const next = fields[fields.indexOf(event.currentTarget) + 1]
  if (next) next.focus()
  else event.currentTarget.blur()
}

export function RoundEntry(props: Props) {
  const { players, onDraftChange, onSave } = props
  const [draft, setDraft] = useState(() => initialDraft(props))
  const [problems, setProblems] = useState<string[]>([])

  useEffect(() => {
    onDraftChange(draft)
  }, [draft, onDraftChange])

  function save() {
    const texts = players.map((player) => ({ id: player.id, text: draft[player.id] ?? '' }))
    if (texts.every(({ text }) => text === '')) return setProblems(['Bitte Punkte eingeben.'])
    if (texts.some(({ text }) => text === '-')) return setProblems(['Nach dem Minus fehlt eine Zahl.'])
    // «+ 0» macht aus −0 eine 0.
    onSave({ points: Object.fromEntries(texts.map(({ id, text }) => [id, Number(text) + 0])) })
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <ul className="grid grid-cols-1 gap-2">
        {players.map((player) => {
          const text = draft[player.id] ?? ''
          const negative = text.startsWith('-')
          const update = (value: string) => setDraft({ ...draft, [player.id]: clean(value) })
          return (
            <li key={player.id}>
              <Card size="sm">
                <CardContent className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-lg font-semibold">{player.name}</span>
                  {/* Die Zifferntastatur des iPhones hat kein Minus. */}
                  <Toggle
                    variant="outline"
                    className="size-12 text-xl"
                    aria-label={`${player.name}: Minuspunkte`}
                    pressed={negative}
                    onPressedChange={() => update(negative ? text.slice(1) : `-${text}`)}
                  >
                    ±
                  </Toggle>
                  <Input
                    className="w-28 shrink-0 text-right text-xl font-bold tabular-nums"
                    aria-label={`Punkte ${player.name}`}
                    inputMode="numeric"
                    autoComplete="off"
                    enterKeyHint="next"
                    placeholder="0"
                    value={text.replace('-', '−')}
                    onChange={(event) => update(event.target.value)}
                    onKeyDown={focusNext}
                  />
                </CardContent>
              </Card>
            </li>
          )
        })}
      </ul>
      <p className="text-sm text-muted-foreground">Leere Felder zählen 0.</p>
      <ActionBar>
        <Problems items={problems} />
        <Button onClick={save}>Runde speichern</Button>
      </ActionBar>
    </div>
  )
}
