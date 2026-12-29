# ▁▃▆█▅▂ logorhythm

**Give your terminal a visual language.**

Preview diagrams, Markdown, structured cards and HTML in the terminal you already use. Pipe in a snippet, point at a file, or ask Codex CLI or Claude Code for a visual. The same input can open side by side with a rich preview in a separate browser tab.

![logorhythm demo showing a terminal flowchart beside the same decision tree rendered as SVG](docs/demo.png)

## Install on macOS

Use Node.js 22.18 or newer, npm and Git. Have the agent CLIs you want on your PATH. logorhythm also works standalone. No account, model, API key or server is needed for the renderer.

```sh
git clone https://github.com/bshaan77/logorhythm.git
cd logorhythm
node scripts/setup.mjs install
logorhythm demo
```

The [installer](scripts/setup.mjs) builds a private copy under `~/.local/share/logorhythm`, links `~/.local/bin/logorhythm` and registers `logorhythm@logorhythm-local` for each detected CLI using its own user-level plugin commands. It refuses to replace an existing install. If your PATH lacks `~/.local/bin`, use `"$HOME/.local/bin/logorhythm" demo`. No shell startup files, project instructions, permission rules or hook trust settings are edited. The local marketplace manifests point to the same plugin. Nothing needs to be published to a registry.

### Short command and migration

Use `lr` anywhere you see `logorhythm`. The installer also offers `paneprint` for older scripts. It skips occupied aliases and refuses a conflicting primary command. These are links to the same program. No shell alias is needed.

Upgrading from the original paneprint installer? Use the same install command. Keep both hosts available. The installer builds first, retires the old user plugins through their CLIs and registers the new ones. It replaces only the verified legacy command link. The old private copy remains inactive under `~/.local/share/paneprint` for recovery. You can remove it separately with `node "$HOME/.local/share/paneprint/scripts/setup.mjs" uninstall` after checking that directory contains nothing you want to keep. The renamed Codex hook has its own trust review.

### Default previews in new sessions

Restart each CLI. Ask **“Show a flowchart of capture, review and print”** or **“Preview examples/field-notes.md”**. The [implicit skill](plugins/logorhythm/skills/default-visual-preview/SKILL.md) asks the agent to run logorhythm and include the actual terminal result in a visible text block, even when tools are collapsed. It leaves ordinary prose and requests for source alone. The [SessionStart hook](plugins/logorhythm/hooks/hooks.json) prints a short, fixed preference. It reads no prompts, files or transcripts.

- **Claude Code** loads the skill and startup preference in normal new sessions. Check with `claude plugin details logorhythm@logorhythm-local`. For explicit use, try `/logorhythm:default-visual-preview examples/pipeline.mmd`.
- **Codex CLI** discovers the implicit skill immediately. **One-time review for the startup preference** — open `/hooks` → **SessionStart** → **logorhythm**. Inspect the static `printf` command and press **t** to trust that hook if you approve. Start a fresh session. Until then Codex skips the reminder. Changed hooks can require review again. Check with `codex plugin list --marketplace logorhythm-local`. The skill picker lists `logorhythm:default-visual-preview`.

This is a preference the host model can follow. It cannot force invocation, change host UI, intercept every reply or bypass tool permission prompts. Restricted modes and host policies can suppress plugins. For deterministic output, run the CLI directly. Normal agent usage still follows your host's data and billing policies, including any snippets or tool results sent to its model.

Tested with Codex CLI 0.179.0 and Claude Code 2.1.311. See [Codex plugins](https://developers.openai.com/plugins/build/plugins), [Codex hook trust](https://developers.openai.com/codex/hooks/), [Claude Code marketplaces](https://code.claude.com/docs/en/plugin-marketplaces) and [Claude Code hooks](https://code.claude.com/docs/en/hooks).

## Try it

```sh
lr demo --browser
lr examples/field-notes.md
logorhythm examples/contact-sheet.json
logorhythm examples/invitation.html --browser
printf 'graph LR; Draft-->Review; Review-->Print\n' | logorhythm
cat examples/pipeline.mmd | logorhythm --format mermaid -
logorhythm --svg examples/pipeline.mmd > diagram.svg
logorhythm --html examples/field-notes.md > notes.html
logorhythm --open "movie.mp4"
logorhythm --open "voice memo.m4a"
```

- Use one file or UTF-8 stdin. `--format markdown|mermaid|json-render|html` overrides extension and content detection. Quote filenames and use `--` before a leading dash. Use `./demo` or `./-` for literal filenames.
- Terminal mode prints once and exits. There is no pager or keyboard capture. **View source** toggles the left pane. **Close preview** or **Esc** with focus on the page controls hides the right pane. **Open preview** brings it back. Closing the browser tab leaves the agent running.
- `--browser` opens a private temporary HTML file in the default browser and prints its URL. Delete the snapshot when done. `--html` exports the same page to stdout. Both contain the source, including content omitted from the rendering. Treat them as sensitive. Shell redirection can replace files.
- `--open` launches the default application for local MP4, M4V, MP3, WAV, M4A, OGG, AAC, FLAC, Opus and AIFF files. Only open media you trust. No inline playback or automatic browser launch.

## Supported inputs and limits

**Markdown** uses [Marked](https://marked.js.org/) for headings, tables, lists, quotes and code, including fenced `mermaid` blocks. **HTML** keeps semantic structure and text, applies a local theme and strips source styles, links, images, scripts and form controls. It is a reading view. Markdown and HTML go through an allowlist. Rich output lives in sandboxed frames with restrictive content security policies. The parent page runs only its bundled controls. No external scripts, fonts, telemetry or runtime network requests.

**Mermaid** uses [beautiful-mermaid](https://github.com/lukilabs/beautiful-mermaid) for Unicode diagrams and SVG. Try flowcharts, sequence, state, class and ER diagrams. Use short labels and top-down graphs on narrow screens. Advanced syntax, styling and other diagram families may be omitted or unsupported. SVG export keeps allowlisted geometry and local colors.

**Cards** use the [json-render](https://json-render.dev/) flat spec and core validation. See the [example](examples/contact-sheet.json). Provide a `root` key and `elements` map. Each node has a `type`, literal `props` and optional ordered `children` keys for containers. All nodes must form one tree, up to 256 elements and 24 levels below the root. Actions, bindings, repeats and state are unsupported.

| Type | Props |
| --- | --- |
| Card | title, optional description |
| Stack | empty object |
| Heading, Text, Badge | text |
| Metric | label, value (number or string) |
| Progress | label, value (number from 0 to 100) |

Text input is capped at 512 KiB. Each Mermaid diagram is limited to 16 KiB and 200 lines. Rendering runs in a worker with an eight-second timeout. logorhythm rejects final symlinks and nonregular file arguments and removes terminal controls and directional overrides. It only reads the selected input and bundled resources. Use the CLI directly for local-only previews of sensitive material.

## Disable, uninstall or upgrade

To keep the standalone command, disable the Claude plugin or remove the Codex plugin. Restart affected sessions.

```sh
claude plugin disable logorhythm@logorhythm-local --scope user
codex plugin remove logorhythm@logorhythm-local
```

To restore them, use `claude plugin enable logorhythm@logorhythm-local --scope user` and `codex plugin add logorhythm@logorhythm-local`. You can also disable just the Codex startup reminder in `/hooks`.

For full removal, run the following with the original CLIs available. It removes the user registrations, dedicated local marketplaces, owned command links and installed directory. Keep your own files outside that directory. Separately delete any exported or temporary previews.

```sh
node "$HOME/.local/share/logorhythm/scripts/setup.mjs" uninstall
```

To upgrade, uninstall, update the checkout and rerun the installer. For an interrupted installation, run `node scripts/setup.mjs uninstall` from the checkout first.

## Design

Read [DESIGN.md](DESIGN.md) before changing the interface. It contains the waveform geometry, typography, color roles, component rules and a reusable prompt. [Shared tokens](src/brand.ts) drive the browser, SVG and terminal. Use `node test/browser.mjs --screenshot` after building to regenerate the demo image.

## Development

```sh
npm ci --ignore-scripts
npm run check
npm test
node test/browser.mjs     # optional, uses installed Google Chrome
node test/installed.mjs   # optional, after installing both plugins
```

The installed check inspects Codex prompt context and hook status and starts Claude Code with empty input. It submits no model turn. Other configured startup hooks may run. The browser test checks keyboard controls, mobile layout and hostile markup with network requests intercepted.

[MIT](LICENSE)
