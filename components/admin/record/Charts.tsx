// components/admin/record/Charts.tsx
// Charts of the analytics, drawn at the real width so that numbers stay readable on a phone.
// Pointing at a bar or a day shows its numbers; months open their own report.
'use client'

import { useEffect, useRef, useState } from 'react'
import { GROUPS, GROUP_ORDER, type ChannelGroup } from '@/lib/channels'
import { fromEur, type Currency } from '@/lib/money'
import { useQuery } from './Filters'

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/** Small box with numbers next to the pointer. */
function useTip(lines: (index: number) => string[]) {
  const [tip, setTip] = useState<{ index: number; x: number; y: number } | null>(null)
  const show = (event: React.PointerEvent) => {
    const target = (event.target as Element).closest('[data-tip]')
    setTip(target ? { index: Number(target.getAttribute('data-tip')), x: event.clientX, y: event.clientY } : null)
  }
  const [first, ...others] = tip ? lines(tip.index) : []
  const box = tip && (
    <div className="adm-tip" style={{ left: `clamp(8px, ${tip.x}px - 110px, calc(100vw - 268px))`, top: tip.y > 190 ? tip.y - 14 : tip.y + 20, transform: tip.y > 190 ? 'translateY(-100%)' : undefined }}>
      <b>{first}</b>{others.map((line) => <span key={line}>{line}</span>)}
    </div>
  )
  return { box, handlers: { onPointerMove: show, onPointerDown: show, onPointerLeave: () => setTip(null) } }
}

export interface ColumnRow {
  key: string
  label: string
  /** Label on a phone */
  short?: string
  /** EUR */
  groups: Record<ChannelGroup, number>
  /** EUR of nights that are booked but have not happened yet */
  ahead: number
  selected?: boolean
  /** Values for the address when the column is clicked */
  go?: Record<string, string>
  tip: string[]
}

const AHEAD_COLOR = '#d3cbbb'
const STEPS = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000]

export function Columns({ rows, label, currency, height = 250, labelEvery = 1, markBest = false }: {
  rows: ColumnRow[]; label: string; currency: Currency; height?: number; labelEvery?: number; markBest?: boolean
}) {
  const [ref, W] = useWidth()
  const { set } = useQuery()
  const { box, handlers } = useTip((index) => rows[index].tip)
  const narrow = W < 520
  const H = narrow ? Math.min(height, 210) : height
  const [left, bottom, top] = [50, 26, 14]
  const dense = rows.length > 15

  const sums = rows.map((row) => fromEur(GROUP_ORDER.reduce((sum, group) => sum + row.groups[group], row.ahead), currency))
  const highest = Math.max(...sums, 1)
  const step = STEPS.find((s) => highest / s <= 4) ?? 20000
  const ceiling = Math.ceil(highest / step) * step
  const y = (value: number) => top + (H - bottom - top) * (1 - value / ceiling)
  const slot = (W - left) / rows.length
  const width = Math.min(28, Math.max(3, slot - (dense ? 2 : 8)))
  const best = sums.indexOf(Math.max(...sums))

  return (
    <div ref={ref} style={{ minHeight: H }}>
      {W > 0 && (
        <svg className="chart" width={W} height={H} role="group" aria-label={label} {...handlers}>
          {Array.from({ length: Math.round(ceiling / step) + 1 }, (_, i) => i * step).map((value) => (
            <g key={value}>
              <line x1={left} x2={W} y1={y(value)} y2={y(value)} stroke="#e3ddd1" />
              <text x={left - 8} y={y(value) + 4} textAnchor="end">{value.toLocaleString('de-DE')}</text>
            </g>
          ))}
          {rows.map((row, index) => {
            const x = left + index * slot + (slot - width) / 2
            const parts = [...GROUP_ORDER.map((g) => ({ color: GROUPS[g].color, value: fromEur(row.groups[g], currency) })), { color: AHEAD_COLOR, value: fromEur(row.ahead, currency) }]
              .filter((part) => part.value > 0)
            let base = 0
            const open = row.go && (() => set(row.go!))
            return (
              <g
                key={row.key} data-tip={index} data-do={open ? '' : undefined} onClick={open}
                {...(open ? { role: 'link', tabIndex: 0, 'aria-label': row.tip.join(', '), onKeyDown: (event: React.KeyboardEvent) => { if (event.key === 'Enter') open() } } : {})}
              >
                <rect x={left + index * slot} width={slot} height={H} fill={row.selected ? '#f3efe5' : 'transparent'} />
                {parts.map((part, i) => {
                  const from = y(base)
                  base += part.value
                  const gap = i ? (dense ? 1 : 2) : 0
                  const tall = Math.max(0, from - y(base) - gap)
                  const round = i === parts.length - 1 ? Math.min(4, width / 3, tall) : 0
                  const cap = round ? `q0 ${-round} ${round} ${-round}h${width - 2 * round}q${round} 0 ${round} ${round}` : `h${width}`
                  return <path key={part.color} d={`M${x} ${from - gap}v${-(tall - round)}${cap}v${tall - round}z`} fill={part.color} />
                })}
                {markBest && index === best && sums[index] > 0 && (
                  <text className="strong" x={Math.min(x + width / 2, W - 24)} y={y(sums[index]) - 5} textAnchor="middle">{Math.round(sums[index]).toLocaleString('de-DE')}</text>
                )}
                {(labelEvery === 1 || index === 0 || (index + 1) % labelEvery === 0) && (
                  <text x={x + width / 2} y={H - 7} textAnchor="middle">{narrow && row.short ? row.short : row.label}</text>
                )}
              </g>
            )
          })}
        </svg>
      )}
      {box}
    </div>
  )
}

export interface YearRow {
  label: string
  month: string
  cells: { color: string; outline?: boolean; tip: string[] }[]
}

/** The whole year: a row is a month, a field is a night. */
export function YearGrid({ rows, label }: { rows: YearRow[]; label: string }) {
  const [ref, W] = useWidth()
  const { set } = useQuery()
  const cells = rows.flatMap((row) => row.cells)
  const { box, handlers } = useTip((index) => cells[index].tip)
  const left = W < 520 ? 30 : 44
  const cell = (W - left) / 31
  const tall = Math.max(16, Math.min(24, cell))
  const H = 20 + rows.length * (tall + 2)
  let index = -1
  return (
    <div ref={ref} style={{ minHeight: 236 }}>
      {W > 0 && (
        <svg className="chart" width={W} height={H} role="img" aria-label={label} {...handlers}>
          {[1, 5, 10, 15, 20, 25, 30].map((day) => <text key={day} x={left + (day - 0.5) * cell} y={12} textAnchor="middle">{day}</text>)}
          {rows.map((row, r) => (
            <g key={row.month} data-do="" onClick={() => set({ days: row.month })}>
              <text x={0} y={20 + r * (tall + 2) + tall / 2 + 5}>{row.label}</text>
              {row.cells.map((c, d) => {
                index += 1
                return (
                  <rect key={d} data-tip={index} x={left + d * cell} y={20 + r * (tall + 2)} width={cell - 1.5} height={tall} rx={2} fill={c.color} stroke={c.outline ? '#d9d2c4' : undefined} />
                )
              })}
            </g>
          ))}
        </svg>
      )}
      {box}
    </div>
  )
}
