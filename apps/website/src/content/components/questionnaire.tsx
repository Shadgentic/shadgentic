// Authored guidance for Questionnaire. Explanations and recommendations only: specification facts come
// from the contract through the documentation dataset and are never restated here.

export default function QuestionnaireGuidance() {
  return (
    <div className="flex flex-col gap-3 text-muted-foreground">
      <p>Use Questionnaire to ask a short sequence of questions one at a time, such as clarifying a request before an agent starts: single or multiple choice answers, an optional freeform answer, and navigation that validates each step. It is a form, so read the answers on submit from its form data.</p>
      <p>Keep branching, saving drafts, sending answers and schema validation in your application: disable the items that no longer apply, restore a draft through the default values, and pass items to the root so the first question renders on the server. Give every question a title, describe it when the choices need context, and keep choice labels short enough to scan.</p>
    </div>
  )
}
