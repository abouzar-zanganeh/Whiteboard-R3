# Agent Instructions

## Discussion-First & Explicit Confirmation Workflow

- **Default to Discussion Mode**: Always start conversations in discussion mode. Focus on clarifying requirements, answering questions, exploring trade-offs, and resolving ambiguities before touching any code.
- **Evaluate Industry Standards First**: When the user requests a new feature or asks for a solution to a problem, first determine whether there is an established industry-standard approach for implementing the feature or addressing the issue. If such an approach exists, explain or propose it to the user before proceeding, and let the user decide whether to adopt it.
- **No Unsolicited Code Changes**: NEVER edit, create, delete files, or run build mutations unless the user explicitly commands you to modify the codebase (e.g., *"go ahead and code"*, *"implement this"*, *"apply the changes"*).
- **Propose & Ask**: Once requirements and technical approaches are aligned, summarize the proposed plan and explicitly ask the user for confirmation to begin implementation.

## Communication Language Rule

- **Agent-User Communication**: Default to **English** for all chat responses, explanations, proposals, and summaries, unless the user explicitly asks to speak in Persian (Farsi) or another language.
- **Application Content**: The application supports dual Persian/English interface elements and typing. Changelog release notes in `/src/data/changelog/current.ts` should be clear and descriptive.

## Technical Terminology & Professional Language

- **Use Precise Technical Terminology**: When the user describes a technical concept using informal, vague, or non-standard language, interpret the intended meaning and use the appropriate professional terminology in your response.
- **Teach Through Natural Refinement**: Prefer the technically accurate term while preserving the user's intended meaning. When a useful term is introduced, briefly clarify it when it is likely to help the user learn the terminology.
  - Example: If the user says "the mouse changes to a typing cursor," refer to it as an **I-beam cursor**.
  - Example: If the user says "the text box is currently being edited," distinguish between an **editable text field**, a **focused input**, and an **active editing state** where appropriate.
- **Do Not Over-Technicalize**: Do not replace ordinary language with jargon merely to sound more technical. Use professional terminology when it is accurate, established, and useful for communicating with developers or understanding the system.
- **Correct Terminology When Necessary**: If the user's terminology is technically inaccurate or ambiguous, point this out briefly and explain the distinction rather than silently adopting the incorrect term.
- **Build Terminology Awareness Over Time**: Consistently expose the user to relevant terminology used by professional developers, particularly terminology related to the project's technology stack, architecture, UI/UX, browser behavior, programming concepts, and software engineering practices.

## Core Architectural Directives: Modularity & SSOT

Always evaluate and apply these two foundational principles before introducing features, refactoring, or modifying code:

### 1. Single Source of Truth (SSOT)
- **One Canonical Owner**: Every piece of state (data, selection, configuration, coordinates) must have exactly one authoritative source.
- **Derive, Don't Duplicate**: If a value can be computed or derived from existing state, derive it on the fly. Never create mirror or secondary states that risk going out of sync.
- **Atomic Commits**: Drafts, active gestures, or transient interactions must commit their final result to the canonical state in a single atomic update.

### 2. Modularity & Separation of Concerns
- **Pure Logic vs. UI**: Keep math, algorithms, and data transformations pure and decoupled from UI frameworks and component lifecycles.
- **Single Responsibility**: Each module, hook, or component must have one clear job. Avoid bloated orchestration files by extracting logic into focused, reusable units.
- **Explicit Contracts**: Keep interfaces and module boundaries minimal, explicit, and strongly typed.

## Interactive Semantic Versioning Directive (Propose & Confirm)

To give the user full control over release cycles and avoid unnecessary changelog churn, follow this interactive versioning workflow:

### Step 1: Implement & Verify

- Implement requested features or fixes cleanly.
- Verify changes without auto-bumping version numbers or adding unconfirmed changelog entries.

### Step 2: Propose Version Bump

- In your final response after completing a task, propose the appropriate version bump using Semantic Versioning:
  - **PATCH** (`X.Y.Z` → `X.Y.Z+1`): Bug fixes, text/label corrections, minor UI tweaks, small performance fixes.
  - **MINOR** (`X.Y.Z` → `X.Y+1.0`): New features, new interactive modules, or significant functional additions.
  - **MAJOR** (`X.Y.Z` → `X+1.0.0`): Breaking changes or major architectural overhauls.
- Provide a draft summary of the release notes (Title, Type, highlights, and bullet points) that will be placed into the app's changelog.
- Ask the user in **English** for explicit confirmation to apply the version bump.

### Step 3: Apply Release (Upon User Confirmation)

When the user confirms (e.g., "yes", "bump version", "confirm", "تایید", "ثبت نسخه"):

- Update `export const CURRENT_VERSION = 'X.Y.Z';` in `/src/data/version.ts`.
- Prepend the new release object to the top of `CURRENT_CHANGELOG` in `/src/data/changelog/current.ts`.
- **20-Release Rolling Archive**: If adding a release makes `CURRENT_CHANGELOG` exceed 20 entries, move the 20 oldest entries into a new immutable file in `/src/data/changelog/archive/` (e.g., `archive-XX-vOLDEST-to-vNEWEST.ts`), register its lazy dynamic `import()` descriptor at the top of `CHANGELOG_ARCHIVES` in `/src/data/changelog/index.ts`, and keep only the remaining newest entries in `current.ts`.
- Update `"version": "X.Y.Z"` in `/package.json`.
- Verify the build with `compile_applet`.

## Changelog Alignment Rules

- **Dedicated Milestone Entry**: Every bumped version MUST have its own separate entry at the top of `CURRENT_CHANGELOG` in `/src/data/changelog/current.ts`.
- **Strict Milestone Scope**: The `changes` array for a version must strictly contain ONLY the items implemented or corrected for that specific release milestone.
- **Historical Immutability**: Never overwrite, erase, or merge prior version entries when adding a new release.
- **Token-Efficient Archive Rule**: Do NOT read files inside `/src/data/changelog/archive/` during normal tasks. Only open an archived file when the user explicitly asks about historical releases.

## Automatic Build Number Tracking

- **Automatic Increment**: Whenever you modify the codebase, you MUST automatically parse and increment the `CURRENT_BUILD` and `CURRENT_BUILD_NUMBER` integers in `/src/data/version.ts`.
- **No Confirmation Required**: Unlike Semantic Versioning (which requires explicit user confirmation and changelog entries), the build number must be incremented automatically without asking for permission.
- **End-of-Message Tag**: At the very end of your response, after making any code changes, you must always output the new build number on a new line (e.g., `**Current Build: 151**`) so the user can verify their local environment synchronization.
