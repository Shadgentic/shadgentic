import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"

export default function CardWithFooter() {
  return (
    <Card className="w-80">
      <CardHeader>
        <CardTitle>Delete project</CardTitle>
      </CardHeader>
      <CardContent>This removes the project and its history.</CardContent>
      <CardFooter className="justify-end gap-2">
        <Button variant="outline" size="sm">
          Cancel
        </Button>
        <Button variant="destructive" size="sm">
          Delete
        </Button>
      </CardFooter>
    </Card>
  )
}
