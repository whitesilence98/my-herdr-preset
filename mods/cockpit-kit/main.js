// Cockpit Kit: minimal local-only QuickJS UI pieces for sharp 0px Herdr layouts.
// Parts:
//   - "tabs": compact top tab bar with elapsed working-time indicator + Files/Changes toggles
//   - "rail": thin bottom multi-agent status rail for zen-focus-rail

import { View, div, svg, image } from "gpui-kit";
import { h_flex, ScrollHandle } from "gpui-base";
import {
  agents,
  checking,
  layout,
  nextCommand,
  openOverlay,
  panes,
  props,
  run,
  setAgentOrder,
  spaces,
  theme,
  window,
} from "herdr";

function findNode(node, id) {
  if (!node) return null;
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

const cleanTitle = (s) =>
  (s ?? "")
    .replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}]+/u, "")
    .replace(/^\[ [!.] \] /, "")
    .trim();

function tabLabel(tab, lead) {
  const prog = lead?.program?.name;
  const base = tab.named ? tab.name : prog ?? "Shell";
  if (!lead?.program?.agent) return base;
  const live = cleanTitle(lead.title);
  const isPath = /^[~/]|^[A-Za-z]:\\/.test(
    (lead.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""),
  );
  const telling =
    live &&
    live !== lead.terminal &&
    live !== prog &&
    !isPath &&
    !live.includes("@") &&
    live.toLowerCase() !== lead.program.key;
  return (tab.name === prog || !tab.named) && telling ? live : base;
}

function formatElapsed(sinceMs, nowMs) {
  if (!sinceMs || sinceMs <= 0) return "";
  const totalSec = Math.max(0, Math.floor((nowMs - sinceMs) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h${String(m).padStart(2, "0")}m`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function togglePanel(which) {
  const root = layout();
  const panel = findNode(root, "panel");
  const body = findNode(root, "panel-body");
  if (!panel) return;
  const isOn = !panel.hidden && body?.active === which;
  if (isOn) {
    run("layout.hide", { id: "panel" });
  } else {
    run("layout.select", { stack: "panel-body", child: which });
    run("layout.show", { id: "panel" });
  }
}

export default class CockpitKit extends View {
  init(_props, cx) {
    this.part = props()?.part ?? "tabs";
    this.scroll = ScrollHandle.new();
    this.pressed = null;
    this.tickHandle = null;
    if (checking()) return;

    this.ensureTimer(cx);

    if (this.part === "tabs") {
      cx.spawn(async (cx) => {
        for (;;) {
          const cmd = await nextCommand();
          if (cmd === "toggle-files") togglePanel("files");
          else if (cmd === "toggle-changes") togglePanel("changes");
          cx.notify();
        }
      });
    }
  }

  ensureTimer(cx) {
    if (this.tickHandle || checking()) return;
    // Only tick at 1s for the elapsed working timer in "tabs"; rail refreshes on live state.
    if (this.part !== "tabs") return;
    this.tickHandle = cx.timer.every(1000, (cx) => {
      if (window()?.visible === false) {
        this.tickHandle?.cancel();
        this.tickHandle = null;
        return;
      }
      const hasWorking = agents().some((a) => a.status === "working");
      if (hasWorking) cx.notify();
    });
  }

  renderTabs(t, cx) {
    if (window()?.visible !== false && !this.tickHandle && !checking()) {
      this.ensureTimer(cx);
    }

    const now = Date.now();
    const space = spaces().find((s) => s.active);
    const shown = space?.tabs ?? [];
    const activeIdx = shown.findIndex((tab) => tab.active);
    const selectedId = shown[activeIdx]?.id;
    if (selectedId !== this.selected || activeIdx !== this.selectedIndex) {
      this.selected = selectedId;
      this.selectedIndex = activeIdx;
      if (activeIdx >= 0) this.scroll.scroll_to_item(activeIdx);
    }

    const allPanes = panes();
    const allAgents = agents();
    const workingByTab = new Map();
    for (const a of allAgents) {
      if (a.status !== "working") continue;
      const prev = workingByTab.get(a.tab);
      if (a.since && (!prev || a.since < prev)) workingByTab.set(a.tab, a.since);
    }

    const root = layout();
    const panel = findNode(root, "panel");
    const body = findNode(root, "panel-body");
    const w = window();
    const stop = (_e, cx) => cx.stop_propagation();

    const flatBtn = (id, label, onClick, active = false) =>
      h_flex()
        .id(id)
        .h(24)
        .px(8)
        .flex_none()
        .items_center()
        .justify_center()
        .border(1)
        .border_color(active ? t.accent : t.border)
        .bg(active ? t.selected : t.chrome)
        .text_size(11.5)
        .text_color(active ? t.foreground : t.muted)
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .cursor_pointer()
        .on_mouse_down("left", stop)
        .on_click(onClick)
        .child(label);

    const winBtn = (id, iconName, label, onClick) =>
      h_flex()
        .id(id)
        .w(30)
        .h(34)
        .flex_none()
        .items_center()
        .justify_center()
        .text_color(t.muted)
        .hover((s) => s.bg(id === "win-close" ? t.blocked : t.hover).text_color(id === "win-close" ? "#ffffff" : t.foreground))
        .accessibility_label(label)
        .tooltip(label)
        .on_mouse_down("left", stop)
        .on_click(onClick)
        .child(svg(`mods/tabs/win-${iconName}.svg`).size(14));

    const tabItem = (tab, i) => {
      const lead =
        allPanes.find((p) => p.tab === tab.id && p.program?.agent) ??
        allPanes.find((p) => p.tab === tab.id);
      const program = lead?.program;
      const name = tabLabel(tab, lead);
      const workingSince = tab.working_since ?? workingByTab.get(tab.id) ?? null;
      const elapsed = tab.status === "working" ? formatElapsed(workingSince, now) : "";

      return h_flex()
        .id(`ck-tab-${tab.id}`)
        .h(34)
        .px(10)
        .gap(6)
        .flex_none()
        .items_center()
        .border_r(1)
        .border_color(t.border)
        .bg(tab.active ? t.surface : t.chrome)
        .text_size(12)
        .text_color(tab.active ? t.foreground : t.muted)
        .when(tab.active, (el) => el.border_b(2).border_color(t.accent))
        .hover((s) => s.bg(t.hover))
        .cursor_pointer()
        .on_mouse_down("left", (e, cx) => {
          cx.stop_propagation();
          this.pressed = i;
          if (e.click_count === 2) run("tab.rename", { id: tab.id });
        })
        .on_mouse_up("left", () => {
          const from = this.pressed;
          this.pressed = null;
          if (from !== null && from !== i && shown[from]) {
            run("tab.move", { id: shown[from].id, index: i + 1 });
          } else {
            run("tab.select", { id: tab.id });
          }
        })
        .on_mouse_down("right", (_e, cx) => {
          cx.stop_propagation();
          openOverlay({
            mod: "menu",
            kind: "popup",
            width: 200,
            props: { tab: "tab", target: { id: tab.id, space: space.id } },
          });
        })
        .when(Boolean(program?.icon), (el) =>
          el.child(
            program.tint
              ? svg(program.icon).size(13).flex_none().text_color(tab.active ? t.foreground : t.dim)
              : image(program.icon).size(13).flex_none(),
          ),
        )
        .child(div().max_w(160).truncate().child(tab.zoomed ? `${name} [Z]` : name))
        .when(tab.status === "working", (el) =>
          el.child(
            h_flex()
              .gap(4)
              .items_center()
              .flex_none()
              .child(div().size(6).bg(t.working))
              .when(Boolean(elapsed), (e2) =>
                e2.child(div().text_size(11).text_color(t.working).child(elapsed)),
              ),
          ),
        )
        .when(tab.status === "blocked", (el) =>
          el.child(
            div()
              .px(4)
              .h(16)
              .flex()
              .items_center()
              .bg(t.blocked)
              .text_size(10)
              .font_bold()
              .text_color("#ffffff")
              .child("!"),
          ),
        )
        .when(tab.status === "done", (el) =>
          el.child(div().size(6).flex_none().bg(t.done)),
        )
        .when(tab.active, (el) =>
          el.child(
            div()
              .id(`ck-close-${tab.id}`)
              .pl(2)
              .text_color(t.dim)
              .hover((s) => s.text_color(t.foreground))
              .on_mouse_down("left", stop)
              .on_click((_e, cx) => {
                cx.stop_propagation();
                run("tab.close", { id: tab.id });
              })
              .child(svg("mods/pane/close.svg").size(11)),
          ),
        );
    };

    const filesOn = Boolean(panel && !panel.hidden && body?.active === "files");
    const changesOn = Boolean(panel && !panel.hidden && body?.active === "changes");

    return h_flex()
      .id("cockpit-tabs")
      .size_full()
      .min_w(0)
      .items_center()
      .bg(t.chrome)
      .border_b(1)
      .border_color(t.border)
      .on_mouse_up("left", () => {
        this.pressed = null;
      })
      .child(
        h_flex()
          .id("ck-sidebar-toggle")
          .w(34)
          .h(34)
          .flex_none()
          .items_center()
          .justify_center()
          .border_r(1)
          .border_color(t.border)
          .text_color(t.muted)
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .cursor_pointer()
          .tooltip("Toggle sidebar (Ctrl+Shift+B)")
          .on_mouse_down("left", stop)
          .on_click(() => run("layout.toggle", { id: "sidebar" }))
          .child(svg("mods/workspace-chrome/sidebar.svg").size(14)),
      )
      .child(
        h_flex()
          .id("ck-tab-scroll")
          .flex_1()
          .min_w(0)
          .h_full()
          .items_center()
          .overflow_x_scroll()
          .track_scroll(this.scroll)
          .children(shown.map(tabItem)),
      )
      .child(
        h_flex()
          .id("ck-tab-new")
          .w(30)
          .h(34)
          .flex_none()
          .items_center()
          .justify_center()
          .border_l(1)
          .border_r(1)
          .border_color(t.border)
          .text_color(t.muted)
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .cursor_pointer()
          .tooltip("New tab (Ctrl+Shift+T)")
          .on_mouse_down("left", stop)
          .on_click(() => openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 }))
          .child(svg("mods/workspace-chrome/plus.svg").size(14)),
      )
      .child(
        h_flex()
          .px(6)
          .gap(4)
          .flex_none()
          .items_center()
          .child(flatBtn("ck-files", "Files", () => togglePanel("files"), filesOn))
          .child(flatBtn("ck-changes", "Changes", () => togglePanel("changes"), changesOn)),
      )
      .when(Boolean(w?.buttons), (el) =>
        el.child(
          h_flex()
            .flex_none()
            .border_l(1)
            .border_color(t.border)
            .child(winBtn("win-min", "min", "Minimize", () => run("window.minimize")))
            .child(winBtn("win-max", w.maximized ? "restore" : "max", w.maximized ? "Restore" : "Maximize", () => run("window.maximize")))
            .child(winBtn("win-close", "close", "Close", () => run("window.close"))),
        ),
      );
  }

  renderRail(t) {
    const list = agents();
    setAgentOrder(list.map((a) => a.address));
    const blockedCount = list.filter((a) => a.status === "blocked").length;
    const w = window();
    const stop = (_e, cx) => cx.stop_propagation();

    const statusColor = (st) => t[st] ?? t.idle ?? t.dim;

    const agentChip = (a) => {
      const machine = a.address.includes("/") ? a.address.split("/")[0] : null;
      const prefix = machine ? `${machine}/` : "";
      const name = a.pane_name || a.space_name || a.program?.name || a.address;
      const isBlocked = a.status === "blocked";
      return h_flex()
        .id(`rail-ag-${a.address}`)
        .h(26)
        .px(8)
        .gap(6)
        .flex_none()
        .items_center()
        .border_r(1)
        .border_color(t.border)
        .bg(isBlocked ? t.blocked + "26" : a.focused ? t.selected : t.chrome)
        .text_size(11.5)
        .text_color(isBlocked ? t.blocked : a.focused ? t.foreground : t.muted)
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .cursor_pointer()
        .on_mouse_down("left", stop)
        .on_click(() => run("pane.focus", { pane: a.pane }))
        .child(div().size(6).flex_none().bg(statusColor(a.status)))
        .child(div().max_w(180).truncate().child(`${prefix}${name}`))
        .when(isBlocked, (el) =>
          el.child(
            div()
              .px(4)
              .h(14)
              .flex()
              .items_center()
              .bg(t.blocked)
              .text_size(9.5)
              .font_bold()
              .text_color("#ffffff")
              .child("INPUT"),
          ),
        );
    };

    const winBtn = (id, iconName, label, onClick) =>
      h_flex()
        .id(id)
        .w(26)
        .h(26)
        .flex_none()
        .items_center()
        .justify_center()
        .text_color(t.dim)
        .hover((s) => s.bg(id === "rail-close" ? t.blocked : t.hover).text_color(id === "rail-close" ? "#ffffff" : t.foreground))
        .accessibility_label(label)
        .on_mouse_down("left", stop)
        .on_click(onClick)
        .child(svg(`mods/tabs/win-${iconName}.svg`).size(12));

    return h_flex()
      .id("cockpit-rail")
      .size_full()
      .min_w(0)
      .items_center()
      .bg(t.chrome)
      .border_t(1)
      .border_color(blockedCount > 0 ? t.blocked : t.border)
      .when(blockedCount > 0, (el) =>
        el.child(
          h_flex()
            .id("rail-blocked-alert")
            .h(26)
            .px(8)
            .flex_none()
            .items_center()
            .bg(t.blocked)
            .text_size(11)
            .font_bold()
            .text_color("#ffffff")
            .child(`BLOCKED ${blockedCount}`),
        ),
      )
      .child(
        h_flex()
          .id("rail-agents")
          .flex_1()
          .min_w(0)
          .h_full()
          .items_center()
          .overflow_x_scroll()
          .when(list.length === 0, (el) =>
            el.child(div().px(10).text_size(11).text_color(t.dim).child("ZEN · 0 agents")),
          )
          .children(list.map(agentChip)),
      )
      .child(
        h_flex()
          .id("rail-layout-switch")
          .h(26)
          .px(8)
          .flex_none()
          .items_center()
          .border_l(1)
          .border_color(t.border)
          .text_size(11)
          .text_color(t.dim)
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .cursor_pointer()
          .tooltip("Switch layout (Ctrl+Shift+L)")
          .on_mouse_down("left", stop)
          .on_click(() => run("layout.switch"))
          .child("LAYOUT"),
      )
      .when(Boolean(w?.buttons), (el) =>
        el.child(
          h_flex()
            .flex_none()
            .border_l(1)
            .border_color(t.border)
            .child(winBtn("rail-min", "min", "Minimize", () => run("window.minimize")))
            .child(winBtn("rail-max", w.maximized ? "restore" : "max", w.maximized ? "Restore" : "Maximize", () => run("window.maximize")))
            .child(winBtn("rail-close", "close", "Close", () => run("window.close"))),
        ),
      );
  }

  render(cx) {
    const t = theme();
    return this.part === "rail" ? this.renderRail(t) : this.renderTabs(t, cx);
  }
}
