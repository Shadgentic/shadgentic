import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

export default function DialogNonModal() {
  // modal={false}: the page stays interactive and focus is not trapped.
  return (
    <Dialog modal={false}>
      <DialogTrigger render={<Button variant="outline" />}>Open non-modal</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Notes</DialogTitle>
          <DialogDescription>The page behind stays usable while this is open.</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  )
}
