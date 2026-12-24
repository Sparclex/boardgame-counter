// Spielt alle Spiele Karte für Karte und zählt die Punkte direkt aus den gewonnenen Stichen.
// Bewusst ohne Import aus src/: So ist das Ergebnis eine unabhängige Gegenprobe zur Wertung der App.

/** Zufall mit festem Startwert (mulberry32), damit sich jedes Spiel wiederholen lässt. */
export function createRandom(seed: number) {
  let state = seed
  const next = () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const below = (limit: number) => Math.floor(next() * limit)
  const shuffle = <T>(items: T[]): T[] => {
    const result = [...items]
    for (let i = result.length - 1; i > 0; i--) {
      const j = below(i + 1)
      ;[result[i], result[j]] = [result[j] as T, result[i] as T]
    }
    return result
  }
  return { below, chance: (probability: number) => next() < probability, shuffle }
}
type Random = ReturnType<typeof createRandom>

// --- Skull King: Karten bis 14 (Grandpa Beck 2024, S. 3 bis 15) oder bis 13 (Schmidt, Regelheft 75024) ---

interface Card {
  kind: 'suit' | 'pirate' | 'tigress' | 'king' | 'mermaid' | 'escape'
  suit?: 'green' | 'purple' | 'yellow' | 'black'
  value: number
  /** Tigerin oder Scary Mary, egal wie sie gespielt wurde. */
  tigress?: boolean
}

const skullKingDeck = (highestCard: 13 | 14): Card[] => [
  ...(['green', 'purple', 'yellow', 'black'] as const).flatMap((suit) =>
    Array.from({ length: highestCard }, (_, i): Card => ({ kind: 'suit', suit, value: i + 1 })),
  ),
  ...(['pirate', 'pirate', 'pirate', 'pirate', 'pirate', 'tigress', 'king'] as const).map((kind): Card => ({
    kind,
    value: 0,
  })),
  ...(['mermaid', 'mermaid', 'escape', 'escape', 'escape', 'escape', 'escape'] as const).map((kind): Card => ({
    kind,
    value: 0,
  })),
]

/** Position der Karte, die den Stich gewinnt. Die Tigerin liegt schon als Pirat oder Flucht da. */
function trickWinner(trick: Card[]): number {
  const first = (kind: Card['kind']) => trick.findIndex((card) => card.kind === kind)
  if (first('king') >= 0) return first('mermaid') >= 0 ? first('mermaid') : first('king')
  if (first('pirate') >= 0) return first('pirate')
  if (first('mermaid') >= 0) return first('mermaid')
  const led = trick.find((card) => card.kind === 'suit')?.suit
  if (!led) return 0
  const suit = trick.some((card) => card.suit === 'black') ? 'black' : led
  const best = Math.max(...trick.filter((card) => card.suit === suit).map((card) => card.value))
  return trick.findIndex((card) => card.suit === suit && card.value === best)
}

export interface SkullKingResult {
  bid: number
  tricks: number
  /** In der Reihenfolge der App: farbige 14er, schwarze 14, Meerjungfrauen, Piraten, Skull King. */
  captures: [number, number, number, number, number]
  points: number
}

export function playSkullKingRound(
  random: Random,
  playerCount: number,
  round: number,
  highestCard: 13 | 14 = 14,
): SkullKingResult[] {
  const isSchmidt = highestCard === 13
  const cards = playerCount === 8 && round > 8 ? 8 : round
  // Zu zweit spielt bei Grandpa Beck Graybeards Geist als dritte Hand mit.
  const hasGhost = playerCount === 2 && !isSchmidt
  const seats = hasGhost ? 3 : playerCount
  const deck = random.shuffle(skullKingDeck(highestCard))
  const hands = Array.from({ length: seats }, (_, seat) => deck.slice(seat * cards, (seat + 1) * cards))
  const won = Array.from({ length: seats }, () => ({
    tricks: 0,
    bonus: 0,
    captures: [0, 0, 0, 0, 0] as SkullKingResult['captures'],
  }))

  let leader = random.below(playerCount)
  for (let n = 0; n < cards; n++) {
    let order = Array.from({ length: seats }, (_, i) => (leader + i) % seats)
    if (hasGhost && leader !== 2) order = [leader, 2, 1 - leader]
    const trick: Card[] = []
    for (const seat of order) {
      const hand = hands[seat] as Card[]
      const led = trick.every((card) => card.kind === 'suit' || card.kind === 'escape')
        ? trick.find((card) => card.kind === 'suit')?.suit
        : undefined
      const mustFollow = seat !== 2 || !hasGhost ? hand.some((card) => led && card.suit === led) : false
      const legal = hand.filter((card) => !mustFollow || card.kind !== 'suit' || card.suit === led)
      const card = legal[random.below(legal.length)] as Card
      hand.splice(hand.indexOf(card), 1)
      const asPirate = random.chance(0.5) && !(hasGhost && seat === 2)
      trick.push(card.kind === 'tigress' ? { kind: asPirate ? 'pirate' : 'escape', value: 0, tigress: true } : card)
    }
    const position = trickWinner(trick)
    leader = order[position] as number
    const winner = won[leader] as (typeof won)[number]
    const count = (test: (card: Card) => boolean) => trick.filter(test).length
    const by = trick[position]?.kind
    const captured: SkullKingResult['captures'] = [
      count((card) => card.value === 14 && card.suit !== 'black'),
      count((card) => card.value === 14 && card.suit === 'black'),
      // Schmidt gibt dafür keinen Bonus.
      by === 'pirate' && !isSchmidt ? count((card) => card.kind === 'mermaid') : 0,
      // Bei Schmidt zählt Scary Mary immer als Pirat, auch als Escape gespielt.
      by === 'king' ? count((card) => card.kind === 'pirate' || (isSchmidt && card.tigress === true)) : 0,
      by === 'mermaid' ? count((card) => card.kind === 'king') : 0,
    ]
    winner.tricks += 1
    winner.captures = winner.captures.map((sum, i) => sum + (captured[i] as number)) as SkullKingResult['captures']
    winner.bonus +=
      captured[0] * 10 + captured[1] * 20 + captured[2] * 20 + captured[3] * 30 + captured[4] * (isSchmidt ? 50 : 40)
  }

  return won.slice(0, playerCount).map(({ tricks, bonus, captures }) => {
    // Viele erfüllte Ansagen, sonst kämen Boni kaum vor.
    const bid = random.chance(0.6) ? tricks : random.below(cards + 1)
    let points = bid === tricks ? tricks * 20 + bonus : Math.abs(bid - tricks) * -10
    if (bid === 0) points = tricks === 0 ? cards * 10 : cards * -10
    return { bid, tricks, captures, points }
  })
}

// --- Wizard (AMIGO 06900, Version 3.0; Sonderkarten nach dem Heft der 30-Jahre-Edition, 02601) ---

interface WizardCard {
  kind:
    | 'suit'
    | 'wizard'
    | 'jester'
    | 'shifter'
    | 'dragon'
    | 'fairy'
    | 'bomb'
    | 'werewolf'
    | 'juggler'
    | 'cloud'
    | 'witch'
    | 'vampire'
  suit?: number
  value: number
}

const WIZARD_SPECIALS = [
  'shifter',
  'dragon',
  'fairy',
  'bomb',
  'werewolf',
  'juggler',
  'cloud',
  'witch',
  'vampire',
] as const
const wizardDeck = (specialCards: boolean): WizardCard[] => [
  ...[0, 1, 2, 3].flatMap((suit) =>
    Array.from({ length: 13 }, (_, i): WizardCard => ({ kind: 'suit', suit, value: i + 1 })),
  ),
  ...Array.from({ length: 4 }, (): WizardCard => ({ kind: 'wizard', value: 0 })),
  ...Array.from({ length: 4 }, (): WizardCard => ({ kind: 'jester', value: 0 })),
  ...(specialCards ? WIZARD_SPECIALS : []).map((kind): WizardCard => ({ kind, value: 0 })),
]

/** Position der Karte, die den Stich gewinnt, ohne Rücksicht auf eine Bombe. */
function wizardTrickWinner(trick: WizardCard[], trump: number | undefined): number {
  const first = (kind: WizardCard['kind']) => trick.findIndex((card) => card.kind === kind)
  if (first('dragon') >= 0) return first('fairy') >= 0 ? first('fairy') : first('dragon')
  if (first('wizard') >= 0) return first('wizard')
  const led = trick.find((card) => card.suit !== undefined)?.suit
  if (led !== undefined) {
    const suit = trick.some((card) => card.suit === trump) && trump !== undefined ? trump : led
    const best = Math.max(...trick.filter((card) => card.suit === suit).map((card) => card.value))
    return trick.findIndex((card) => card.suit === suit && card.value === best)
  }
  // Nur Karten ohne Farbe: Narr vor Fee vor Hexe.
  return [first('jester'), first('fairy'), first('witch')].find((position) => position >= 0) ?? 0
}

export interface WizardResult {
  bid: number
  tricks: number
  /** Summe der Änderungen durch die Wolke. */
  cloud: number
  points: number
}

export function playWizardRound(
  random: Random,
  playerCount: number,
  round: number,
  specialCards: boolean,
): { bombed: number; results: WizardResult[] } {
  const deck = random.shuffle(wizardDeck(specialCards))
  const hands = Array.from({ length: playerCount }, (_, seat) => deck.slice(seat * round, (seat + 1) * round))
  const stock = deck.slice(playerCount * round)
  let upturned = stock.shift()
  const trumpOf = (card: WizardCard | undefined) => {
    if (!card || ['jester', 'fairy', 'bomb', 'witch'].includes(card.kind)) return undefined
    return card.suit ?? random.below(4)
  }
  let trump = trumpOf(upturned)
  // Der Werwolf wird vor den Ansagen gegen die aufgedeckte Karte getauscht.
  for (const hand of hands) {
    const position = hand.findIndex((card) => card.kind === 'werewolf')
    if (position < 0 || !upturned) continue
    ;[hand[position], upturned] = [upturned, hand[position]]
    trump = random.chance(0.2) ? undefined : random.below(4)
    break
  }

  /** Was die Karte im Stich darstellt. */
  const reveal = (card: WizardCard): WizardCard => {
    if (card.kind === 'shifter') return { kind: random.chance(0.5) ? 'wizard' : 'jester', value: 0 }
    if (card.kind === 'juggler') return { ...card, suit: random.below(4), value: 7.5 }
    if (card.kind === 'cloud') return { ...card, suit: random.below(4), value: 9.75 }
    if (card.kind !== 'vampire') return card
    if (upturned?.kind === 'werewolf') {
      upturned = stock.shift()
      trump = trumpOf(upturned)
    }
    return reveal(upturned as WizardCard)
  }

  const tricks = hands.map(() => 0)
  const clouds = hands.map(() => 0)
  let bombed = 0
  let leader = random.below(playerCount)
  for (let n = 0; n < round; n++) {
    const order = hands.map((_, i) => (leader + i) % playerCount)
    const held: WizardCard[] = []
    const trick: WizardCard[] = []
    for (const seat of order) {
      const hand = hands[seat] as WizardCard[]
      const opening = trick.find((card) => card.suit !== undefined || card.kind === 'wizard' || card.kind === 'dragon')
      const mustFollow = opening?.suit !== undefined && hand.some((card) => card.suit === opening.suit)
      const legal = hand.filter((card) => !mustFollow || card.kind !== 'suit' || card.suit === opening?.suit)
      const card = legal[random.below(legal.length)] as WizardCard
      hand.splice(hand.indexOf(card), 1)
      held.push(card)
      trick.push(reveal(card))
    }
    const has = (kind: WizardCard['kind']) => trick.some((card) => card.kind === kind)
    leader = order[wizardTrickWinner(trick, trump)] as number
    if (has('bomb')) bombed += 1
    else {
      tricks[leader] = (tricks[leader] ?? 0) + 1
      if (has('cloud')) clouds[leader] = (clouds[leader] ?? 0) + 1
    }
    if (has('juggler') && n < round - 1) {
      const passed = hands.map((hand) => hand.splice(random.below(hand.length), 1)[0] as WizardCard)
      passed.forEach((card, seat) => hands[(seat + 1) % playerCount]?.push(card))
    }
    const witch = trick.findIndex((card) => card.kind === 'witch')
    const witchHand = hands[order[witch] ?? 0] as WizardCard[]
    if (witch >= 0 && witchHand.length > 0) {
      const takeable = held.filter((_, i) => i !== witch)
      witchHand.splice(random.below(witchHand.length), 1, takeable[random.below(takeable.length)] as WizardCard)
    }
  }

  return {
    bombed,
    results: tricks.map((won, seat) => {
      const hits = clouds[seat] ?? 0
      // Viele erfüllte Ansagen, auch wenn die Wolke sie noch verschiebt.
      const near = Math.max(0, won + (hits > 0 ? (random.chance(0.5) ? 1 : -1) : 0))
      const bid = random.chance(0.6) && near <= round ? near : random.below(round + 1)
      let announced = bid
      for (let i = 0; i < hits; i++) announced += announced === 0 || random.chance(0.5) ? 1 : -1
      const points = announced === won ? 20 + won * 10 : Math.abs(announced - won) * -10
      return { bid, tricks: won, cloud: announced - bid, points }
    }),
  }
}

// --- Tichu (Regelblatt Fata Morgana, S. 1 bis 4) ---

export interface TichuResult {
  /** Sitz 0 und 1 bilden Team A, 2 und 3 Team B. */
  firstOut: number
  calls: ('none' | 'small' | 'grand')[]
  /** Kartenpunkte von Team A; undefined beim Doppelsieg. */
  cards?: number
  points: [number, number]
}

const TICHU_DECK = [
  ...Array.from({ length: 4 }, () => [5, 10, 10]).flat(), // je Farbe 5, 10, König
  25, // Drache
  -25, // Phönix
  ...Array.from({ length: 42 }, () => 0),
]

export function playTichuRound(random: Random): TichuResult {
  const team = (seat: number) => (seat < 2 ? 0 : 1)
  const finish = random.shuffle([0, 1, 2, 3])
  const [firstOut = 0, second = 0, , last = 0] = finish
  const calls = finish.map(() => (random.chance(0.25) ? (random.chance(0.3) ? 'grand' : 'small') : 'none'))
  const points: [number, number] = [0, 0]
  let cards: number | undefined
  if (team(firstOut) === team(second)) points[team(firstOut)] = 200
  else {
    const held = [0, 0, 0, 0]
    const deck = random.shuffle(TICHU_DECK)
    const leftInHand = 1 + random.below(14)
    // Resthand des Letzten an die Gegner, seine Stiche an den Ersten.
    points[1 - team(last)] = deck.slice(0, leftInHand).reduce((sum, value) => sum + value, 0)
    for (const value of deck.slice(leftInHand)) {
      const taker = random.below(4)
      held[taker] = (held[taker] ?? 0) + value
    }
    held.forEach((value, seat) => (points[team(seat === last ? firstOut : seat)] += value))
    cards = points[0]
  }
  calls.forEach((call, seat) => {
    if (call === 'none') return
    const stake = call === 'small' ? 100 : 200
    if (seat === firstOut) points[team(seat)] += stake
    else points[team(seat)] -= stake
  })
  return { firstOut, calls, cards, points }
}
