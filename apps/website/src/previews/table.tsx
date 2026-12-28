// Table preview adapter: the installed Table with a header, rows, a footer and a caption. Rows are
// consumer data; row hover is live only and the selected row is the consumer's data-state.

import type { PreviewAdapter } from "@/components/docs/previews"
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const tablePreview: PreviewAdapter = {
  component: "table",
  anatomy: {
    parts: ["part.root", "part.header", "part.head", "part.body", "part.row", "part.cell", "part.footer", "part.caption"],
    render: () => (
      <div className="w-96">
        <Table>
          <TableCaption>Recent invoices.</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>INV-001</TableCell>
              <TableCell>Paid</TableCell>
            </TableRow>
            <TableRow data-state="selected">
              <TableCell>INV-002</TableCell>
              <TableCell>Pending</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell>Total</TableCell>
              <TableCell>2</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>
    ),
  },
}
