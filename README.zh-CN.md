# opencode-side-layout

[English](README.md) | 简体中文

OpenCode Desktop 插件：在每个新会话中，按你的配置打开侧边、分栏和底部区域的面板。

## 功能

- 在每个新的根会话中恢复你选择的初始面板布局，且只应用一次。
- 不会覆盖你之后手动打开、关闭或调整的面板。
- 不预设任何面板：在你保存布局之前，不会自动打开任何面板。
- 跟随 OpenCode Desktop 的界面语言。英文是基础语言和回退语言，同时提供简体中文。

## 安装

使用 OpenCode CLI 安装：

```sh
opencode plugin add opencode-side-layout
```

或者在全局或项目级的 `opencode.json(c)` 的 `plugins` 列表中加入插件：

```jsonc
{
  "plugins": ["opencode-side-layout"]
}
```

OpenCode Desktop 首次加载插件时会请求你确认启用。

## 使用

1. 打开一个会话，并手动打开你希望保留的面板。
2. 从命令面板运行 **Side Layout：保存当前布局**，或使用斜杠命令 `/side-layout-save`。
3. 在弹窗中为每个已打开的面板选择所在区域：
   - **侧边**：右侧上半区。
   - **分栏**：右侧下半区。
   - **底部**：底部区域。
4. 保存布局。之后每个新的根会话都会在对应区域打开这些面板，每个列表中的最后一个面板会作为该区域当前显示的标签页。

如需移除已保存的布局，运行 **Side Layout：清除已保存的布局** 或 `/side-layout-clear`。插件随后会回退到 `opencode.json(c)` 中配置的 `options`。

## 回退配置

通过弹窗保存的布局优先。如果尚未保存过布局，插件会读取 `opencode.json(c)` 中对应条目的 `options`：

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

每个区域接收一个面板键列表，面板键的格式为 `plugin-id:panel-id`。无效项和重复项会被忽略。清除已保存的布局后，插件会回到这些选项。

## 行为说明

- 只处理根会话。子智能体的子会话与其根会话共用同一套布局。
- 每个会话只处理一次，因此之后关闭面板，再切换回该会话时不会重新打开。
- 已经有面板的会话会保持原有布局，不做改动。
- 窄窗口下右侧区域是折叠的，插件会等到窗口变宽、你再次切换到该会话时再处理。
- 另一个窗口保存的布局变更会自动同步到所有已打开的窗口。

## 语言

插件界面跟随 OpenCode Desktop 中选择的语言：

- 英文（`gui/locales/en.json`）是基础词条，也是所有其他语言的回退。
- 当应用语言为简体中文时，使用简体中文词条（`gui/locales/zh.json`）。

如需添加其他语言，请创建包含相同 key 的 `gui/locales/<id>.json`，其中 `<id>` 是应用的区域语言 id（例如简体中文为 `zh`，繁体中文为 `zht`）。

## 开发

```sh
pnpm install
pnpm typecheck
pnpm build
```

`pnpm build` 会把 `src/init.ts` 打包为 `gui/init.js`。词条文件位于 `gui/locales/`，并随 `gui` 目录一起发布。

## 许可证

[MIT](./LICENSE) © dragonish
