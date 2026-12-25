import { Search } from 'lucide-react'
import { Input } from '../components/ui/input'

/** Gross- und Kleinschreibung und Akzente zählen nicht: «rene» findet «René». */
const normalize = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('de')

/** Jedes Wort der Suche muss vorkommen. */
export function matches(text: string, query: string): boolean {
  const target = normalize(text)
  return normalize(query)
    .split(/\s+/)
    .every((word) => target.includes(word))
}

interface SearchFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
}

export function SearchField({ label, value, onChange }: SearchFieldProps) {
  return (
    <div className="relative min-w-0 flex-1">
      <Search aria-hidden className="pointer-events-none absolute top-3.5 left-3 size-5 text-muted-foreground" />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        autoComplete="off"
        enterKeyHint="search"
        className="pr-2 pl-10 placeholder:text-base"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}
