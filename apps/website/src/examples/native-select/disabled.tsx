import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

export default function NativeSelectDisabled() {
  return (
    <NativeSelect aria-label="Plan" disabled defaultValue="pro">
      <NativeSelectOption value="pro">Pro</NativeSelectOption>
    </NativeSelect>
  )
}
