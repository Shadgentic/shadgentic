// Questionnaire preview adapter: the installed Questionnaire with one item in each attribute-driven
// state the contract lists (checked, multiple, invalid, disabled), and a composition with the
// progress, a described item, choices with descriptions and shortcut keys, a freeform input and
// the actions. Root items are passed so the server renders the active item (without them every
// item stays hidden until the client lays the questionnaire out).

import type { ReactNode } from "react"

import type { PreviewAdapter } from "@/components/docs/previews"
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@/components/ui/questionnaire"

const ANSWERS = [
  { value: "docs", label: "Documentation" },
  { value: "tests", label: "Tests" },
  { value: "release", label: "Release notes" },
]

function One({ multiple, invalid, disabled, checked = [] }: { multiple?: boolean; invalid?: boolean; disabled?: boolean; checked?: string[] }): ReactNode {
  return (
    <Questionnaire className="w-72" items={[{ name: "focus", choices: ANSWERS.map(({ value }) => ({ value })) }]}>
      <QuestionnaireItem name="focus" multiple={multiple} invalid={invalid} disabled={disabled}>
        <QuestionnaireTitle>What should the agent work on?</QuestionnaireTitle>
        <QuestionnaireChoices>
          {ANSWERS.map(({ value, label }) => (
            <QuestionnaireChoice key={value} value={value} defaultChecked={checked.includes(value)}>
              {label}
            </QuestionnaireChoice>
          ))}
        </QuestionnaireChoices>
        <QuestionnaireError />
      </QuestionnaireItem>
    </Questionnaire>
  )
}

export const questionnairePreview: PreviewAdapter = {
  component: "questionnaire",
  states: {
    render: {
      "state.checked": () => <One checked={["docs"]} />,
      "state.multiple": () => <One multiple checked={["docs", "tests"]} />,
      "state.invalid": () => <One invalid />,
      "state.disabled": () => <One disabled />,
    },
  },
  anatomy: {
    parts: ["part.root", "part.progress", "part.item", "part.title", "part.description", "part.choices", "part.choice", "part.indicator", "part.choice-label", "part.choice-description", "part.shortcut", "part.input", "part.actions", "part.previous", "part.skip", "part.next", "part.submit"],
    render: () => (
      <Questionnaire
        className="w-80"
        shortcuts="letters"
        items={[
          { name: "focus", choices: ANSWERS.map(({ value }) => ({ value })) },
          { name: "notes", required: false },
        ]}
      >
        <QuestionnaireProgress />
        <QuestionnaireItem name="focus">
          <QuestionnaireTitle>What should the agent work on?</QuestionnaireTitle>
          <QuestionnaireDescription>Choose one, or describe another task.</QuestionnaireDescription>
          <QuestionnaireChoices>
            {ANSWERS.map(({ value, label }) => (
              <QuestionnaireChoice key={value} value={value}>
                {label}
                {value === "docs" ? <QuestionnaireChoiceDescription>Update the guides and references.</QuestionnaireChoiceDescription> : null}
              </QuestionnaireChoice>
            ))}
          </QuestionnaireChoices>
          <QuestionnaireInput placeholder="Something else" aria-label="Something else" />
          <QuestionnaireError />
        </QuestionnaireItem>
        <QuestionnaireItem name="notes">
          <QuestionnaireTitle>Anything else?</QuestionnaireTitle>
          <QuestionnaireInput placeholder="Notes" aria-label="Notes" />
        </QuestionnaireItem>
        <QuestionnaireActions>
          <QuestionnairePrevious />
          <QuestionnaireSkip />
          <QuestionnaireNext />
          <QuestionnaireSubmit />
        </QuestionnaireActions>
      </Questionnaire>
    ),
  },
}
