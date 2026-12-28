// Authored guidance for Chart. Explanations and recommendations only: specification facts come from
// the contract through the documentation dataset and are never restated here.

export default function ChartGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Chart to present a Recharts chart with the text, grid, tooltip and legend styles of the design system. Compose the chart itself with Recharts (bars, lines, areas, pies, radars), describe each series once in the configuration, and reference its color as var(--color-key) in the series props. The chart-1 to chart-5 colors are a palette designed for series in both color modes.</p>
      <p>Write the configuration in code: its keys and colors are inserted into a style element as they are, so never build them from user input. Give every chart an accessible name and offer its data in another form, such as a table or a short summary, and do not rely on color alone to tell series apart.</p>
    </div>
  )
}
