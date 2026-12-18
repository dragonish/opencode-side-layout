# opencode-side-layout

English | [简体中文](README.zh-CN.md)

OpenCode Desktop plugin: open your configured panels in the side, split, and bottom panes of every new session.

## Features

- Restores your chosen panel layout in each new root session, exactly once.
- Never overwrites panels you open, close, or rearrange afterwards.
- Presets no panels: nothing opens until you save a layout.
- Follows OpenCode Desktop's interface language. English is the base and fallback language; Simplified Chinese is included.

## Installation

Install it with the OpenCode CLI:

```sh
opencode plugin add opencode-side-layout
```

Or add the plugin to the `plugins` list in your global or project `opencode.json(c)`:

```jsonc
{
  "plugins": ["opencode-side-layout"]
}
```

OpenCode Desktop asks you to confirm enabling the plugin the first time it loads it.

## Usage

1. Open a session and manually open the panels you want to keep.
2. Run **Side Layout: Save Current Layout** from the command palette, or use the slash command `/side-layout-save`.
3. In the dialog, choose a pane for each open panel:
   - **Side**: upper-right pane.
   - **Split**: lower-right pane.
   - **Bottom**: bottom pane.
4. Save the layout. New root sessions will open those panels in the selected panes, with the last panel in each list shown as the active tab.

To remove the saved layout, run **Side Layout: Clear Saved Layout** or `/side-layout-clear`. The plugin then falls back to the `options` configured in `opencode.json(c)`.

## Configuration fallback

A layout saved from the dialog takes precedence. If none has been saved, the plugin reads `options` from its entry in `opencode.json(c)`:

```jsonc
{
  "plugins": [
    {
      "package": "opencode-side-layout",
      "options": {
        "side": ["plugin-id:panel-id"],
        "split": [],
        "bottom": []
      }
    }
  ]
}
```

Each pane takes a list of panel keys in the form `plugin-id:panel-id`. Invalid entries and duplicates are ignored. Clearing the saved layout returns to these options.

## Behavior

- Only root sessions are handled. Child sessions of subagents share the layout of their root session.
- Each session is handled once, so closing a panel later does not open it again when you switch back.
- A session that already has panels keeps its layout untouched.
- In a narrow window the right-side region is collapsed, so the plugin waits until the window is wider and you switch to that session again.
- Layout changes saved in another window are picked up by every open window.

## Languages

The plugin interface follows the language selected in OpenCode Desktop:

- English (`gui/locales/en.json`) is the base catalog and the fallback for every other language.
- Simplified Chinese (`gui/locales/zh.json`) is used when the app language is Simplified Chinese.

To add another language, create `gui/locales/<id>.json` with the same keys, where `<id>` is the app's locale id (for example `zh` for Simplified Chinese and `zht` for Traditional Chinese).

## Development

```sh
pnpm install
pnpm typecheck
pnpm build
```

`pnpm build` bundles `src/init.ts` into `gui/init.js`. Translation catalogs live in `gui/locales/` and ship with the `gui` folder.

## License

[MIT](./LICENSE) © dragonish
