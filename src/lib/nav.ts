/**
 * The places of the app, in the order of the sidebar and the command palette. Names come from the messages, so
 * the same list serves English and Arabic.
 */
import type { Component } from 'svelte'
import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard'
import Radio from '@lucide/svelte/icons/radio'
import Package from '@lucide/svelte/icons/package'
import Grid3x3 from '@lucide/svelte/icons/grid-3x3'
import PackageCheck from '@lucide/svelte/icons/package-check'
import ShoppingCart from '@lucide/svelte/icons/shopping-cart'
import ArrowLeftRight from '@lucide/svelte/icons/arrow-left-right'
import ClipboardCheck from '@lucide/svelte/icons/clipboard-check'
import FileText from '@lucide/svelte/icons/file-text'
import Sparkles from '@lucide/svelte/icons/sparkles'
import Coins from '@lucide/svelte/icons/coins'
import Grid2x2 from '@lucide/svelte/icons/grid-2x2'
import CalendarClock from '@lucide/svelte/icons/calendar-clock'
import ChartLine from '@lucide/svelte/icons/chart-line'
import Settings from '@lucide/svelte/icons/settings'
import { m } from '$lib/paraglide/messages'
import { session, type Role } from '$lib/session.svelte'

export interface Place {
  path: string
  label: () => string
  icon: Component
  /** Single-letter shortcut after "g", such as g i for items. */
  key?: string
  roles?: Role[]
}

export interface Group {
  label: () => string
  places: Place[]
}

export const groups: Group[] = [
  {
    label: () => m.nav_overview(),
    places: [
      { path: '/', label: () => m.nav_dashboard(), icon: LayoutDashboard, key: 'd' },
      { path: '/live', label: () => m.nav_live(), icon: Radio, key: 'l' },
    ],
  },
  {
    label: () => m.nav_stock(),
    places: [
      { path: '/items', label: () => m.nav_items(), icon: Package, key: 'i' },
      { path: '/map', label: () => m.nav_map(), icon: Grid3x3, key: 'm' },
    ],
  },
  {
    label: () => m.nav_operations(),
    places: [
      { path: '/receiving', label: () => m.nav_receiving(), icon: PackageCheck, key: 'r' },
      { path: '/orders', label: () => m.nav_orders(), icon: ShoppingCart, key: 'o' },
      { path: '/transfers', label: () => m.nav_transfers(), icon: ArrowLeftRight, key: 't' },
      { path: '/counts', label: () => m.nav_counts(), icon: ClipboardCheck, key: 'c' },
    ],
  },
  {
    label: () => m.nav_buying(),
    places: [
      { path: '/purchase-orders', label: () => m.nav_purchase_orders(), icon: FileText, key: 'p' },
      { path: '/replenishment', label: () => m.nav_replenishment(), icon: Sparkles, key: 'n' },
    ],
  },
  {
    label: () => m.nav_reports(),
    places: [
      { path: '/reports/valuation', label: () => m.nav_valuation(), icon: Coins, key: 'v' },
      { path: '/reports/abc-xyz', label: () => m.nav_abc_xyz(), icon: Grid2x2 },
      { path: '/reports/expiry', label: () => m.nav_expiry(), icon: CalendarClock, key: 'e' },
      { path: '/reports/forecast', label: () => m.nav_forecast(), icon: ChartLine, key: 'f' },
    ],
  },
  {
    label: () => m.nav_admin(),
    places: [
      {
        path: '/settings',
        label: () => m.nav_settings(),
        icon: Settings,
        key: 's',
        roles: ['admin', 'manager'],
      },
    ],
  },
]

export const places = groups.flatMap((g) => g.places)

/** The place a path belongs to: /items/12 belongs to /items. */
export function placeOf(path: string): Place | undefined {
  return [...places]
    .sort((a, b) => b.path.length - a.path.length)
    .find((p) => (p.path === '/' ? path === '/' : path === p.path || path.startsWith(p.path + '/')))
}

/** The groups and places the signed-in person's role may open. */
export function visibleGroups(): Group[] {
  return groups
    .map((group) => ({ ...group, places: group.places.filter((p) => !p.roles || session.can(...p.roles)) }))
    .filter((group) => group.places.length > 0)
}
