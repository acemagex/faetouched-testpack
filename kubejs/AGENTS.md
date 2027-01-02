# Pack Content — Agent Guide (`minecraft/kubejs/` & `minecraft/config/`)

This area holds Faetouched's KubeJS 7 scripts (`2101.7`), pack datapacks, recipes, worldgen injectors, resource overrides, and mod configurations.

## Verify After Edits

```bash
node tools/id-check.js --changed     # Fails on every name that neither the dumps nor a file of ours holds
node tools/kubejs-lint.js            # Catch vanilla methods renamed or hidden by KubeJS 7 mixins, and functions declared in a block
node tools/commands.js --check       # Required if adding/renaming any custom command
node tools/suite-schemas.js          # Required if editing suite mod data under data/faetouched/
```

## Key Rules

- **Scripts and data are live once merged; a suite jar only once installed.** A script or file that needs something new of a suite mod raises that mod's version in the same pull request, says so there, and wraps the new call in `try`: with an older jar the missing method stops the whole script. A file an older jar would refuse has no such guard: ask that merge and install go together. (2026-12-24)
- **One item that isn't there ends a whole recipe handler:** KubeJS throws at it, and every recipe after it is missing too. In a loop over a data file leave out each line whose item `Item.exists` doesn't know, and start once with the older jar: byssus, missing without Effluvia 0.1.0, would have taken flax's and wool's machine recipes along. (2027-01-02)
- **KubeJS 7 (NeoForge 1.21.1), not KubeJS 6:** Most examples online are outdated. Check installed APIs via `reference/kubejs-remaps.json`, `suite/*/typings/*.d.ts`, or `node tools/jar.js class kubejs <Class>`.
- **Explicit `faetouched:` recipe IDs:** Every recipe added or replaced by the pack must call `.id('faetouched:...')`.
- **Confirm all IDs:** Never guess an item, block, fluid, tag, or entity ID. Verify against `reference/dumps/` or `reference/modlist.csv`. Add newly confirmed IDs with a source comment to `reference/dumps/extra-ids-<mod or system>.txt` (`extra-ids.txt` holds the shared ones), and `# held by nothing: <what it is>` behind one that no registry holds: a Stint file, a client model, a sound of `sounds.json`.
- **Resource files for other mods** (`assets/<mod>/`) point only at files that exist: a model or texture of a mod or the game goes into `reference/dumps/extra-assets.txt` once seen in its jar, or `id-check.js` fails ([Client Resource Overrides](../../knowledge/technical/mods/client-resources.md)).
- **Test data acts in every world:** files under `kubejs/data/` load in normal worlds too, not only in the test world. A test effect without a condition once gave every wooden axe a bonus. Give test data a condition that only the test world meets, such as a quale that only a test hands out (`when` in `data/faetouched/qualia/effect/h13_clock.json`).
- **KubeJS `EventExit` gotcha:** `event.cancel()`, `event.success()`, and `event.exit()` throw `EventExit` in KubeJS 7 — never swallow them inside a `try/catch` block.
- **No text for something else at the top of a startup script,** such as `'highest'` for the priority in `NativeEvents.onEvent('highest', ...)`: put the call in `StartupEvents.postInit(() => { ... })`. The first text that KubeJS must turn into another thing has it go through every class that registers something, under a lock, while other threads still load those classes: a test client waited for FramedBlocks for ever, and FramedBlocks for it. `onEvent` with a class name and a function alone is safe. `StartupEvents.init` is as early. A sound start says `Took 7 ms to discover registry classes` on `modloading-sync-worker` in `debug.log`, after the startup scripts. (2026-12-30)
- **Changing another mod's setting:** edit its file in `minecraft/config/`, server settings (`*-server.toml`) too: NeoForge 21.1 reads those there for every world, and a copy in a world's `serverconfig/` folder wins over it. Look first for a page on the mod in `knowledge/technical/mods/`. Then start the game: if `latest.log` says `is not correct. Correcting` for that file, NeoForge has put defaults in, so see that your value still stands. Testers get it with the next release, except for [the settings a player keeps](../../knowledge/guides/tester-pack.md#configuration--tests); files that [the game rewrites by itself](../../knowledge/guides/git-and-prs.md#safety-hygiene--worktree-gotchas) are committed only when changed on purpose.
- **Line endings on `minecraft/config/`:** Most mod config files use CRLF (`\r\n`). Preserve existing line endings so diffs stay minimal.
- **Secrets:** Never read or commit `minecraft/kubejs/config/web_server.json` or `minecraft/config/resourceful-config-web.json`.
- **Multiblocked2 machines:** Author machines as JSON specs in `mbd2/machines/` and generate `.cm` files via `node tools/mbd2-gen.js` — never hand-edit binary files in `minecraft/ldlib2/`.
