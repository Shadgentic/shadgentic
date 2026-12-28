import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

export default function NativeSelectInvalid() {
  return (
    <NativeSelect aria-label="Role" aria-invalid defaultValue="">
      <NativeSelectOption value="" disabled>Choose a role</NativeSelectOption>
      <NativeSelectOption value="admin">Admin</NativeSelectOption>
    </NativeSelect>
  )
}
