// components/admin/record/Table.tsx
/** First column is text, the others are numbers. */
export function Table({ head, rows, foot }: { head: string[]; rows: React.ReactNode[][]; foot?: React.ReactNode[] }) {
  return (
    <div className="scroll">
      <table className="tab">
        <thead><tr>{head.map((text, i) => <th key={text} scope="col" className={i ? 'r' : undefined}>{text}</th>)}</tr></thead>
        <tbody>{rows.map((cells, r) => <tr key={r}>{cells.map((cell, i) => <td key={i} className={i ? 'r num' : undefined}>{cell}</td>)}</tr>)}</tbody>
        {foot && <tfoot><tr>{foot.map((cell, i) => <td key={i} className={i ? 'r num' : undefined}>{cell}</td>)}</tr></tfoot>}
      </table>
    </div>
  )
}
