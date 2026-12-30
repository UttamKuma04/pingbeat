import React, { useMemo, useState } from 'react'
import { Empty } from './app/ui'

function compare(a, b) {
  if (a === b) return 0
  if (a == null) return -1
  if (b == null) return 1
  return a > b ? 1 : -1
}

// Pass a module-level `columns` array: the sort below is memoised on it.
function DataTable({
  columns,
  rows,
  rowKey = (row) => row.id,
  pageSize = 10,
  emptyTitle = 'Nothing here yet',
  onRowClick,
  defaultSortKey,
  defaultSortDir = 'asc',
}) {
  const [sortKey, setSortKey] = useState(defaultSortKey || columns[0].key)
  const [sortDir, setSortDir] = useState(defaultSortDir)
  const [page, setPage] = useState(1)

  const sortedRows = useMemo(() => {
    const column = columns.find((item) => item.key === sortKey)
    const valueOf = column.sortValue || ((row) => row[sortKey])
    const direction = sortDir === 'asc' ? 1 : -1
    return [...rows].sort((a, b) => direction * compare(valueOf(a), valueOf(b)))
  }, [columns, rows, sortDir, sortKey])

  const pageCount = Math.max(1, Math.ceil(sortedRows.length / pageSize))
  const current = Math.min(page, pageCount)
  const first = (current - 1) * pageSize
  const pagedRows = sortedRows.slice(first, first + pageSize)

  function sortBy(key) {
    setSortDir(sortKey === key && sortDir === 'asc' ? 'desc' : 'asc')
    setSortKey(key)
    setPage(1)
  }

  if (rows.length === 0) return <Empty title={emptyTitle} />

  return (
    <>
      <div className="ap-table-wrap">
        <table className="ap-table">
          <thead>
            <tr>
              {columns.map((column) => {
                const sorted = sortKey === column.key
                return (
                  <th
                    key={column.key}
                    scope="col"
                    className={column.align === 'right' ? 'is-num' : undefined}
                    aria-sort={sorted ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined}
                  >
                    <button type="button" onClick={() => sortBy(column.key)}>
                      {column.header}{sorted && (sortDir === 'asc' ? ' ↑' : ' ↓')}
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {pagedRows.map((row) => (
              <tr
                key={rowKey(row)}
                className={onRowClick ? 'is-clickable' : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onClick={onRowClick && (() => onRowClick(row))}
                onKeyDown={onRowClick && ((event) => {
                  if (event.key === 'Enter' && event.target === event.currentTarget) onRowClick(row)
                })}
              >
                {columns.map((column) => (
                  <td key={column.key} className={column.align === 'right' ? 'is-num' : undefined}>
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pageCount > 1 && (
        <div className="ap-pager">
          <span>{first + 1} to {Math.min(first + pageSize, sortedRows.length)} of {sortedRows.length}</span>
          <div>
            <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)}>Back</button>
            <button type="button" disabled={current === pageCount} onClick={() => setPage(current + 1)}>Next</button>
          </div>
        </div>
      )}
    </>
  )
}

export default DataTable
