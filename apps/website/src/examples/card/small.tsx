import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export default function CardSmall() {
  return (
    <Card size="sm" className="w-64">
      <CardHeader>
        <CardTitle>Storage</CardTitle>
      </CardHeader>
      <CardContent>4.2 GB of 10 GB used.</CardContent>
    </Card>
  )
}
