import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"

export default function PopoverWithHeader() {
  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" />}>Details</PopoverTrigger>
      <PopoverContent>
        <PopoverHeader>
          <PopoverTitle>Storage</PopoverTitle>
          <PopoverDescription>You have used 3.2 GB of 5 GB.</PopoverDescription>
        </PopoverHeader>
      </PopoverContent>
    </Popover>
  )
}
