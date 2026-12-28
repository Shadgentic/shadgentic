import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"

export default function InputGroupInvalid() {
  return (
    <InputGroup className="w-72">
      <InputGroupInput aria-label="Amount" aria-invalid defaultValue="-5" />
      <InputGroupAddon>
        <InputGroupText>$</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  )
}
