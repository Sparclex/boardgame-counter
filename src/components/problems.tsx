import { Alert, AlertTitle } from './ui/alert'

export function Problems({ items }: { items: string[] }) {
  if (items.length === 0) return null
  return (
    <Alert variant="destructive">
      {items.map((item) => (
        <AlertTitle key={item}>{item}</AlertTitle>
      ))}
    </Alert>
  )
}
