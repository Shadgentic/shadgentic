// Authored guidance for Code Block. Explanations and recommendations only: specification facts come
// from the contract through the documentation dataset and are never restated here.

export default function CodeBlockGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Code Block to show code, commands or program output: a header with a title such as the file name or language, a copy action, and the code as lines you can number, wrap or mark as highlighted, added or removed. The code is shown as text; running, editing and generating it stay in your application.</p>
      <p>Highlight code with the useHighlightedCode hook and pass its lines as children; the colors come from the highlighter’s themes, so check their contrast in both color modes. Give the block a title when its purpose is not clear from the text around it, because the scrollable content takes keyboard focus.</p>
    </div>
  )
}
