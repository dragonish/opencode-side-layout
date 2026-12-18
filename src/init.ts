// Side Layout: fills every new session with the initial right-side layout the user configured.
// OpenCode Desktop stores right-side layouts per session and offers no global default layout;
// this plugin presets no panels. The user chooses which panels to open and which pane each
// belongs to in the dialog, then saves that layout to the plugin's own global store.
// When no layout has been saved, fall back to the legacy options config in opencode.jsonc.
// Sessions that already have panels are left untouched; each session is handled only once, so
// later user adjustments are never overwritten.
import plugin from "@opencode/plugin";
import ui from "@opencode/ui";

type Pane = "side" | "split" | "bottom";
type Layout = Record<Pane, string[]>;

const PANES: Pane[] = ["side", "split", "bottom"];

const PANE_LABEL_KEYS: Record<Pane, string> = {
  side: "pane.side",
  split: "pane.split",
  bottom: "pane.bottom",
};

// Group panel keys by the selected pane to produce the layout to save.
function buildLayout(keys: string[], panes: Record<string, Pane>): Layout {
  const layout: Layout = { side: [], split: [], bottom: [] };
  for (const key of keys) {
    const pane = panes[key];
    if (PANES.includes(pane)) {
      if (!layout[pane].includes(key)) {
        layout[pane].push(key);
      }
    }
  }
  return layout;
}

// Normalize one pane's config into a list of panel keys: keep only strings shaped like
// "<plugin id>:<panel id>" and drop duplicates.
function panelKeys(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const keys: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") {
      continue;
    }
    const key = item.trim();
    if (!/^[^:\s]+:[^:\s]+$/.test(key) || keys.includes(key)) {
      continue;
    }
    keys.push(key);
  }
  return keys;
}

// Parse the layout from the saved value or opencode.jsonc options; return null when it is not
// an object.
function parseLayout(value: unknown): Layout | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const source = value as Record<string, unknown>;
  return {
    side: panelKeys(source.side),
    split: panelKeys(source.split),
    bottom: panelKeys(source.bottom),
  };
}

function hasPanels(layout: Layout): boolean {
  return PANES.some((pane) => layout[pane].length > 0);
}

export = plugin.defineWindow((ctx) => {
  const App = ctx.GetService("App");
  const Dialog = ctx.GetService("Dialog");
  const I18n = ctx.GetService("I18n");
  const Sessions = ctx.GetService("Sessions");
  const Layout = ctx.GetService("Layout");
  const Store = ctx.GetService("Store");
  const Toast = ctx.GetService("Toast");

  const t = (key: string, args?: Record<string, unknown>): string =>
    I18n.T(key, args);

  // The saved layout wins; when nothing has been saved, fall back to the opencode.jsonc options.
  const options = App.PluginOptions();
  const savedLayout = Store.Value<unknown>("layout", null);

  // User-configured layout: side is the upper-right pane, split is the lower-right pane, and
  // bottom is the bottom pane. Each list opens in order, and the last panel becomes the active
  // tab in that pane. Unconfigured panes stay empty.
  let layout: Layout = { side: [], split: [], bottom: [] };
  let configured = false;

  function reloadLayout(): void {
    layout = parseLayout(savedLayout.Get()) ??
      parseLayout(options) ?? { side: [], split: [], bottom: [] };
    configured = hasPanels(layout);
  }

  reloadLayout();

  const refresh = ctx.CreateSignal();
  let draft: { keys: string[]; panes: Record<string, Pane> } | null = null;

  function configuredPane(key: string): Pane | undefined {
    return PANES.find((pane) => layout[pane].includes(key));
  }

  // Track whether each session has already been handled, so closing panels will not make them
  // reopen when the user switches back to the session.
  const initialized = Store.SessionValue<boolean>(
    "side-layout-initialized",
    false,
  );

  function applyLayout(
    session: { id: string; parentId?: string } | null | undefined,
  ): void {
    if (!configured) {
      return;
    }
    // Skip drafts with no session and child sessions of subagents: child sessions share the
    // right-side layout of their root session.
    if (!session || session.parentId) {
      return;
    }
    if (initialized.Get(session.id)) {
      return;
    }
    // In a narrow window the right-side region is collapsed, so opening panels would take over
    // the whole view. Wait until the window is wider and the user switches to this session again.
    if (Layout.Narrow()) {
      return;
    }
    initialized.Set(session.id, true);
    // Keep sessions that already have their own panel layout, such as sessions adjusted before
    // this plugin was installed.
    if (Layout.StoredPanels(session.id).length > 0) {
      return;
    }
    for (const pane of PANES) {
      for (const panel of layout[pane]) {
        Layout.OpenPanel(panel, {
          sessionId: session.id,
          pane,
          mode: "append",
          transition: "none",
        });
      }
    }
  }

  applyLayout(Sessions.Routed());
  Sessions.RoutedChanged.Connect((session) => {
    applyLayout(session);
  });
  // Sync the saved layout to this window when another window changes it.
  savedLayout.Changed.Connect(() => {
    reloadLayout();
    refresh.Fire();
    applyLayout(Sessions.Routed());
  });

  // Format the layout as a readable summary for the saved toast.
  function summarizeLayout(layout: Layout): string {
    return PANES.map((pane) => {
      const list = layout[pane];
      return list.length > 0
        ? t("summary.pane", {
          pane: t(PANE_LABEL_KEYS[pane]),
          panels: list.join(", "),
        })
        : null;
    })
      .filter((entry) => entry !== null)
      .join(" · ");
  }

  // Dialog: confirm the pane for every panel key at once, then save the layout to the plugin's
  // own global store.
  function registerDialog() {
    return ctx.AddDialog({
      id: "copy-layout-options",
      title: t("dialog.title"),
      size: "normal",
      onDismiss: () => {
        draft = null;
      },
      render: (view) => {
        const locale = I18n.Locale().id;
        return view.Memo(
          "copy-layout-options",
          `${locale}:${refresh.Version()}`,
          () => {
            if (!draft) {
              return null;
            }
            const current = draft;
            const paneOptions = PANES.map((value) => ({
              value,
              label: t(PANE_LABEL_KEYS[value]),
            }));
            return ui.col({ w: "full", gap: 12 }, [
              ui.text(t("dialog.description"), {
                size: 12,
                color: "text-weak",
                wrap: true,
              }),
              ui.col(
                { w: "full", gap: 6 },
                current.keys.map((key) =>
                  ui.row({ key: `panel:${key}`, w: "full", gap: 8 }, [
                    ui.text(key, {
                      size: 12,
                      mono: true,
                      color: "text-base",
                      noWrap: true,
                      truncate: true,
                      dir: "ltr",
                      grow: 1,
                      shrink: true,
                    }),
                    ui.select({
                      key: `pane:${key}`,
                      w: 150,
                      value: current.panes[key],
                      label: t("dialog.selectLabel", { panel: key }),
                      options: paneOptions,
                      onChange: view.Handler((event) => {
                        const value = event.value;
                        if (
                          value === "side" ||
                          value === "split" ||
                          value === "bottom"
                        ) {
                          current.panes[key] = value;
                          refresh.Fire();
                        }
                      }),
                    }),
                  ]),
                ),
              ),
              ui.row({ w: "full", gap: 8 }, [
                ui.spacer(),
                ui.button({
                  text: t("action.cancel"),
                  variant: "outline",
                  size: "small",
                  onPress: view.Handler(() => {
                    draft = null;
                    Dialog.Close();
                  }),
                }),
                ui.button({
                  text: t("action.save"),
                  variant: "primary",
                  size: "small",
                  onPress: view.Handler(() => {
                    const nextLayout = buildLayout(current.keys, current.panes);
                    const summary = summarizeLayout(nextLayout);
                    draft = null;
                    savedLayout.Set(nextLayout);
                    reloadLayout();
                    Dialog.Close();
                    applyLayout(Sessions.Routed());
                    Toast.Show({
                      variant: "success",
                      title: t("toast.saved.title"),
                      description: t("toast.saved.description", { summary }),
                    });
                  }),
                }),
              ]),
            ]);
          },
        );
      },
    });
  }

  // Command: manually open the panels you want in any session, then run this command to pick a
  // pane for each panel and save the layout to the plugin's own global store.
  function registerSaveCommand() {
    return ctx.AddCommand({
      id: "save-layout",
      title: t("command.save.title"),
      description: t("command.save.description"),
      keywords: t("command.save.keywords"),
      slash: { name: "side-layout-save" },
      requiresSession: true,
      run: () => {
        const session = Sessions.Routed();
        if (!session) {
          return;
        }
        const keys = Layout.StoredPanels(session.id).filter(
          (key) => Layout.PanelState(key, session.id) !== "closed",
        );
        if (keys.length === 0) {
          Toast.Show({
            variant: "error",
            title: t("toast.noPanels.title"),
            description: t("toast.noPanels.description"),
          });
          return;
        }
        const panes: Record<string, Pane> = {};
        for (const key of keys) {
          panes[key] = configuredPane(key) ?? "side";
        }
        draft = { keys, panes };
        refresh.Fire();
        Dialog.Open("copy-layout-options");
      },
    });
  }

  // Command: clear the layout saved by the plugin and fall back to the legacy options config in
  // opencode.jsonc.
  function registerClearCommand() {
    return ctx.AddCommand({
      id: "clear-layout",
      title: t("command.clear.title"),
      description: t("command.clear.description"),
      keywords: t("command.clear.keywords"),
      slash: { name: "side-layout-clear" },
      run: () => {
        if (savedLayout.Get() === null || savedLayout.Get() === undefined) {
          Toast.Show({
            variant: "default",
            title: t("toast.noSaved.title"),
            description: t("toast.noSaved.description"),
          });
          return;
        }
        savedLayout.Set(null);
        reloadLayout();
        Toast.Show({
          variant: "success",
          title: t("toast.cleared.title"),
          description: configured
            ? summarizeLayout(layout)
            : t("toast.cleared.noDefault"),
        });
      },
    });
  }

  let dialogContribution = registerDialog();
  let saveCommandContribution = registerSaveCommand();
  let clearCommandContribution = registerClearCommand();

  // The host redraws surfaces on its own when the language changes, but command and dialog
  // metadata is fixed at registration time. Re-register those contributions so their titles and
  // descriptions switch immediately too.
  I18n.Changed.Connect(() => {
    const wasDialogOpen = draft !== null;
    refresh.Fire();
    dialogContribution.Withdraw();
    saveCommandContribution.Withdraw();
    clearCommandContribution.Withdraw();
    dialogContribution = registerDialog();
    saveCommandContribution = registerSaveCommand();
    clearCommandContribution = registerClearCommand();
    if (wasDialogOpen && draft) {
      Dialog.Open("copy-layout-options");
    }
  });
});
