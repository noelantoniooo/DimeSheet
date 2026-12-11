// Live share — read-only scoreboard published to Firebase Realtime Database.
//
// Free live scoring never touches this module. It is loaded dynamically only
// when a Pro user opens the share sheet or when someone visits /#/live/CODE.
//
// The Firebase web config (apiKey, databaseURL, …) is public by design. Security
// rules in firebase.database.rules.json restrict writes to the anonymous UID
// that created the room.

import type { Auth } from 'firebase/auth'
import type { Database } from 'firebase/database'

export interface LiveTeamSnapshot {
  name: string
  score: number
  fouls: number
  timeouts: number
}

export interface LiveLeader {
  side: 'home' | 'away'
  jersey: string
  name?: string
  pts: number
}

export interface LiveSnapshot {
  schema: 1
  status: 'live' | 'final'
  league: { name: string }
  game: {
    home: LiveTeamSnapshot
    away: LiveTeamSnapshot
    period: string
    updatedAt: number
  }
  leaders: LiveLeader[]
}

/** Stored at rooms/{code}. `owner` is the anonymous Firebase UID. */
export interface LiveRoom {
  owner: string
  pinHash: string | null
  payload: LiveSnapshot
  createdAt: number
  updatedAt: number
  expiresAt: number
}

/** Local record so the scorer can resume sharing after an app restart. */
export interface ShareRoom {
  code: string
  pinHash?: string
  showNames: boolean
  createdAt: number
  expiresAt: number
}

export interface SnapshotInput {
  leagueName: string
  status: 'live' | 'final'
  period: string
  showNames: boolean
  home: Omit<LiveTeamSnapshot, 'name'> & { name: string }
  away: Omit<LiveTeamSnapshot, 'name'> & { name: string }
  leaders: { side: 'home' | 'away'; jersey: string; name: string; pts: number }[]
  now?: number
}

export const ROOM_TTL_MS = 24 * 60 * 60 * 1000
const ROOMS_STORAGE_KEY = 'dimesheet.share.rooms.v1'
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ'

/** Crockford-style base32 without ambiguous characters (0/O, 1/I/L, U). */
export function makeRoomCode(random: () => number = Math.random): string {
  let out = ''
  for (let i = 0; i < 6; i += 1) {
    out += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)]
  }
  return out
}

export function normalizeCode(input: string): string {
  return (input ?? '')
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .slice(0, 6)
}

function clean(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
}

function count(value: unknown): number {
  const n = Math.round(Number(value))
  return Number.isFinite(n) && n > 0 ? n : 0
}

/**
 * Build the public payload. Player names are omitted unless explicitly
 * enabled, and only the top three scorers per team are included.
 */
export function buildLiveSnapshot(input: SnapshotInput): LiveSnapshot {
  const leadersBySide = (side: 'home' | 'away'): LiveLeader[] =>
    input.leaders
      .filter((l) => l.side === side && count(l.pts) > 0)
      .sort((a, b) => count(b.pts) - count(a.pts))
      .slice(0, 3)
      .map((l) => {
        const leader: LiveLeader = {
          side: l.side,
          jersey: clean(l.jersey, 8),
          pts: count(l.pts),
        }
        if (input.showNames && clean(l.name, 40)) leader.name = clean(l.name, 40)
        return leader
      })

  return {
    schema: 1,
    status: input.status,
    league: { name: clean(input.leagueName, 40) || 'DimeSheet' },
    game: {
      home: {
        name: clean(input.home.name, 40) || 'Home',
        score: count(input.home.score),
        fouls: count(input.home.fouls),
        timeouts: count(input.home.timeouts),
      },
      away: {
        name: clean(input.away.name, 40) || 'Away',
        score: count(input.away.score),
        fouls: count(input.away.fouls),
        timeouts: count(input.away.timeouts),
      },
      period: clean(input.period, 8) || 'Q1',
      updatedAt: input.now ?? Date.now(),
    },
    leaders: [...leadersBySide('home'), ...leadersBySide('away')],
  }
}

export function validPin(pin: string): boolean {
  return /^\d{4}$/.test(pin)
}

/** SHA-256 of the PIN. The payload is public anyway; this is a casual gate. */
export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`dimesheet-live:${pin}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

// ---------- Local room bookkeeping ----------

type RoomMap = Record<string, ShareRoom>

function readRooms(): RoomMap {
  try {
    const raw = localStorage.getItem(ROOMS_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as RoomMap
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeRooms(rooms: RoomMap): void {
  try {
    localStorage.setItem(ROOMS_STORAGE_KEY, JSON.stringify(rooms))
  } catch {
    // Storage full/blocked — sharing still works for this session.
  }
}

export function loadShareRoom(gameId: string): ShareRoom | null {
  const room = readRooms()[gameId]
  if (!room?.code) return null
  return room
}

export function saveShareRoom(gameId: string, room: ShareRoom): void {
  const rooms = readRooms()
  rooms[gameId] = room
  writeRooms(rooms)
}

export function clearShareRoom(gameId: string): void {
  const rooms = readRooms()
  delete rooms[gameId]
  writeRooms(rooms)
}

// ---------- Firebase wiring ----------

export function firebaseConfig() {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
    databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL as string | undefined,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
    appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
  }
}

/** True when the build has the minimum Firebase settings. */
export function isShareConfigured(): boolean {
  const config = firebaseConfig()
  return Boolean(config.apiKey && config.databaseURL)
}

/** Optional public base URL for links shared from the Android app. */
export function shareBaseUrl(): string {
  return (import.meta.env.VITE_SHARE_BASE_URL as string | undefined)?.trim() ?? ''
}

export function liveViewerUrl(code: string): string {
  const base = shareBaseUrl().replace(/\/+$/, '')
  if (base) return `${base}/#/live/${code}`
  if (typeof window === 'undefined') return `#/live/${code}`
  const { origin, pathname } = window.location
  // Capacitor serves from https://localhost; that link is useless outside the
  // device, so require VITE_SHARE_BASE_URL for native builds.
  if (origin.startsWith('http') && !/^https?:\/\/localhost(:\d+)?$/.test(origin)) {
    return `${origin}${pathname.replace(/index\.html$/, '')}#/live/${code}`
  }
  return `#/live/${code}`
}

interface FirebaseModules {
  db: Database
  auth: Auth
}

let modulesPromise: Promise<FirebaseModules> | null = null

async function getModules(): Promise<FirebaseModules> {
  if (modulesPromise) return modulesPromise
  modulesPromise = (async () => {
    const config = firebaseConfig()
    if (!config.apiKey || !config.databaseURL) {
      throw new Error('Live sharing is not configured in this build.')
    }
    const [{ initializeApp, getApps, getApp }, { getDatabase }, { getAuth }] =
      await Promise.all([
        import('firebase/app'),
        import('firebase/database'),
        import('firebase/auth'),
      ])
    const app = getApps().length ? getApp() : initializeApp(config)
    return { db: getDatabase(app), auth: getAuth(app) }
  })()
  return modulesPromise
}

let signInPromise: Promise<string> | null = null

async function ensureUid(): Promise<string> {
  const { auth } = await getModules()
  if (auth.currentUser) return auth.currentUser.uid
  if (!signInPromise) {
    signInPromise = import('firebase/auth')
      .then(({ signInAnonymously }) => signInAnonymously(auth))
      .then((credential) => credential.user.uid)
      .finally(() => {
        signInPromise = null
      })
  }
  return signInPromise
}

function roomFromValue(value: unknown): LiveRoom | null {
  if (!value || typeof value !== 'object') return null
  const room = value as Partial<LiveRoom>
  const payload = room.payload as LiveSnapshot | undefined
  if (!payload || payload.schema !== 1 || !payload.game) return null
  return {
    owner: typeof room.owner === 'string' ? room.owner : '',
    pinHash: typeof room.pinHash === 'string' ? room.pinHash : null,
    payload,
    createdAt: Number(room.createdAt) || 0,
    updatedAt: Number(room.updatedAt) || 0,
    expiresAt: Number(room.expiresAt) || 0,
  }
}

export async function createLiveRoom(args: {
  gameId: string
  pin?: string
  showNames: boolean
  snapshot: LiveSnapshot
}): Promise<ShareRoom> {
  const { db } = await getModules()
  const { ref, set } = await import('firebase/database')
  const uid = await ensureUid()
  const pinHash = args.pin ? await hashPin(args.pin) : undefined

  let lastError: unknown = null
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = makeRoomCode()
    const now = Date.now()
    const room: ShareRoom = {
      code,
      pinHash,
      showNames: args.showNames,
      createdAt: now,
      expiresAt: now + ROOM_TTL_MS,
    }
    try {
      await set(ref(db, `rooms/${code}`), {
        owner: uid,
        payload: args.snapshot,
        pinHash: pinHash ?? null,
        createdAt: now,
        updatedAt: now,
        expiresAt: room.expiresAt,
      })
      saveShareRoom(args.gameId, room)
      return room
    } catch (err) {
      lastError = err
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error('Could not create a share code. Try again.')
}

export async function publishLive(
  code: string,
  snapshot: LiveSnapshot,
  pinHash?: string | null,
): Promise<void> {
  const { db } = await getModules()
  const { ref, update } = await import('firebase/database')
  const values: Record<string, unknown> = {
    payload: snapshot,
    updatedAt: snapshot.game.updatedAt,
  }
  if (pinHash !== undefined) values.pinHash = pinHash
  await update(ref(db, `rooms/${code}`), values)
}

export async function stopLive(code: string): Promise<void> {
  const { db } = await getModules()
  const { ref, remove } = await import('firebase/database')
  await remove(ref(db, `rooms/${code}`))
}

/** Subscribe to a room. Calls back null when missing, expired, or denied. */
export async function subscribeLive(
  code: string,
  callback: (room: LiveRoom | null) => void,
): Promise<() => void> {
  const { db } = await getModules()
  const { ref, onValue } = await import('firebase/database')
  return onValue(
    ref(db, `rooms/${normalizeCode(code)}`),
    (snapshot) => callback(roomFromValue(snapshot.val())),
    () => callback(null),
  )
}
