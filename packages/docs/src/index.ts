// @shadgentic/docs: deterministic documentation dataset generation. Pure core.

export { closureViolations, definitions, dependencies, type ClosureViolation } from "./closure.ts"
export { ARTIFACT_FORMAT, ARTIFACT_MANIFEST, ARTIFACT_ROOT, buildArtifacts, RELEASE_NOTICE, serialize, verifyArtifacts, type ArtifactDocument, type ArtifactEntry, type ArtifactManifest } from "./artifacts.ts"
export type { Audience, DocsDataset, DocumentRef, EvidenceAvailability, EvidenceStatus, Manifest, ParityInput, ParitySummary, ProjectedDocument, TokenEntry } from "./dataset.ts"
export { availabilityOf, summarizeParity, type ParityProvider } from "./parity.ts"
export { GENERATOR, generateDocs, parityPairs, INTERNAL_NOTICE, OUTPUT_FILES, scanOutput, verifyOutput, type GenerateResult } from "./generate.ts"
export { buildRelease, RELEASE_FORMAT, RELEASE_MANIFEST, REGISTRY_NOT_INSTALLABLE, releaseTargets, verifyRelease, type BlockerInput, type LockInput, type ReleaseManifest, type ReleaseResult } from "./release.ts"
export { TYPOGRAPHY_NOTES, typographyRecipes, type RecipeValue, type TextStyleCapture, type TypographyFoundation, type TypographyRecipe } from "./typography.ts"
