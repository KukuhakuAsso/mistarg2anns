// 桌面窗口管理器（单例）：维护打开的功能 / 档案窗口、层级、最小化 / 最大化，
// 并把「当前激活窗口」与 hash 路由保持同步，以保留 #/team、#/folder/:id 等深链。
import { computed, reactive, ref } from "vue";
import { router } from "@/router";
import { windowDescriptorForRoute } from "@/config/windows";
import { usePuzzleMap } from "./usePuzzleMap";

// 与 style.css 中的 --taskbar-h 保持一致：仅在没有挂载舞台元素时用于回退计算。
const TASKBAR_HEIGHT = 52;
export const WINDOW_MIN_WIDTH = 340;
export const WINDOW_MIN_HEIGHT = 220;
const MIN_WIDTH = WINDOW_MIN_WIDTH;
const MIN_HEIGHT = WINDOW_MIN_HEIGHT;
const CASCADE_STEP = 30;
const MAX_CASCADE = 7;

const windows = reactive([]);
const activeId = ref(null);
const activeWindow = computed(
  () => windows.find((win) => win.id === activeId.value) ?? null,
);

let stageEl = null;
let nextZ = 1;
let cascadeIndex = 0;

function clamp(value, min, max) {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

function stageSize() {
  if (stageEl && stageEl.clientWidth > 0 && stageEl.clientHeight > 0) {
    return { width: stageEl.clientWidth, height: stageEl.clientHeight };
  }
  if (typeof window !== "undefined") {
    return {
      width: Math.max(240, window.innerWidth),
      height: Math.max(200, window.innerHeight - TASKBAR_HEIGHT),
    };
  }
  return { width: 1280, height: 720 };
}

function findWindow(id) {
  return windows.find((win) => win.id === id) ?? null;
}

function topmostVisible(excludeId = "") {
  let best = null;
  for (const win of windows) {
    if (win.minimized || win.id === excludeId) continue;
    if (!best || win.z > best.z) best = win;
  }
  return best;
}

function defaultBounds(prefWidth, prefHeight) {
  const { width: sw, height: sh } = stageSize();
  const smallScreen = sw < 720 || sh < 500;
  // 给左侧启动栏留出位置；窄屏不做避让。
  const dockAvoid = sw > 700 ? 104 : 12;
  const margin = 18;
  const availW = Math.max(160, sw - dockAvoid - margin);
  const availH = Math.max(140, sh - margin * 2);

  const wantedW = Number(prefWidth) > 0 ? Number(prefWidth) : Math.round(sw * 0.68);
  const wantedH =
    Number(prefHeight) > 0 ? Number(prefHeight) : Math.round(sh * 0.72);

  const width = Math.max(Math.min(MIN_WIDTH, availW), Math.min(wantedW, availW));
  const height = Math.max(
    Math.min(MIN_HEIGHT, availH),
    Math.min(wantedH, availH),
  );

  const slot = cascadeIndex % MAX_CASCADE;
  cascadeIndex += 1;
  const x = clamp(dockAvoid + slot * CASCADE_STEP, 0, Math.max(0, sw - width));
  const y = clamp(margin + slot * CASCADE_STEP, 0, Math.max(0, sh - height));

  return { x, y, width, height, maximized: smallScreen };
}

function createWindow(descriptor) {
  const bounds = defaultBounds(descriptor.width, descriptor.height);
  const win = {
    id: descriptor.id,
    kind: descriptor.kind ?? "feature",
    key: descriptor.key ?? descriptor.id,
    path: descriptor.path,
    title: descriptor.title || "窗口",
    icon: descriptor.icon || "doc",
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    maximized: bounds.maximized,
    minimized: false,
    z: ++nextZ,
  };
  windows.push(win);
  activeId.value = win.id;
  return findWindow(win.id);
}

function focusWindow(id) {
  const win = findWindow(id);
  if (!win) return null;
  win.minimized = false;
  win.z = ++nextZ;
  activeId.value = id;
  return win;
}

function setWindowMinimized(id, minimized) {
  const win = findWindow(id);
  if (!win) return null;
  win.minimized = Boolean(minimized);

  if (activeId.value === id && win.minimized) {
    const next = topmostVisible(id);
    if (next) {
      next.z = ++nextZ;
      activeId.value = next.id;
    } else {
      activeId.value = null;
    }
  }
  return win;
}

function removeWindow(id) {
  const index = windows.findIndex((win) => win.id === id);
  if (index === -1) return false;

  const wasActive = activeId.value === id;
  windows.splice(index, 1);
  if (wasActive) {
    const next = topmostVisible();
    if (next) {
      next.z = ++nextZ;
      activeId.value = next.id;
    } else {
      activeId.value = null;
    }
  }
  return wasActive;
}

function routeToActiveOrDesktop() {
  const next = activeId.value ? findWindow(activeId.value) : null;
  if (next) {
    router.goToRoute(next.path);
  } else {
    router.backToDesktop();
  }
}

// 把路由同步成窗口状态：桌面路由 = 显示桌面（最小化全部窗口并清空激活），
// 其他路由 = 打开 / 聚焦对应窗口。由 App 的统一守卫在确认路由合法后调用。
function syncRouteToWindows(route) {
  if (!route || route.name === "desktop" || route.name === "") {
    windows.forEach((win) => {
      win.minimized = true;
    });
    activeId.value = null;
    return null;
  }

  const { folders } = usePuzzleMap();
  const descriptor = windowDescriptorForRoute(route, folders.value);
  if (!descriptor) return null;

  const existing = findWindow(descriptor.id);
  if (existing) {
    if (descriptor.kind === "folder") existing.title = descriptor.title;
    if (existing.minimized || activeId.value !== existing.id) {
      existing.minimized = false;
      existing.z = ++nextZ;
      activeId.value = existing.id;
    }
    return existing;
  }

  return createWindow(descriptor);
}

// 文件夹标题来自题目结构，map 回来后补全窗口标题。
function syncFolderTitles(folders = []) {
  for (const win of windows) {
    if (win.kind !== "folder") continue;
    const folder = folders.find((item) => item.id === win.key);
    win.title = folder?.name || "档案";
  }
}

function focusWindowAndRoute(id) {
  const win = findWindow(id);
  if (!win) return;
  if (win.minimized || activeId.value !== id) {
    focusWindow(id);
  }
  if (router.currentRoute.path !== win.path) {
    router.goToRoute(win.path);
  }
}

function closeWindowAndRoute(id) {
  const win = findWindow(id);
  if (!win) return;
  const wasActive = activeId.value === id;
  removeWindow(id);
  if (wasActive) routeToActiveOrDesktop();
}

function minimizeWindowAndRoute(id) {
  const win = findWindow(id);
  if (!win) return;
  const wasActive = activeId.value === id;
  setWindowMinimized(id, true);
  if (wasActive) routeToActiveOrDesktop();
}

// 任务栏按钮：当前激活且未最小化 → 最小化；否则还原并聚焦。
function toggleTaskbarWindow(id) {
  const win = findWindow(id);
  if (!win) return;
  if (!win.minimized && activeId.value === id) {
    minimizeWindowAndRoute(id);
  } else {
    focusWindowAndRoute(id);
  }
}

function toggleMaximizeWindowState(id) {
  const win = findWindow(id);
  if (!win) return;
  win.maximized = !win.maximized;
}

function showDesktopAndRoute() {
  windows.forEach((win) => {
    win.minimized = true;
  });
  activeId.value = null;
  if (router.currentRoute.name !== "desktop") {
    router.backToDesktop();
  }
}

// 关闭不在允许名单内的窗口（登出 / 封禁时清理受保护功能窗口）。
function closeWindowsExcept(allowedRouteNames) {
  let removedActive = false;
  for (let i = windows.length - 1; i >= 0; i -= 1) {
    const win = windows[i];
    const routeName = win.kind === "folder" ? "folder" : win.key;
    if (!allowedRouteNames.has(routeName)) {
      if (activeId.value === win.id) removedActive = true;
      windows.splice(i, 1);
    }
  }

  if (activeId.value && !findWindow(activeId.value)) {
    const next = topmostVisible();
    if (next) {
      next.z = ++nextZ;
      activeId.value = next.id;
    } else {
      activeId.value = null;
    }
  }
  return removedActive;
}

function closeFeatureWindow(key) {
  const win = windows.find((item) => item.kind === "feature" && item.key === key);
  if (win) closeWindowAndRoute(win.id);
}

function setWindowBounds(id, bounds = {}) {
  const win = findWindow(id);
  if (!win) return;
  if (Number.isFinite(bounds.x)) win.x = bounds.x;
  if (Number.isFinite(bounds.y)) win.y = bounds.y;
  if (Number.isFinite(bounds.width)) win.width = bounds.width;
  if (Number.isFinite(bounds.height)) win.height = bounds.height;
}

function bindStage(el) {
  stageEl = el;
}

function clampAllWindows() {
  const { width: sw, height: sh } = stageSize();
  const maxW = Math.max(200, sw - 4);
  const maxH = Math.max(160, sh - 4);
  for (const win of windows) {
    if (win.maximized) continue;
    win.width = Math.min(Math.max(240, win.width), maxW);
    win.height = Math.min(Math.max(180, win.height), maxH);
    win.x = clamp(win.x, 0, Math.max(0, sw - win.width));
    win.y = clamp(win.y, 0, Math.max(0, sh - win.height));
  }
}

export function useDesktopWindows() {
  return {
    windows,
    activeId,
    activeWindow,
    bindStage,
    clampAllWindows,
    stageSize,
    syncRouteToWindows,
    syncFolderTitles,
    focusWindowAndRoute,
    closeWindowAndRoute,
    minimizeWindowAndRoute,
    toggleTaskbarWindow,
    toggleMaximizeWindowState,
    showDesktopAndRoute,
    closeWindowsExcept,
    closeFeatureWindow,
    setWindowBounds,
  };
}

export default useDesktopWindows;
