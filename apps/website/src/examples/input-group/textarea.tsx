import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupText, InputGroupTextarea } from "@/components/ui/input-group"

export default function InputGroupTextareaExample() {
  return (
    <InputGroup className="w-80">
      <InputGroupTextarea aria-label="Message" placeholder="Write a message" />
      <InputGroupAddon align="block-end">
        <InputGroupText>0 / 280</InputGroupText>
        <InputGroupButton variant="default" size="sm" className="ml-auto">Send</InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
