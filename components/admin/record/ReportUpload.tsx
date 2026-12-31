// components/admin/record/ReportUpload.tsx
// A platform's report: choose the file, see what will change, save. The file is read in the
// browser; only the needed columns go to the server.
'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { importReport, previewReport } from '@/actions/channels'
import { PLATFORM_CHANNELS } from '@/lib/channels'
import { countBookings, stayTextWithYear } from '@/lib/dates'
import { keepKnownColumns, parseTable, type Cell } from '@/lib/platformReport'
import type { ImportResult } from '@/lib/reportImport'
import type { ImportStep } from '@/lib/reportMatch'
import { money, plural } from './format'
import { useSave } from './Toast'

async function readFile(file: File): Promise<Cell[][]> {
  if (/\.(csv|txt|tsv)$/i.test(file.name)) return parseTable(await file.text())
  // The Excel reader is large, so it is loaded only when somebody needs it.
  const { read, utils } = await import('@e965/xlsx')
  const book = read(await file.arrayBuffer(), { dense: true })
  return utils.sheet_to_json<Cell[]>(book.Sheets[book.SheetNames[0]], { header: 1, raw: true, defval: '' })
}

const GROUPS: { type: ImportStep['type']; title: string }[] = [
  { type: 'FILL', title: 'Dopuniće se cijena i podaci' },
  { type: 'ADD', title: 'Dodaće se' },
  { type: 'CANCEL', title: 'Otkazano na platformi' },
  { type: 'CLASH', title: 'Preskače se, noći već drži druga rezervacija' },
]

export function ReportUpload({ apartments }: { apartments: { id: string; name: string }[] }) {
  const [channel, setChannel] = useState('BOOKING')
  const [rows, setRows] = useState<Cell[][] | null>(null)
  const [names, setNames] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState<ImportResult | null>(null)
  const [result, setResult] = useState<{ text: string; notInReport: string[] } | null>(null)
  const [pasted, setPasted] = useState('')
  const { save, pending, error, setError } = useSave()
  const file = useRef<HTMLInputElement>(null)

  const show = (table: Cell[][], apartmentNames = names, platform = channel) => {
    setRows(table)
    setResult(null)
    save(() => previewReport({ channel: platform, rows: table, apartments: apartmentNames }), {
      inPlace: true, done: setPreview, failed: () => setPreview(null),
    })
  }
  const open = async (chosen: File | undefined) => {
    if (!chosen) return
    setError('')
    try {
      show(keepKnownColumns(await readFile(chosen)))
    } catch {
      setPreview(null)
      setError('Fajl se ne može otvoriti. Preuzmite izvještaj ponovo kao CSV ili Excel.')
    }
  }
  const reset = () => { setRows(null); setPreview(null); setNames({}); setPasted(''); if (file.current) file.current.value = '' }

  const steps = preview?.plan.steps ?? []
  const useful = steps.filter((s) => s.type === 'FILL' || s.type === 'ADD' || s.type === 'CANCEL').length

  return (
    <div>
      <div className="fields">
        <label>Platforma
          <select value={channel} onChange={(event) => { setChannel(event.target.value); if (rows) show(rows, names, event.target.value) }}>
            {PLATFORM_CHANNELS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
          </select>
        </label>
      </div>
      <div className="drop">
        <label className="btn main">Izaberi fajl (Excel ili CSV)
          <input ref={file} className="hide" type="file" accept=".xls,.xlsx,.csv,.txt" onChange={(event) => open(event.target.files?.[0])} />
        </label>
        <details>
          <summary>Ili zalijepi tabelu iz Excela</summary>
          <textarea className="in" aria-label="Tabela iz Excela" value={pasted} onChange={(event) => setPasted(event.target.value)} />
          <button type="button" className="btn small" disabled={!pasted.trim() || pending} onClick={() => show(keepKnownColumns(parseTable(pasted)))}>Pročitaj</button>
        </details>
      </div>
      {pending && <p className="para mut">Čitam...</p>}
      {error && <p className="err" role="alert">{error}</p>}

      {preview && rows && !result && (
        <div className="preview">
          {preview.unknownNames.map((name) => (
            <label key={name} className="field question">{name ? `Koji je ovo apartman: „${name}“?` : 'Za koji apartman je ovaj izvještaj?'}
              <select value={names[name] ?? ''} onChange={(event) => { const next = { ...names, [name]: event.target.value }; setNames(next); show(rows, next) }}>
                <option value="">Izaberi...</option>
                {apartments.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
          ))}
          {GROUPS.map(({ type, title }) => {
            const list = steps.filter((step) => step.type === type)
            return list.length > 0 && (
              <details key={type} open={type !== 'FILL'}>
                <summary><b>{title}: {countBookings(list.length)}</b></summary>
                <ul className="hist">
                  {list.map(({ row }) => (
                    <li key={`${row.reference} ${row.from} ${row.property}`}>
                      {stayTextWithYear(row.from, row.to)}{row.property && `, ${row.property}`}{row.guest && `, ${row.guest}`}
                      {row.total !== null && type !== 'CANCEL' && <>, <b>{money(row.total)}</b>{row.commission !== null && `, provizija ${money(row.commission)}`}</>}
                    </li>
                  ))}
                </ul>
              </details>
            )
          })}
          {preview.problems.length > 0 && (
            <details><summary className="red">Nije pročitano: {plural(preview.problems.length, 'red', 'reda', 'redova')}</summary>
              <ul className="hist">{preview.problems.map((p) => <li key={p.row}>Red {p.row}: {p.reason}</li>)}</ul>
            </details>
          )}
          <div className="acts below">
            <button type="button" className="btn gold" disabled={pending || useful === 0}
              onClick={() => save(() => importReport({ channel, rows, apartments: names }), {
                inPlace: true,
                done: (value) => {
                  setResult({ text: `Dopunjeno: ${countBookings(value.filled)}. Dodano: ${countBookings(value.added)}. Otkazano: ${countBookings(value.cancelled)}.`, notInReport: value.notInReport })
                  reset()
                },
              })}>
              {useful === 0 ? 'Nema ništa novo' : 'Sačuvaj'}
            </button>
            <button type="button" className="btn soft" onClick={reset}>Odustani</button>
          </div>
        </div>
      )}

      {result && (
        <div className="preview">
          <p className="state">{result.text}</p>
          {result.notInReport.length > 0 && (
            <>
              <p className="para">Ovih rezervacija nema u izvještaju. Ako je datume zatvorio domaćin, otvorite ih i označite da to nije bio gost:</p>
              <p className="chips-line">{result.notInReport.map((id, i) => <span key={id}><Link href={`/admin/bookings/${id}`}>Rezervacija {i + 1}</Link></span>)}</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
