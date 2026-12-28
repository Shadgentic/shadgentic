import { Button } from "@/components/ui/button"
import { ButtonGroup } from "@/components/ui/button-group"

export default function ButtonGroupNested() {
  return (
    <ButtonGroup aria-label="Editor">
      <ButtonGroup aria-label="Text style">
        <Button variant="outline">Bold</Button>
        <Button variant="outline">Italic</Button>
      </ButtonGroup>
      <ButtonGroup aria-label="Publish">
        <Button variant="outline">Save</Button>
      </ButtonGroup>
    </ButtonGroup>
  )
}
