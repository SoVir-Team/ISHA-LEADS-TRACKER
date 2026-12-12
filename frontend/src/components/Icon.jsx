'use client'
// Phosphor icons (phosphoricons.com): one consistent, professional set.
// Light weight by default for an airy, premium feel; pass weight="fill" for active states.
import {
  Plus, House, ListBullets, Stack, UsersThree, UserPlus, User, SignOut, CaretLeft, CaretRight, CaretDown,
  Phone, WhatsappLogo, NavigationArrow, MapPin, Camera, X, ArrowCounterClockwise, Trash, PencilSimpleLine,
  MagnifyingGlass, Image as ImageIcon, SlidersHorizontal, Export, Copy, Check, DotsThree, DotsThreeVertical,
  List, PlusSquare, Compass, DownloadSimple, Eye, EyeSlash, LockSimple, Key, CalendarBlank, Info,
  TrendUp, Sparkle, Fire, Clock, ShieldCheck, WifiSlash, ArrowsClockwise, Desktop, DeviceMobile, Link as LinkIcon,
  Note, CheckCircle, Bell,
} from '@phosphor-icons/react'

const map = {
  plus: Plus, home: House, list: ListBullets, stack: Stack, users: UsersThree, userPlus: UserPlus, user: User,
  logout: SignOut, back: CaretLeft, chevronRight: CaretRight, chevronDown: CaretDown, phone: Phone,
  whatsapp: WhatsappLogo, pin: NavigationArrow, map: MapPin, camera: Camera, x: X, undo: ArrowCounterClockwise,
  trash: Trash, edit: PencilSimpleLine, search: MagnifyingGlass, image: ImageIcon, filter: SlidersHorizontal,
  share: Export, copy: Copy, check: Check, more: DotsThree, moreV: DotsThreeVertical, menu: List,
  plusSquare: PlusSquare, compass: Compass, download: DownloadSimple, install: DownloadSimple, eye: Eye,
  eyeOff: EyeSlash, lock: LockSimple, key: Key, calendar: CalendarBlank, info: Info, trend: TrendUp,
  sparkle: Sparkle, flame: Fire, clock: Clock, shield: ShieldCheck, wifiOff: WifiSlash, refresh: ArrowsClockwise,
  monitor: Desktop, smartphone: DeviceMobile, link: LinkIcon, note: Note, checkCircle: CheckCircle, bell: Bell,
}

// strokeWidth is accepted for older call sites: thicker strokes map to a heavier weight.
export default function Icon({ name, className = 'h-5 w-5', weight, strokeWidth }) {
  const Cmp = map[name] || Info
  const w = weight || (strokeWidth >= 2.4 ? 'regular' : 'light')
  return <Cmp className={className} weight={w} aria-hidden="true" />
}
