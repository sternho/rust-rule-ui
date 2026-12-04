# rust-rule-ui

Web UI for [rust-rule-engine](https://github.com/sternho/rust-rule-engine):
browse the engine's rule sets, see each one's rules as a tree, and evaluate a
rule set with your own request to see its results and trace drawn on the tree.

Built the same way as [workflow-ui](https://github.com/sternho/workflow-ui):
React, TypeScript and Vite, with [React Flow](https://reactflow.dev) and
[dagre](https://github.com/dagrejs/dagre) for the graph.

- Lists the rule sets the engine has loaded, with a filter.
- **Rules** tab: one box per rule, arrows from a rule to the sub-rules its
  `branches` lead to, labelled with the value (`= B`, `= false`). Entry rules
  are numbered in the order they run; rules with `when` conditions and rules
  whose value is always a final result are marked. Click a rule, in the graph
  or the side list, to see its type, conditions, params, which values lead to
  which sub-rules, and which rules lead to it.
- **Evaluate** tab: edit the request JSON and call `POST /evaluate`.
  - The request starts as an example built from the rules (every field they
    read, with a value taken from a condition, a lookup table or a band).
    **Example** puts it back. What you type is kept per rule set in this
    browser.
  - **Results** lists each final result with the path of rules that led to it,
    plus the HTTP status, time taken and OpenTelemetry trace id.
  - **Trace** lists every rule that was looked at, indented by depth: its
    value, the branch it took or `result`, whether it was skipped or failed,
    and its logs.
  - The graph shows the evaluation: the value each rule gave, the branches
    followed (green, animated), failed and skipped rules, and dims the rules
    that did not run.
  - A failed evaluation (500, 504) still shows the results and trace up to the
    failure.
- **JSON** tab: the raw definition from the engine.
- The selected rule set, tab and rule are kept in the URL
  (`?rule_set=loan_approval&tab=evaluate&rule=income_check`), so links can be
  shared and Back works.

## Quick start

Needs Node.js 22.22 or newer, plus the engine, which needs Rust 1.89 or newer.

1. Start the engine:

   ```sh
   git clone https://github.com/sternho/rust-rule-engine
   cd rust-rule-engine
   cargo run          # http://localhost:8080
   ```

2. In another terminal, start the UI:

   ```sh
   git clone https://github.com/sternho/rust-rule-ui
   cd rust-rule-ui
   npm install
   npm run dev        # http://localhost:5173
   ```

3. Open <http://localhost:5173>, pick `loan_approval`, open **Evaluate** and
   press **Evaluate**.

## Running

The dev server forwards `/api/*` to the engine, so the browser only talks to
one origin and the engine needs no CORS setup. Point it at another engine
with `ENGINE_URL`:

```sh
ENGINE_URL=http://engine.internal:8080 npm run dev
```

## Building

```sh
npm run build        # static files in dist/
```

The built app calls the engine at `/api` unless `VITE_ENGINE_URL` was set at
build time. Either:

- serve `dist/` behind a reverse proxy that forwards `/api/*` to the engine
  (stripping the `/api` prefix), or
- build with `VITE_ENGINE_URL=https://engine.example.com npm run build` and start
  the engine with `CORS_ALLOW_ORIGINS=<the UI's origin>`.

See `.env.example`.

## Engine API used

| Call                      | For                                       |
|---------------------------|-------------------------------------------|
| `GET /rule-sets`          | The rule set list                         |
| `GET /rule-sets/{name}`   | One rule set's rules, edges and order     |
| `POST /evaluate`          | The Evaluate tab                          |

The types in `src/api.ts` follow the engine's OpenAPI document
(`/api-docs/openapi.json`, or Swagger UI at `/swagger-ui` on the engine).

## Development

```sh
npm test             # Vitest + Testing Library
npm run lint         # oxlint
npm run typecheck
```

| Path                                  | What                                             |
|---------------------------------------|--------------------------------------------------|
| `src/api.ts`                          | Engine client and types                          |
| `src/layout.ts`                       | Rule set → positioned graph (dagre); an evaluation → what to highlight |
| `src/sample.ts`                       | The example request built from the rules         |
| `src/components/RuleSetList.tsx`      | Sidebar list                                     |
| `src/components/RuleSetDetails.tsx`   | Summary and the Rules / Evaluate / JSON tabs     |
| `src/components/RuleGraph.tsx`, `RuleNode.tsx` | The React Flow graph                    |
| `src/components/RuleDetails.tsx`      | Side panel for the selected rule                 |
| `src/components/EvaluatePanel.tsx`    | Request editor and results                       |
| `src/components/TraceView.tsx`        | The evaluation's trace                           |
| `src/test/fixtures.ts`                | Responses captured from the engine's sample config |
