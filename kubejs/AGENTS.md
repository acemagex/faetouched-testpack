# Pack Content — Agent Guide (`minecraft/kubejs/` & `minecraft/config/`)

This area holds Faetouched's KubeJS 7 scripts (`2101.7`), pack datapacks, recipes, worldgen injectors, resource overrides, and mod configurations.

## Verify After Edits

```bash
node tools/id-check.js --changed     # Confirm every namespace:path ID exists in enabled mods/dumps
node tools/kubejs-lint.js            # Catch vanilla methods renamed or hidden by KubeJS 7 mixins
node tools/commands.js --check       # Required if adding/renaming any custom command
node tools/suite-schemas.js          # Required if editing suite mod data under data/faetouched/
```

## Key Rules

- **KubeJS 7 (NeoForge 1.21.1), not KubeJS 6:** Most examples online are outdated. Check installed APIs via `reference/kubejs-remaps.json`, `suite/*/typings/*.d.ts`, or `node tools/jar.js class kubejs <Class>`.
- **Explicit `faetouched:` recipe IDs:** Every recipe added or replaced by the pack must call `.id('faetouched:...')`.
- **Confirm all IDs:** Never guess an item, block, fluid, tag, or entity ID. Verify against `reference/dumps/` or `reference/modlist.csv`. Add newly confirmed IDs to `reference/dumps/extra-ids.txt` with a source comment.
- **KubeJS `EventExit` gotcha:** `event.cancel()`, `event.success()`, and `event.exit()` throw `EventExit` in KubeJS 7 — never swallow them inside a `try/catch` block.
- **Line endings on `minecraft/config/`:** Most mod config files use CRLF (`\r\n`). Preserve existing line endings so diffs stay minimal.
- **Secrets:** Never read or commit `minecraft/kubejs/config/web_server.json` or `minecraft/config/resourceful-config-web.json`.
- **Multiblocked2 machines:** Author machines as JSON specs in `mbd2/machines/` and generate `.cm` files via `node tools/mbd2-gen.js` — never hand-edit binary files in `minecraft/ldlib2/`.
