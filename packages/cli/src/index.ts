// @shadgentic/cli: company repositories (M6). The `shadgentic` command is src/cli.ts.

export { adopt, classResolver, mergeComponent, type AdoptData, type AdoptOptions, type AdoptResult, type ComponentResult, type TokenProposal } from "./adopt.ts"
export { check, fix, type CheckResult, type FixResult } from "./check.ts"
export { CONFIG_FILE, DEFAULT_CONFIG, parseConfig, readConfig, type Config } from "@shadgentic/sync"
export { addArgs, APP_PATHS, appFiles, componentsJson, STYLES, type Style } from "./app.ts"
export { init, initFiles, KEPT_IF_PRESENT, setupFiles, type InitOptions } from "./init.ts"
export { copyTemplate, makeTemplate, withoutLibraryIdentity } from "./template.ts"
export { onlyTokenClasses } from "./propose.ts"
export { PLUGIN_FILES, PLUGIN_FOLDER } from "./plugin.ts"
export { SKILLS_FOLDER, skillNames, writeSkills } from "./skills.ts"
export { unzip, zip } from "./zip.ts"
