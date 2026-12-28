// Executable demos of the questionnaire examples, keyed by the contract's example ids. Loaded only by
// the questionnaire documentation route (OI-006); titles, descriptions and files stay in ../index.ts.

import type { ComponentType } from "react"

import QuestionnaireAnimated from "./animated"
import QuestionnaireCard from "./card"
import QuestionnaireConditional from "./conditional"
import QuestionnaireControlled from "./controlled"
import QuestionnaireDemo from "./demo"
import QuestionnaireDialog from "./dialog"
import QuestionnaireFreeform from "./freeform"
import QuestionnaireMultiple from "./multiple"
import QuestionnaireNavigationState from "./navigation-state"
import QuestionnaireProgressExample from "./progress"
import QuestionnaireResume from "./resume"
import QuestionnaireShortcuts from "./shortcuts"
import QuestionnaireSkipExample from "./skip"

export const demos: Record<string, ComponentType> = {
  "example.demo": QuestionnaireDemo,
  "example.card": QuestionnaireCard,
  "example.multiple": QuestionnaireMultiple,
  "example.freeform": QuestionnaireFreeform,
  "example.skip": QuestionnaireSkipExample,
  "example.progress": QuestionnaireProgressExample,
  "example.shortcuts": QuestionnaireShortcuts,
  "example.controlled": QuestionnaireControlled,
  "example.navigation-state": QuestionnaireNavigationState,
  "example.conditional": QuestionnaireConditional,
  "example.resume": QuestionnaireResume,
  "example.dialog": QuestionnaireDialog,
  "example.animated": QuestionnaireAnimated,
}
