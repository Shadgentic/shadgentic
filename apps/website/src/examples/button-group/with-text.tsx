import { Button } from "@/components/ui/button"
import { ButtonGroup, ButtonGroupSeparator, ButtonGroupText } from "@/components/ui/button-group"

export default function ButtonGroupWithText() {
  return (
    <ButtonGroup aria-label="Zoom">
      <ButtonGroupText>Zoom</ButtonGroupText>
      <Button variant="outline" aria-label="Zoom out">-</Button>
      <ButtonGroupSeparator />
      <Button variant="outline" aria-label="Zoom in">+</Button>
    </ButtonGroup>
  )
}
