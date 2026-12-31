// components/admin/record/Figures.tsx
// Tiles with one number each, and horizontal bars.
import { percent } from './format'

export interface Figure {
  label: string
  hint?: string
  value: string
  change?: React.ReactNode
}

export function Figures({ items, className = '' }: { items: Figure[]; className?: string }) {
  return (
    <div className={`figs ${className}`}>
      {items.map(({ label, hint, value, change }) => (
        <div key={label}><span className="mut">{label}</span>{hint && <small>{hint}</small>}<strong>{value}</strong>{change}</div>
      ))}
    </div>
  )
}

export interface BarRow {
  label: string
  value: number
  text: string
  note?: string
}

export function Bars({ rows, color = '#86650d' }: { rows: BarRow[]; color?: string }) {
  const top = Math.max(...rows.map((row) => row.value), 0) || 1
  return (
    <div className="bars">
      {rows.map((row) => (
        <div key={row.label}>
          <span>{row.label}</span>
          <span className="track"><i style={{ width: percent(row.value > 0 ? Math.max(0.015, row.value / top) : 0), background: color }} /></span>
          <b className="num">{row.text}</b>
          {row.note !== undefined && <span className="mut num">{row.note}</span>}
        </div>
      ))}
    </div>
  )
}
