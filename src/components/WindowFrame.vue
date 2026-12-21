<script setup>
// 单个功能窗口：可拖动、调整大小、最大化 / 还原、最小化、关闭。
// 窗口内容按功能名取 WINDOW_APPS 里的视图组件；档案文件夹则按 folderId 取 FolderView。
import { computed, onBeforeUnmount } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import FolderView from "@/views/FolderView.vue";
import { WINDOW_APPS } from "@/config/windows";
import { usePuzzleMap } from "@/composables/usePuzzleMap";
import {
  useDesktopWindows,
  WINDOW_MIN_HEIGHT,
  WINDOW_MIN_WIDTH,
} from "@/composables/useDesktopWindows";

const props = defineProps({
  win: { type: Object, required: true },
});

const RESIZE_DIRS = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];

const {
  activeId,
  focusWindowAndRoute,
  closeWindowAndRoute,
  minimizeWindowAndRoute,
  toggleMaximizeWindowState,
  setWindowBounds,
  stageSize,
} = useDesktopWindows();

const {
  folders,
  loading: mapLoading,
  error: mapError,
  refresh: refreshMap,
} = usePuzzleMap();

const isActive = computed(() => activeId.value === props.win.id);

const appForWin = computed(() =>
  props.win.kind === "feature" ? (WINDOW_APPS[props.win.key] ?? null) : null,
);

const folderForWin = computed(() =>
  props.win.kind === "folder"
    ? (folders.value.find((folder) => folder.id === props.win.key) ?? null)
    : null,
);

const frameStyle = computed(() => {
  const win = props.win;
  const base = { zIndex: win.z };
  if (win.maximized) return base;
  return {
    ...base,
    left: `${win.x}px`,
    top: `${win.y}px`,
    width: `${win.width}px`,
    height: `${win.height}px`,
  };
});

const cleanupFns = [];

function bindPointerTracking(onMove, onEnd) {
  const move = (event) => onMove(event);
  const end = (event) => {
    onEnd?.(event);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
  cleanupFns.push(() => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
  });
}

function handleWindowPointerDown() {
  focusWindowAndRoute(props.win.id);
}

function startDrag(event) {
  if (event.button !== 0) return;
  if (event.target.closest("button")) return;
  const win = props.win;
  focusWindowAndRoute(win.id);
  if (win.maximized) return;

  event.preventDefault();
  const startX = event.clientX;
  const startY = event.clientY;
  const startBounds = { x: win.x, y: win.y };

  bindPointerTracking((moveEvent) => {
    const { width: sw, height: sh } = stageSize();
    const maxX = Math.max(0, sw - win.width);
    const maxY = Math.max(0, sh - win.height);
    setWindowBounds(win.id, {
      x: Math.min(Math.max(0, startBounds.x + moveEvent.clientX - startX), maxX),
      y: Math.min(Math.max(0, startBounds.y + moveEvent.clientY - startY), maxY),
    });
  });
}

function handleTitlebarDblClick(event) {
  if (event.target.closest("button")) return;
  toggleMaximizeWindowState(props.win.id);
}

function startResize(event, dir) {
  if (event.button !== 0) return;
  const win = props.win;
  if (win.maximized) return;

  event.preventDefault();
  event.stopPropagation();
  focusWindowAndRoute(win.id);

  const startX = event.clientX;
  const startY = event.clientY;
  const start = {
    x: win.x,
    y: win.y,
    width: win.width,
    height: win.height,
  };

  bindPointerTracking((moveEvent) => {
    const { width: sw, height: sh } = stageSize();
    const dx = moveEvent.clientX - startX;
    const dy = moveEvent.clientY - startY;
    const minW = Math.min(WINDOW_MIN_WIDTH, Math.max(160, sw));
    const minH = Math.min(WINDOW_MIN_HEIGHT, Math.max(120, sh));

    let x = start.x;
    let y = start.y;
    let width = start.width;
    let height = start.height;

    if (dir.includes("e")) {
      width = Math.min(
        Math.max(minW, start.width + dx),
        Math.max(minW, sw - start.x),
      );
    }
    if (dir.includes("s")) {
      height = Math.min(
        Math.max(minH, start.height + dy),
        Math.max(minH, sh - start.y),
      );
    }
    if (dir.includes("w")) {
      const right = start.x + start.width;
      const nextX = Math.min(Math.max(0, start.x + dx), right - minW);
      x = nextX;
      width = right - nextX;
    }
    if (dir.includes("n")) {
      const bottom = start.y + start.height;
      const nextY = Math.min(Math.max(0, start.y + dy), bottom - minH);
      y = nextY;
      height = bottom - nextY;
    }

    setWindowBounds(win.id, { x, y, width, height });
  });
}

onBeforeUnmount(() => {
  while (cleanupFns.length) cleanupFns.pop()();
});
</script>

<template>
  <section
    class="win"
    :class="{
      'is-active': isActive,
      'is-maximized': win.maximized,
      'is-minimized': win.minimized,
    }"
    :style="frameStyle"
    :aria-label="win.title"
    @pointerdown="handleWindowPointerDown"
  >
    <header
      class="win__titlebar"
      @pointerdown="startDrag"
      @dblclick="handleTitlebarDblClick"
    >
      <span class="win__icon">
        <AppIcon :name="win.icon" :size="16" />
      </span>
      <span class="win__title">{{ win.title }}</span>
      <div class="win__controls">
        <button
          class="win__btn"
          type="button"
          title="最小化"
          aria-label="最小化"
          @click="minimizeWindowAndRoute(win.id)"
        >
          <AppIcon name="minimize" :size="14" />
        </button>
        <button
          class="win__btn"
          type="button"
          :title="win.maximized ? '还原' : '最大化'"
          :aria-label="win.maximized ? '还原' : '最大化'"
          @click="toggleMaximizeWindowState(win.id)"
        >
          <AppIcon :name="win.maximized ? 'restore' : 'maximize'" :size="13" />
        </button>
        <button
          class="win__btn win__btn--close"
          type="button"
          title="关闭"
          aria-label="关闭"
          @click="closeWindowAndRoute(win.id)"
        >
          <AppIcon name="close" :size="14" />
        </button>
      </div>
    </header>

    <div class="win__body">
      <div class="win__scroll">
        <template v-if="win.kind === 'folder'">
          <FolderView
            v-if="folderForWin"
            :key="folderForWin.id"
            :folder="folderForWin"
            @close="closeWindowAndRoute(win.id)"
          />
          <div v-else class="win__placeholder">
            <template v-if="mapLoading">
              <span class="win__pulse" aria-hidden="true" />
              <p>正在加载题目结构…</p>
            </template>
            <template v-else-if="mapError">
              <p>{{ mapError }}</p>
              <button class="win__retry" type="button" @click="refreshMap()">
                重试
              </button>
            </template>
            <p v-else>档案不存在或尚未解锁。</p>
          </div>
        </template>
        <component
          :is="appForWin.component"
          v-else-if="appForWin"
          @close="closeWindowAndRoute(win.id)"
        />
        <div v-else class="win__placeholder">
          <p>未知功能窗口。</p>
        </div>
      </div>
    </div>

    <template v-if="!win.maximized">
      <span
        v-for="dir in RESIZE_DIRS"
        :key="dir"
        class="win__rz"
        :class="`win__rz--${dir}`"
        @pointerdown="startResize($event, dir)"
      />
    </template>
  </section>
</template>

<style scoped>
.win {
  position: absolute;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  border: 1px solid var(--win-border);
  border-radius: 10px;
  background: var(--win-bg);
  box-shadow: var(--win-shadow);
  pointer-events: auto;
  animation: win-open 0.18s cubic-bezier(0.2, 0.8, 0.2, 1);
}

@keyframes win-open {
  from {
    opacity: 0;
    transform: scale(0.97) translateY(6px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.win.is-active {
  border-color: color-mix(in srgb, var(--accent) 45%, var(--win-border));
  box-shadow:
    0 24px 60px rgba(15, 23, 42, 0.34),
    0 2px 10px rgba(15, 23, 42, 0.2);
}

.win:not(.is-active) {
  box-shadow: 0 12px 30px rgba(15, 23, 42, 0.22);
}

.win.is-maximized {
  inset: 0 !important;
  width: 100% !important;
  height: 100% !important;
  border-width: 0;
  border-radius: 0;
  box-shadow: none;
}

.win.is-minimized {
  display: none;
}

.win__titlebar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
  height: 36px;
  padding-left: 12px;
  border-bottom: 1px solid var(--border);
  background: color-mix(in srgb, var(--surface) 94%, var(--bg) 6%);
  user-select: none;
  -webkit-user-select: none;
  cursor: grab;
  touch-action: none;
}

.win.is-active .win__titlebar {
  background: color-mix(in srgb, var(--surface) 86%, var(--accent) 14%);
}

.win__titlebar:active {
  cursor: grabbing;
}

.win__icon {
  display: inline-flex;
  color: var(--text-dim);
}

.win.is-active .win__icon {
  color: var(--accent);
}

.win__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  font-weight: 600;
  color: var(--text);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.win:not(.is-active) .win__title {
  color: var(--text-dim);
  font-weight: 500;
}

.win__controls {
  display: flex;
  align-self: stretch;
  flex: none;
}

.win__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  border: none;
  background: transparent;
  color: var(--text-dim);
  cursor: pointer;
  transition:
    background 0.12s ease,
    color 0.12s ease;
}

.win__btn:hover {
  background: var(--surface-alt);
  color: var(--text);
}

.win__btn--close:hover {
  background: #e81123;
  color: #fff;
}

.win__body {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: var(--surface);
}

.win__scroll {
  box-sizing: border-box;
  height: 100%;
  padding: 18px 22px 24px;
  overflow: auto;
  color: var(--text);
}

.win__placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  min-height: 100%;
  font-size: 13px;
  color: var(--text-dim);
  text-align: center;
}

.win__placeholder p {
  margin: 0;
}

.win__pulse {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  border: 2px solid var(--border-strong);
  border-top-color: var(--accent);
  animation: win-spin 0.8s linear infinite;
}

@keyframes win-spin {
  to {
    transform: rotate(360deg);
  }
}

.win__retry {
  padding: 6px 14px;
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  background: var(--surface-alt);
  color: var(--text);
  cursor: pointer;
}

.win__rz {
  position: absolute;
  z-index: 5;
}

.win__rz--n {
  top: -3px;
  left: 8px;
  right: 8px;
  height: 6px;
  cursor: ns-resize;
}

.win__rz--s {
  bottom: -3px;
  left: 8px;
  right: 8px;
  height: 6px;
  cursor: ns-resize;
}

.win__rz--e {
  top: 8px;
  right: -3px;
  bottom: 8px;
  width: 6px;
  cursor: ew-resize;
}

.win__rz--w {
  top: 8px;
  left: -3px;
  bottom: 8px;
  width: 6px;
  cursor: ew-resize;
}

.win__rz--ne,
.win__rz--nw,
.win__rz--se,
.win__rz--sw {
  width: 10px;
  height: 10px;
}

.win__rz--ne {
  top: -3px;
  right: -3px;
  cursor: nesw-resize;
}

.win__rz--nw {
  top: -3px;
  left: -3px;
  cursor: nwse-resize;
}

.win__rz--se {
  right: -3px;
  bottom: -3px;
  cursor: nwse-resize;
}

.win__rz--sw {
  left: -3px;
  bottom: -3px;
  cursor: nesw-resize;
}

@media (prefers-reduced-motion: reduce) {
  .win {
    animation: none;
  }
}
</style>
