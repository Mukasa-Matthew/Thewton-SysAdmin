'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { Search } from 'lucide-react'

import { StatusBadge } from '@/components/status-badge'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useServers, type Server as ApiServer } from '@/lib/inventory'
import { servers as mockServers, type MockServer } from '@/lib/mock-data'

type ServerRow = {
  id: string
  name: string
  hostname: string
  os: string
  status: 'REACHABLE' | 'UNREACHABLE' | 'UNKNOWN'
  cpuPercent: number
  ramPercent: number
  diskPercent: number
  lastCheckedAt: string
}

function mapApiServer(server: ApiServer, mock?: MockServer): ServerRow {
  return {
    id: server.id,
    name: server.name,
    hostname: server.hostname,
    os: server.osName
      ? `${server.osName}${server.osVersion ? ` ${server.osVersion}` : ''}`.trim()
      : (mock?.os ?? '—'),
    status: server.status,
    cpuPercent: mock?.cpuPercent ?? 0,
    ramPercent: mock?.ramPercent ?? 0,
    diskPercent: mock?.diskPercent ?? 0,
    lastCheckedAt: server.lastCheckedAt ?? mock?.lastCheckedAt ?? new Date().toISOString(),
  }
}

function mapMockServer(server: MockServer): ServerRow {
  return {
    id: server.id,
    name: server.name,
    hostname: server.hostname,
    os: server.os,
    status: server.status,
    cpuPercent: server.cpuPercent,
    ramPercent: server.ramPercent,
    diskPercent: server.diskPercent,
    lastCheckedAt: server.lastCheckedAt,
  }
}

const columns: ColumnDef<ServerRow>[] = [
  {
    accessorKey: 'name',
    header: 'Name',
    cell: ({ row }) => (
      <div>
        <Link
          href={`/servers/detail/?id=${row.original.id}`}
          className="font-medium text-primary hover:underline"
        >
          {row.original.name}
        </Link>
        <p className="text-xs text-muted-foreground">{row.original.hostname}</p>
      </div>
    ),
  },
  { accessorKey: 'os', header: 'OS' },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => (
      <StatusBadge
        status={
          row.original.status === 'UNKNOWN' ? 'UNREACHABLE' : row.original.status
        }
      />
    ),
  },
  {
    accessorKey: 'cpuPercent',
    header: 'CPU',
    cell: ({ row }) => `${row.original.cpuPercent}%`,
  },
  {
    accessorKey: 'ramPercent',
    header: 'RAM',
    cell: ({ row }) => `${row.original.ramPercent}%`,
  },
  {
    accessorKey: 'diskPercent',
    header: 'Disk',
    cell: ({ row }) => `${row.original.diskPercent}%`,
  },
  {
    accessorKey: 'lastCheckedAt',
    header: 'Last check',
    cell: ({ row }) =>
      new Date(row.original.lastCheckedAt).toLocaleString(undefined, {
        dateStyle: 'short',
        timeStyle: 'short',
      }),
  },
]

export default function ServersPage() {
  const { data: apiServers, isLoading, isError } = useServers()
  const [filter, setFilter] = useState('')

  const rows = useMemo(() => {
    if (apiServers && apiServers.length > 0) {
      return apiServers.map((server) => {
        const mock = mockServers.find(
          (m) => m.name === server.name || m.id === server.id,
        )
        return mapApiServer(server, mock)
      })
    }
    if (isError || (!isLoading && (!apiServers || apiServers.length === 0))) {
      return mockServers.map(mapMockServer)
    }
    return []
  }, [apiServers, isError, isLoading])

  const table = useReactTable({
    data: rows,
    columns,
    state: { globalFilter: filter },
    onGlobalFilterChange: setFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    globalFilterFn: (row, _columnId, value) => {
      const q = String(value).toLowerCase()
      const s = row.original
      return (
        s.name.toLowerCase().includes(q) ||
        s.hostname.toLowerCase().includes(q) ||
        s.os.toLowerCase().includes(q)
      )
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Servers</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Infrastructure inventory with reachability and resource utilization
          </p>
        </div>
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search servers…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="py-12 text-center text-muted-foreground">
                  Loading servers…
                </TableCell>
              </TableRow>
            ) : table.getRowModel().rows.length > 0 ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="cursor-pointer">
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="py-12 text-center text-muted-foreground">
                  No servers match your search.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
