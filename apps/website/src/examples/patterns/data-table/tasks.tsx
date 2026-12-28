"use client"

import * as React from "react"
import {
  columnFacetingFeature,
  columnFilteringFeature,
  columnVisibilityFeature,
  createColumnHelper,
  createFacetedRowModel,
  createFacetedUniqueValues,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
  type Column,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type ReactTable,
  type Row,
  type SortingState,
} from "@tanstack/react-table"
import { ArrowDown, ArrowRight, ArrowUp, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, ChevronsUpDown, Circle, CircleCheck, CircleHelp, CircleOff, EyeOff, MoreHorizontal, PlusCircle, Settings2, Timer, X } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

// Upstream's tasks example (shadcn/ui apps/v4/app/(app)/examples/tasks at the locked commit), composing
// the house components: toolbar with faceted filters, sortable column headers, view options, row actions
// and pagination. The tasks are a local fixture; the data, its columns and the table state are the
// consumer's, computed by TanStack Table v9. Nothing is fetched or stored.

const features = tableFeatures({
  columnFacetingFeature,
  columnFilteringFeature,
  columnVisibilityFeature,
  rowPaginationFeature,
  rowSelectionFeature,
  rowSortingFeature,
  facetedRowModel: createFacetedRowModel(),
  facetedUniqueValues: createFacetedUniqueValues(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
  filterFns: { includesString: filterFn_includesString },
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
})
type Features = typeof features

type Task = { id: string; title: string; status: string; label: string; priority: string }
type Option = { label: string; value: string; icon?: React.ComponentType<{ className?: string }> }

const labels: Option[] = [
  { value: "bug", label: "Bug" },
  { value: "feature", label: "Feature" },
  { value: "documentation", label: "Documentation" },
]
const statuses: Option[] = [
  { value: "backlog", label: "Backlog", icon: CircleHelp },
  { value: "todo", label: "Todo", icon: Circle },
  { value: "in progress", label: "In Progress", icon: Timer },
  { value: "done", label: "Done", icon: CircleCheck },
  { value: "canceled", label: "Canceled", icon: CircleOff },
]
const priorities: Option[] = [
  { value: "low", label: "Low", icon: ArrowDown },
  { value: "medium", label: "Medium", icon: ArrowRight },
  { value: "high", label: "High", icon: ArrowUp },
]
const tasks: Task[] = [
  { id: "TASK-8782", title: "Validate the parser's input before it reaches the cache", status: "in progress", label: "documentation", priority: "medium" },
  { id: "TASK-7878", title: "Index the bandwidth report by region", status: "backlog", label: "documentation", priority: "medium" },
  { id: "TASK-7839", title: "Retry the export when the queue is full", status: "todo", label: "bug", priority: "high" },
  { id: "TASK-5562", title: "Compress the sensor archive before upload", status: "backlog", label: "feature", priority: "medium" },
  { id: "TASK-8686", title: "Rename the feed settings to match the docs", status: "canceled", label: "feature", priority: "medium" },
  { id: "TASK-1280", title: "Show the build duration in the summary", status: "done", label: "bug", priority: "high" },
  { id: "TASK-7262", title: "Paginate the audit log", status: "done", label: "feature", priority: "high" },
  { id: "TASK-1138", title: "Cache the pricing table for an hour", status: "in progress", label: "feature", priority: "medium" },
  { id: "TASK-7184", title: "Remove the unused theme tokens", status: "todo", label: "feature", priority: "low" },
  { id: "TASK-5160", title: "Handle a missing locale in the date formatter", status: "in progress", label: "documentation", priority: "high" },
  { id: "TASK-5618", title: "Explain the retry limits in the guide", status: "done", label: "documentation", priority: "medium" },
  { id: "TASK-6699", title: "Validate uploaded file names", status: "backlog", label: "feature", priority: "medium" },
]

function ColumnHeader<TValue>({ column, title }: { column: Column<Features, Task, TValue>; title: string }) {
  if (!column.getCanSort()) return <div>{title}</div>
  const sorted = column.getIsSorted()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="sm" className="-ms-3 h-8 data-popup-open:bg-accent" />}>
        <span>{title}</span>
        {sorted === "desc" ? <ArrowDown /> : sorted === "asc" ? <ArrowUp /> : <ChevronsUpDown />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => column.toggleSorting(false)}>
            <ArrowUp />
            Asc
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => column.toggleSorting(true)}>
            <ArrowDown />
            Desc
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => column.toggleVisibility(false)}>
          <EyeOff />
          Hide
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function FacetedFilter<TValue>({ column, title, options }: { column?: Column<Features, Task, TValue>; title: string; options: Option[] }) {
  const facets = column?.getFacetedUniqueValues()
  const selected = new Set(column?.getFilterValue() as string[])
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" size="sm" className="h-8 border-dashed" />}>
        <PlusCircle />
        {title}
        {selected.size > 0 && (
          <>
            <Separator orientation="vertical" className="mx-2 h-4" />
            {selected.size > 2 ? (
              <Badge variant="secondary" className="rounded-sm px-1 font-normal">
                {selected.size} selected
              </Badge>
            ) : (
              options
                .filter((o) => selected.has(o.value))
                .map((o) => (
                  <Badge variant="secondary" key={o.value} className="rounded-sm px-1 font-normal">
                    {o.label}
                  </Badge>
                ))
            )}
          </>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-50 p-0" align="start">
        <Command>
          <CommandInput placeholder={title} />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            <CommandGroup>
              {options.map((o) => {
                const isSelected = selected.has(o.value)
                return (
                  <CommandItem
                    key={o.value}
                    onSelect={() => {
                      if (isSelected) selected.delete(o.value)
                      else selected.add(o.value)
                      column?.setFilterValue(selected.size ? [...selected] : undefined)
                    }}
                  >
                    <Checkbox checked={isSelected} tabIndex={-1} aria-hidden />
                    {o.icon && <o.icon className="size-4 text-muted-foreground" />}
                    <span>{o.label}</span>
                    {facets?.get(o.value) && <span className="ms-auto font-mono text-xs text-muted-foreground">{facets.get(o.value)}</span>}
                  </CommandItem>
                )
              })}
            </CommandGroup>
            {selected.size > 0 && (
              <>
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem onSelect={() => column?.setFilterValue(undefined)} className="justify-center text-center">
                    Clear filters
                  </CommandItem>
                </CommandGroup>
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

function RowActions({ row }: { row: Row<Features, Task> }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" className="data-popup-open:bg-muted" />}>
        <MoreHorizontal />
        <span className="sr-only">Open menu for {row.original.id}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuGroup>
          <DropdownMenuItem>Edit</DropdownMenuItem>
          <DropdownMenuItem>Make a copy</DropdownMenuItem>
          <DropdownMenuItem>Favorite</DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">Delete</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const columnHelper = createColumnHelper<Features, Task>()
const columns = columnHelper.columns([
  columnHelper.display({
    id: "select",
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected()}
        indeterminate={table.getIsSomePageRowsSelected() && !table.getIsAllPageRowsSelected()}
        onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
        aria-label="Select all"
      />
    ),
    cell: ({ row }) => <Checkbox checked={row.getIsSelected()} onCheckedChange={(value) => row.toggleSelected(!!value)} aria-label={`Select ${row.original.id}`} />,
    enableSorting: false,
    enableHiding: false,
  }),
  columnHelper.accessor("id", { header: ({ column }) => <ColumnHeader column={column} title="Task" />, cell: ({ row }) => <div className="w-20">{row.getValue("id")}</div>, enableSorting: false, enableHiding: false }),
  columnHelper.accessor("title", {
    header: ({ column }) => <ColumnHeader column={column} title="Title" />,
    cell: ({ row }) => {
      const label = labels.find((l) => l.value === row.original.label)
      return (
        <div className="flex gap-2">
          {label && <Badge variant="outline">{label.label}</Badge>}
          <span className="max-w-125 truncate font-medium">{row.getValue("title")}</span>
        </div>
      )
    },
  }),
  columnHelper.accessor("status", {
    header: ({ column }) => <ColumnHeader column={column} title="Status" />,
    cell: ({ row }) => {
      const status = statuses.find((s) => s.value === row.getValue("status"))
      return status ? <div className="flex w-25 items-center gap-2">{status.icon && <status.icon className="size-4 text-muted-foreground" />}<span>{status.label}</span></div> : null
    },
    filterFn: (row, id, value) => (value as string[]).includes(row.getValue(id)),
  }),
  columnHelper.accessor("priority", {
    header: ({ column }) => <ColumnHeader column={column} title="Priority" />,
    cell: ({ row }) => {
      const priority = priorities.find((p) => p.value === row.getValue("priority"))
      return priority ? <div className="flex items-center gap-2">{priority.icon && <priority.icon className="size-4 text-muted-foreground" />}<span>{priority.label}</span></div> : null
    },
    filterFn: (row, id, value) => (value as string[]).includes(row.getValue(id)),
  }),
  columnHelper.display({ id: "actions", cell: ({ row }) => <RowActions row={row} /> }),
])

function Toolbar({ table }: { table: ReactTable<Features, Task> }) {
  const isFiltered = table.state.columnFilters.length > 0
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex flex-1 flex-wrap items-center gap-2">
        <Input placeholder="Filter tasks..." aria-label="Filter tasks" value={(table.getColumn("title")?.getFilterValue() as string) ?? ""} onChange={(e) => table.getColumn("title")?.setFilterValue(e.target.value)} className="h-8 w-38 lg:w-63" />
        <FacetedFilter column={table.getColumn("status")} title="Status" options={statuses} />
        <FacetedFilter column={table.getColumn("priority")} title="Priority" options={priorities} />
        {isFiltered && (
          <Button variant="ghost" size="sm" onClick={() => table.resetColumnFilters()}>
            Reset
            <X />
          </Button>
        )}
      </div>
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="h-8" />}>
            <Settings2 />
            View
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-38">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Toggle columns</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {table
                .getAllColumns()
                .filter((c) => typeof c.accessorFn !== "undefined" && c.getCanHide())
                .map((c) => (
                  <DropdownMenuCheckboxItem key={c.id} className="capitalize" checked={c.getIsVisible()} onCheckedChange={(value) => c.toggleVisibility(!!value)}>
                    {c.id}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button size="sm">Add Task</Button>
      </div>
    </div>
  )
}

const pageSizes = [5, 10, 20].map((n) => ({ value: `${n}`, label: `${n}` }))

function Pagination({ table }: { table: ReactTable<Features, Task> }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 px-2">
      <div className="flex-1 text-sm text-muted-foreground">
        {table.getFilteredSelectedRowModel().rows.length} of {table.getFilteredRowModel().rows.length} row(s) selected.
      </div>
      <div className="flex items-center gap-6 lg:gap-8">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium">Rows per page</p>
          <Select items={pageSizes} value={`${table.state.pagination.pageSize}`} onValueChange={(value) => table.setPageSize(Number(value))}>
            <SelectTrigger size="sm" className="w-18" aria-label="Rows per page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent side="top">
              {pageSizes.map((p) => (
                <SelectItem key={p.value} value={p.value}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex w-25 items-center justify-center text-sm font-medium">
          Page {table.state.pagination.pageIndex + 1} of {table.getPageCount()}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon-sm" onClick={() => table.setPageIndex(0)} disabled={!table.getCanPreviousPage()} aria-label="Go to first page">
            <ChevronsLeft className="rtl:rotate-180" />
          </Button>
          <Button variant="outline" size="icon-sm" onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()} aria-label="Go to previous page">
            <ChevronLeft className="rtl:rotate-180" />
          </Button>
          <Button variant="outline" size="icon-sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()} aria-label="Go to next page">
            <ChevronRight className="rtl:rotate-180" />
          </Button>
          <Button variant="outline" size="icon-sm" onClick={() => table.setPageIndex(table.getPageCount() - 1)} disabled={!table.getCanNextPage()} aria-label="Go to last page">
            <ChevronsRight className="rtl:rotate-180" />
          </Button>
        </div>
      </div>
    </div>
  )
}

export default function DataTableTasks() {
  const [rowSelection, setRowSelection] = React.useState({})
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>({})
  // Starts filtered by two statuses, as the library's filtered toolbar: the filter is the consumer's state.
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([{ id: "status", value: ["todo", "in progress"] }])
  const [sorting, setSorting] = React.useState<SortingState>([])

  const table = useTable({
    features,
    data: tasks,
    columns,
    state: { sorting, columnVisibility, rowSelection, columnFilters },
    initialState: { pagination: { pageIndex: 0, pageSize: 5 } },
    enableRowSelection: true,
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
  })

  return (
    <div className="flex w-full flex-col gap-4">
      <Toolbar table={table} />
      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} colSpan={header.colSpan}>
                    {header.isPlaceholder ? null : <table.FlexRender header={header} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} data-state={row.getIsSelected() && "selected"}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <Pagination table={table} />
    </div>
  )
}
