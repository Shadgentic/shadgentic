import { NativeSelect, NativeSelectOptGroup, NativeSelectOption } from "@/components/ui/native-select"

export default function NativeSelectGroups() {
  return (
    <NativeSelect aria-label="Time zone" defaultValue="europe/paris">
      <NativeSelectOptGroup label="Europe">
        <NativeSelectOption value="europe/paris">Paris</NativeSelectOption>
        <NativeSelectOption value="europe/berlin">Berlin</NativeSelectOption>
      </NativeSelectOptGroup>
      <NativeSelectOptGroup label="Asia">
        <NativeSelectOption value="asia/tokyo">Tokyo</NativeSelectOption>
      </NativeSelectOptGroup>
    </NativeSelect>
  )
}
