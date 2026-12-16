import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  getAgentDir,
  type ExtensionAPI,
  type ExtensionContext,
} from "@earendil-works/pi-coding-agent";
import { Input, matchesKey, truncateToWidth } from "@earendil-works/pi-tui";

type Model = NonNullable<ExtensionContext["model"]>;
type State = { favorites: string[]; recent: string[] };
const key = (m: Model) => `${m.provider}/${m.id}`;
const clean = (text: string) => text.replace(/[\p{Cc}]/gu, " ");
const label = (m: Model) => clean((m.name || m.id).split("/").pop() || m.id);
const normalize = (s: string) => s.toLowerCase().replace(/[\s._:/-]+/g, "");

export default function picker(pi: ExtensionAPI) {
  const dir = getAgentDir();
  const profile =
    dir === join(homedir(), ".pi/agent")
      ? "Work"
      : dir === join(homedir(), ".pi/profiles/personal")
        ? "Personal"
        : "Custom";
  const file = join(dir, "model-picker.json");

  function load(): State {
    if (!existsSync(file)) return { favorites: [], recent: [] };
    const state = JSON.parse(readFileSync(file, "utf8"));
    for (const field of [state?.favorites, state?.recent]) {
      if (!Array.isArray(field) || field.some((id) => typeof id !== "string")) {
        throw new Error("Invalid model-picker.json");
      }
    }
    return state;
  }

  function update(change: (state: State) => void) {
    const state = load();
    change(state);
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(state, null, 2) + "\n", { mode: 0o600 });
    renameSync(tmp, file);
    return state;
  }

  pi.on("session_start", (_, ctx) => {
    if (ctx.mode !== "tui") return;
    const color = profile === "Personal" ? "success" : "accent";
    ctx.ui.setStatus("profile", ctx.ui.theme.fg(color, `● ${profile}`) + "  Alt+M models");
  });

  pi.on("model_select", ({ model, previousModel }, ctx) => {
    if (ctx.mode !== "tui") return;
    update((state) => {
      const latest = previousModel ? [key(model), key(previousModel)] : [key(model)];
      state.recent = [...new Set([...latest, ...state.recent])].slice(0, 5);
    });
  });

  async function select(ctx: ExtensionContext, model: Model) {
    if (!(await pi.setModel(model))) {
      ctx.ui.notify(`Sign in to ${clean(model.provider)} with /login first.`, "warning");
    } else {
      ctx.ui.notify(`Using ${clean(key(model))}`, "info");
    }
  }

  async function open(ctx: ExtensionContext, query = "") {
    if (ctx.mode !== "tui") return;
    const models = ctx.modelRegistry.getAvailable();
    if (!models.length) return ctx.ui.notify("No available models. Use /login first.", "warning");
    const catalog = new Map(models.map((m) => [key(m), m]));
    const providers = [...new Set(models.map((m) => m.provider))].sort();
    const active = ctx.model && key(ctx.model);
    let state = load();
    const expanded = new Set<string>();
    type Row = { group: string; count: number } | { model: Model; section: string };

    function rowsFor(text: string): Row[] {
      const rows: Row[] = [];
      const terms = text.trim().split(/\s+/).map(normalize);
      if (text.trim()) {
        for (const model of models) {
          const haystack = normalize(`${key(model)} ${model.name}`);
          if (terms.every((term) => haystack.includes(term)))
            rows.push({ model, section: "Match" });
        }
        return rows;
      }
      const seen = new Set<string>();
      function add(id: string, section: string) {
        const model = catalog.get(id);
        if (!model || seen.has(id)) return;
        rows.push({ model, section });
        seen.add(id);
      }
      for (const id of state.favorites) add(id, "Favorite");
      for (const id of state.recent) add(id, "Recent");
      if (active) add(active, "Current");
      for (const group of providers) {
        const items = models.filter((m) => m.provider === group);
        rows.push({ group, count: items.length });
        if (expanded.has(group)) for (const model of items) rows.push({ model, section: "" });
      }
      return rows;
    }

    const picked = await ctx.ui.custom<Model | undefined>(
      (tui, theme, keys, done) => {
        const input = new Input();
        input.setValue(query);
        let rows = rowsFor(query);
        let cursor = 0;
        let error = "";
        const dim = (s: string) => theme.fg("muted", s);
        function format(row: Row) {
          if ("group" in row) {
            return `${expanded.has(row.group) ? "▾" : "▸"} ${theme.bold(clean(row.group))}  ${dim(String(row.count))}`;
          }
          const { model, section } = row;
          const star = state.favorites.includes(key(model)) ? theme.fg("warning", "★") : " ";
          const current = active === key(model) ? theme.fg("success", "●") : " ";
          const prefix = section === "Recent" && active !== key(model) ? "Recent · " : "";
          return `${star}${current} ${label(model)}  ${dim(prefix + clean(model.provider))}`;
        }
        return {
          get focused() {
            return input.focused;
          },
          set focused(value: boolean) {
            input.focused = value;
          },
          invalidate() {
            input.invalidate();
          },
          render(width: number) {
            const size = Math.max(1, Math.min(12, tui.terminal.rows - 10));
            const start = Math.max(0, Math.min(cursor - Math.floor(size / 2), rows.length - size));
            const row = rows[cursor];
            const lines = [
              theme.fg("accent", theme.bold(`Models · ${profile}`)) +
                dim(`   ${models.length} available · type to search`),
              ...input.render(width),
            ];
            if (!rows.length) lines.push(dim("  No matches"));
            rows.slice(start, start + size).forEach((item, index) => {
              lines.push(
                (start + index === cursor ? theme.fg("accent", "❯ ") : "  ") + format(item),
              );
            });
            lines.push(
              error
                ? theme.fg("error", error)
                : dim(
                    row && "model" in row ? clean(key(row.model)) : "Enter to expand or collapse",
                  ),
            );
            lines.push(dim("↑↓ move · Enter select · Tab ★ · Esc close"));
            return lines.map((line) => truncateToWidth(line, width));
          },
          handleInput(data: string) {
            const row = rows[cursor];
            error = "";
            if (keys.matches(data, "tui.select.cancel")) return done(undefined);
            if (keys.matches(data, "tui.select.confirm")) {
              if (!row) return;
              if ("model" in row) return done(row.model);
              if (expanded.has(row.group)) expanded.delete(row.group);
              else expanded.add(row.group);
              rows = rowsFor(input.getValue());
            } else if (matchesKey(data, "tab")) {
              if (!row || !("model" in row)) return;
              const id = key(row.model);
              try {
                state = update((s) => {
                  if (s.favorites.includes(id)) s.favorites = s.favorites.filter((k) => k !== id);
                  else s.favorites.push(id);
                });
                rows = rowsFor(input.getValue());
                const index = rows.findIndex(
                  (r) => "model" in r && key(r.model) === id && r.section === row.section,
                );
                cursor = index < 0 ? Math.min(cursor, rows.length - 1) : index;
              } catch {
                error = "Could not save favorites. Check model-picker.json.";
              }
            } else if (keys.matches(data, "tui.select.up")) cursor = Math.max(0, cursor - 1);
            else if (keys.matches(data, "tui.select.down"))
              cursor = Math.min(cursor + 1, Math.max(0, rows.length - 1));
            else {
              const before = input.getValue();
              input.handleInput(data);
              if (input.getValue() !== before) {
                rows = rowsFor(input.getValue());
                cursor = 0;
              }
            }
            tui.requestRender();
          },
        };
      },
      { blocked: { kind: "question", message: "Choose a model" } },
    );
    if (picked) await select(ctx, picked);
  }

  pi.registerCommand("pick", {
    description: "Search models and pin favorites",
    handler: (args, ctx) => open(ctx, args),
  });
  pi.registerShortcut("alt+m", { description: "Open model picker", handler: open });
  pi.registerShortcut("alt+n", {
    description: "Cycle favorite models",
    async handler(ctx) {
      const available = new Map(ctx.modelRegistry.getAvailable().map((m) => [key(m), m]));
      const ids = load().favorites.filter((id) => available.has(id));
      if (!ids.length) return open(ctx);
      const index = ctx.model ? ids.indexOf(key(ctx.model)) : -1;
      await select(ctx, available.get(ids[(index + 1) % ids.length])!);
    },
  });
}
