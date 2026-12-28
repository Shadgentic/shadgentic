import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"

export default function NativeSelectBasic() {
  return (
    <NativeSelect aria-label="Country" defaultValue="fr">
      <NativeSelectOption value="de">Germany</NativeSelectOption>
      <NativeSelectOption value="fr">France</NativeSelectOption>
      <NativeSelectOption value="jp">Japan</NativeSelectOption>
    </NativeSelect>
  )
}
