import { z } from 'zod'

// Zod kompiliert Schemas sonst mit eval, das die Content-Security-Policy verbietet.
// Muss vor allen Modulen mit Schemas laden, deshalb steht der Import in main.tsx zuoberst.
z.config({ jitless: true })
