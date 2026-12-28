// Authored guidance for Direction. Explanations and recommendations only: specification facts come
// from the contract through the documentation dataset and are never restated here.

export default function DirectionGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Direction to give the Base UI components of an application, or of one region of it, the reading direction of its content. Wrap the application once, near the root, and set the same direction on the document&apos;s dir attribute: the provider changes how components behave, such as which arrow key moves forward and where popups open, while text and styles follow the dir attribute. Set both together, and change both together.</p>
      <p>For content in another direction inside a page, such as a right-to-left passage in a left-to-right page, nest a second provider and set dir on that region. The nearest provider wins. Read the current direction with useDirection when your own component needs it. Set the content&apos;s language with lang separately: direction does not imply a language.</p>
    </div>
  )
}
