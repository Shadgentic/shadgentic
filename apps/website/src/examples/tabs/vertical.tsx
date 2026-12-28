import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

export default function TabsVertical() {
  return (
    <Tabs defaultValue="overview" orientation="vertical" className="w-80">
      <TabsList>
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="activity">Activity</TabsTrigger>
        <TabsTrigger value="settings">Settings</TabsTrigger>
      </TabsList>
      <TabsContent value="overview">Usage this month and open issues.</TabsContent>
      <TabsContent value="activity">Recent deployments and comments.</TabsContent>
      <TabsContent value="settings">Project name and visibility.</TabsContent>
    </Tabs>
  )
}
