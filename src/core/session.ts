import { z } from 'zod'

/** Version der Session-Hülle. Erhöhen heisst: Migration in migrations.ts ergänzen. */
export const SCHEMA_VERSION = 1

export const playerSchema = z.strictObject({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(40),
})
export type Player = z.infer<typeof playerSchema>

/** Gemeinsame Hülle. `config` und `rounds` prüft erst das Spielmodul (siehe openSession). */
export const sessionSchema = z.strictObject({
  id: z.string().min(1).max(100),
  gameId: z.string().min(1).max(100),
  rulesVersion: z.string().min(1).max(100),
  schemaVersion: z.literal(SCHEMA_VERSION),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  status: z.enum(['active', 'finished']),
  players: z
    .array(playerSchema)
    .min(1)
    .max(20)
    .refine((players) => new Set(players.map((p) => p.id)).size === players.length, 'Spieler-IDs sind nicht eindeutig'),
  config: z.unknown(),
  rounds: z.array(z.unknown()).max(1000),
})
export type Session = z.infer<typeof sessionSchema>
