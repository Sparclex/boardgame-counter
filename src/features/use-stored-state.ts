import { useState } from 'react'

/** Wie useState für einen Text, der beim Seitenwechsel erhalten bleibt. */
export function useStoredState(storage: Storage, key: string): [string, (value: string) => void] {
  const [value, setValue] = useState(() => storage.getItem(key) ?? '')
  return [
    value,
    (next) => {
      storage.setItem(key, next)
      setValue(next)
    },
  ]
}
