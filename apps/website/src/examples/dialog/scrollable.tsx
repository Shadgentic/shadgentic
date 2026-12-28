import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

export default function DialogScrollable() {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>Terms</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Terms of service</DialogTitle>
          <DialogDescription>Read the terms before you continue.</DialogDescription>
        </DialogHeader>
        <div className="max-h-48 overflow-y-auto pr-2 text-muted-foreground">
          {Array.from({ length: 8 }, (_, i) => (
            <p key={i} className="mb-2">
              Section {i + 1}. The service is provided as is, and these terms may change with notice.
            </p>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
