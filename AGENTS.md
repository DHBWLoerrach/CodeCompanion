# Repository Guidelines

## Project Overview

DHBW Code Companion is a mobile learning app for programming topics (Expo SDK 58, React Native 0.88, React 19.3, Expo Router 58).

- Supports multiple programming languages (JavaScript, Python, Java, Rust) via JSON curricula in `shared/curriculum/`.
- Supports app localization (German/English) via `client/lib/i18n.ts` and `client/contexts/LanguageContext.tsx`.
- AI quiz generation runs through the OpenAI Responses API in server-side API routes; topic explanations are static JSON in `shared/explanations/`.
- Quiz generation can be protected by optional Supabase-backed server-side rate limiting for the two quiz POST routes.
- User profile, settings, progress, and streak data are stored locally (AsyncStorage). When quota is enabled, Supabase stores only a hash of the device ID plus endpoint and usage date; it does not store learning progress or profile data.
- Product scope is Android/iOS only; `web.output="server"` exists to host Expo API routes, not a planned web app.

## Project Structure & Module Organization

- `app/`: Expo Router file-based routes and API endpoints (`app/api/*+api.ts`).
- `client/`: app UI and client logic (`components/`, `screens/`, `hooks/`, `lib/`, `constants/`, `contexts/`).
- `server/`: server-only route logic (for example `server/quiz.ts`, `server/quiz/`, `server/validation.ts`, `server/logging.ts`, `server/crypto.ts`, `server/quota.ts`, `server/supabase.ts`).
- `shared/`: runtime-neutral shared types/data (`shared/curriculum/`, `shared/topic-prompts/`, `shared/explanations/`, `shared/programming-language.ts`, `shared/skill-level.ts`, `shared/api-quota.ts`).
- `__tests__/unit` and `__tests__/integration`: Jest test suites.
- `e2e/maestro`: Maestro end-to-end flows.
- `test/setup.ts`: Jest setup/mocks.
- `.github/workflows/deploy.yml`: manual production deploy workflow.

## Build, Test, and Development Commands

- `npm run start`: Expo dev server for mobile development; web tooling exists mainly because Expo API routes are served through `web.output="server"`.
- `npm run ios` / `npm run android`: native builds.
- `npm run lint` / `npm run lint:fix`: run/fix ESLint issues.
- `npm run check:types`: TypeScript check (`tsc --noEmit`).
- `npm run check:format` / `npm run format`: Prettier check/write.
- `npm test`: full Jest suite.
- `npm run test:unit` / `npm run test:integration`: scoped tests.
- `npm run test:watch` / `npm run test:coverage`: watch/coverage workflows.
- `npm run test:e2e` / `npm run test:e2e:ai`: Maestro smoke/AI-tagged tests.
- Single test example: `npx jest __tests__/unit/path/to/file.test.ts`.

## Coding Style & Naming Conventions

- TypeScript-first (`.ts`/`.tsx`), strict typing, Expo Router patterns.
- Prettier + ESLint are mandatory; fix warnings before PR.
- Formatting is enforced via Prettier CLI (`npm run check:format` / `npm run format`); ESLint only uses `eslint-config-prettier` to avoid rule conflicts and does not run Prettier as a lint rule.
- Components/screens use `PascalCase` (for example `TopicDetailScreen.tsx`).
- Hooks use `useXxx` naming.
- API route files end with `+api.ts`.

## Testing Guidelines

- Frameworks: Jest (`jest-expo`) + Testing Library + Maestro.
- Test files use `*.test.ts` / `*.test.tsx`.
- Keep language-aware logic covered (app language and programming language selections).
- Keep quota-related behavior covered where touched: structured `429` bodies, device-ID persistence, and env-driven server branches (`API_QUOTA_ENABLED` on/off).

## Commit & Pull Request Guidelines

- Keep commits focused and imperative.
- Preferred commit style from history: clear and concise (< 80 chars, e.g. "Add quiz generation API route" or "Fix theme context bug").
- Before committing: `npm run check:types && npm run lint && npm run check:format && npm test`
- Commit messages must be in English and concise (<= 80 chars recommended).
- Never add a `Co-authored-by` trailer to a commit message.

## Architecture Notes

- Path aliases: `@/* -> ./client/*`, `@shared/* -> ./shared/*`, `@server/* -> ./server/*` (configured in `tsconfig.json` and `babel.config.js`).
- Route files in `app/` should stay thin and delegate to `client/screens/`.
- State management pattern: React Query + Context + AsyncStorage (no Redux/Zustand).
- Keep Expo config plugins minimal: only list plugins in `app.json` when the app actively uses or configures them.
- Animations use `react-native-ease` (`EaseView`) — state-driven via `animate`/`transition` props. The shared `usePressAnimation` hook (`client/hooks/usePressAnimation.ts`) returns `{ animate, transition, handlePressIn, handlePressOut }` for press-scale effects.
- `expo.web.output = "server"` is enabled so Expo API routes can run on EAS Hosting; do not assume this implies a supported browser app surface.
- Keep `expo-system-ui` as a direct dependency while `expo.userInterfaceStyle` remains `"automatic"` in `app.json`.
- Native UI via `@expo/ui` (SwiftUI on iOS, Jetpack Compose on Android) is used for platform controls only, not for branded content (quiz, cards, explanations stay React Native):
  - Header actions use `Stack.Toolbar` from Expo Router (see `client/components/SettingsToolbar.tsx`); toolbar buttons have no `testID`, so tests and Maestro target their accessibility label.
  - The settings screen uses universal `FieldGroup`/`ListItem` inside a `Host`. Put React Native content into `ListItem` leading/trailing slots via `SettingsRowAccessory` (`client/components/settings/`): iOS wraps slot content in `RNHostView` itself, Android does not.
  - Only universal `ListItem` children become proper rows in an Android `FieldGroup.Section`; any other component is wrapped in an extra row. Platform-specific rows (for example `SettingsPickerRow.ios.tsx` / `.android.tsx`) must account for that.
  - Jest tests mock `@expo/ui` with plain React Native views (see `__tests__/integration/screens/settings-screen.test.tsx`).
- API routes:
  - `POST /api/quiz/generate`
  - `POST /api/quiz/generate-mixed`
- API requests may include `programmingLanguage` (`javascript` | `python` | `java` | `rust`), defaulting to `javascript` when omitted.
- Quiz questions come in two formats (`shared/quiz-question.ts`): `choice` (multiple choice) and `cloze` (fill-in-the-blank code with a token bank). Clients opt in via `questionFormats` in the request body; without it the server returns `choice` only, so older app versions keep working.
- Cloze questions are generated from complete code in which the model marks the blank tokens with `⟦…⟧`; `server/quiz/cloze.ts` punches the blanks out and validates them, `server/quiz/formats.ts` decides the format mix. Each format uses its own OpenAI request, run in parallel. Mixed quizzes include cloze questions at beginner level only (`CLOZE_MAX_MIXED_SKILL_LEVEL`), because sampled cloze questions at higher levels were not reliable enough.
- Cloze UI lives in `client/components/quiz/ClozeQuestion.tsx`, its selection logic in `client/lib/cloze.ts`.
- When `API_QUOTA_ENABLED=true`, the client sends `X-Device-Id` on the two quiz POST routes only; the server hashes it and checks quota in Supabase before any OpenAI call.
- Quota helpers live in `server/quota.ts` and `server/supabase.ts`; shared quota contracts live in `shared/api-quota.ts`.
- The persistent device ID is stored client-side in `client/lib/device-id.ts` and must not be removed by `storage.clearAllData()` or "reset progress".
- Curricula source of truth: `shared/curriculum/<language>.json`, loaded and validated in `shared/curriculum/index.ts`.
- Static topic explanations live in `shared/explanations/*.json`.
- `client/lib/topics.ts` adapts shared curricula for client screens and legacy translation fallback.
- Add a topic:
  1. Add the topic to the target `shared/curriculum/<language>.json` file.
  2. Add the topic prompt in `shared/topic-prompts/<language>.json`.
  3. Add or generate the static explanation in `shared/explanations/`.
  4. Ensure IDs and prerequisites remain valid for curriculum validation.
- Add a programming language:
  1. Extend `shared/programming-language.ts`.
  2. Add a curriculum JSON in `shared/curriculum/`.
  3. Add prompt mappings in `shared/topic-prompts/`.

## Environment Variables

- `OPENAI_API_KEY`: required for AI endpoints; server-side only.
- `OPENAI_MODEL`: optional; the default is defined by `DEFAULT_OPENAI_MODEL` in `shared/openai-model.ts`.
- `EXPO_PUBLIC_API_URL`: client API base URL for deployments.
- `API_QUOTA_ENABLED`: optional feature flag for quiz rate limiting; local default is `false`.
- `SUPABASE_URL`: required only when `API_QUOTA_ENABLED=true`.
- `SUPABASE_SECRET_KEY`: required only when `API_QUOTA_ENABLED=true`; server-side only.

## Security & Deployment Rules

- Never commit secrets (`.env` and `.env*.local` are gitignored).
- OpenAI keys must be created as `Restricted` with only `Responses: Write`.
- Never expose `SUPABASE_SECRET_KEY` or other secrets via `EXPO_PUBLIC_*`.
- Keep quota testing on a separate Supabase dev/test project; never point local integration tests at production.
- Production deploys are manual via GitHub Actions only (`.github/workflows/deploy.yml`).
- Never run local `eas deploy` from developer machines.
- EAS environment variables are immutable per deployment; rotate/update keys and redeploy to apply changes.
