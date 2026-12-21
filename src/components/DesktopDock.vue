<script setup>
// 桌面左侧纵向启动栏：功能入口 + 已解锁的档案目录。
// 用网格自动换行：高度不够时接着排到右侧新列，不出现滚动条。
import { computed } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import { DOCK_APPS } from "@/config/desktop";
import { router } from "@/router";
import { useGameState } from "@/composables/useGameState";
import { usePuzzleMap } from "@/composables/usePuzzleMap";
import { useDesktopWindows } from "@/composables/useDesktopWindows";
import { useContestStatus } from "@/composables/useContestStatus";
import { useToast } from "@/composables/useToast";

const { state, markFolderVisited } = useGameState();
const { folders } = usePuzzleMap();
const { windows } = useDesktopWindows();
const { status: contestStatus } = useContestStatus();
const { showToast } = useToast();

const isLoggedIn = computed(() => Boolean(state.user.currentUser));
// 未登录也能直接打开的应用（登录 / 注册页、开赛倒计时）。
const PUBLIC_APP_IDS = new Set(["register", "countdown"]);
// 未开赛时启动栏只保留倒计时入口；开赛后隐藏倒计时，显示其余功能。
const contestNotStarted = computed(
  () => contestStatus.value.loaded && !contestStatus.value.started,
);
const visibleApps = computed(() =>
  contestNotStarted.value
    ? DOCK_APPS.filter((app) => app.id === "countdown")
    : DOCK_APPS.filter((app) => app.id !== "countdown"),
);

const openFeatureIds = computed(
  () =>
    new Set(
      windows
        .filter((win) => win.kind === "feature")
        .map((win) => win.key),
    ),
);

const openFolderIds = computed(
  () =>
    new Set(
      windows.filter((win) => win.kind === "folder").map((win) => win.key),
    ),
);

function openFeature(id) {
  if (!isLoggedIn.value && !PUBLIC_APP_IDS.has(id)) {
    showToast({ tone: "error", title: "需要登录" });
  }
  router.goToRoute(`/${id}`);
}

function openFolder(folder) {
  markFolderVisited(folder.id);
  router.goToRoute(`/folder/${folder.id}`);
}

function folderStatus(folder) {
  if (folder.completed) return "done";
  if (state.visitedFolders.includes(folder.id)) return "none";
  return "new";
}
</script>

<template>
  <aside class="desktop-dock" aria-label="应用启动栏">
    <button
      v-for="app in visibleApps"
      :key="app.id"
      class="dock-item"
      :class="{ 'is-open': openFeatureIds.has(app.id) }"
      type="button"
      :title="app.description"
      @click="openFeature(app.id)"
    >
      <span class="dock-item__icon">
        <AppIcon :name="app.icon" :size="22" />
      </span>
      <span class="dock-item__label">{{ app.name }}</span>
      <span
        v-if="openFeatureIds.has(app.id)"
        class="dock-item__running"
        aria-hidden="true"
      />
    </button>

    <template v-if="isLoggedIn && !contestNotStarted">
      <button
        v-for="folder in folders"
        :key="folder.id"
        class="dock-item dock-item--folder"
        :class="{ 'is-open': openFolderIds.has(folder.id) }"
        type="button"
        :title="folder.subtitle"
        @click="openFolder(folder)"
      >
        <span class="dock-item__icon">
          <AppIcon name="folder" :size="20" />
          <span
            v-if="folderStatus(folder) !== 'none'"
            class="dock-item__badge"
            :class="`dock-item__badge--${folderStatus(folder)}`"
          >
            <AppIcon
              v-if="folderStatus(folder) === 'done'"
              name="check"
              :size="9"
            />
          </span>
        </span>
        <span class="dock-item__label">{{ folder.name }}</span>
        <span
          v-if="openFolderIds.has(folder.id)"
          class="dock-item__running"
          aria-hidden="true"
        />
      </button>
    </template>
  </aside>
</template>

<style scoped>
.desktop-dock {
  position: absolute;
  top: 8px;
  left: 6px;
  bottom: 8px;
  z-index: 1;
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: repeat(auto-fill, 66px);
  grid-auto-columns: 82px;
  justify-content: start;
  align-content: start;
  gap: 2px 4px;
  box-sizing: border-box;
  padding: 4px;
  overflow: visible;
  color: #fff;
}

.dock-item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  width: 100%;
  height: 100%;
  padding: 4px 2px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}

.dock-item:hover {
  background: rgba(255, 255, 255, 0.15);
  border-color: rgba(255, 255, 255, 0.2);
}

.dock-item:focus-visible {
  outline: 1px solid rgba(255, 255, 255, 0.8);
  outline-offset: -1px;
}

.dock-item__icon {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.22);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.18);
  backdrop-filter: blur(12px) saturate(1.3);
  -webkit-backdrop-filter: blur(12px) saturate(1.3);
  transition:
    box-shadow 0.15s ease,
    background 0.15s ease;
}

.dock-item:hover .dock-item__icon {
  background: rgba(255, 255, 255, 0.24);
}

.dock-item.is-open .dock-item__icon {
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.5),
    0 0 0 2px rgba(255, 255, 255, 0.14),
    0 6px 16px rgba(0, 0, 0, 0.22);
}

.dock-item__label {
  max-width: 100%;
  overflow: hidden;
  font-size: 11px;
  line-height: 1.2;
  text-align: center;
  color: #fff;
  text-shadow:
    0 1px 2px rgba(0, 0, 0, 0.75),
    0 0 8px rgba(0, 0, 0, 0.45);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.dock-item__running {
  position: absolute;
  bottom: 1px;
  left: 50%;
  width: 14px;
  height: 2px;
  border-radius: 2px;
  background: rgba(255, 255, 255, 0.85);
  transform: translateX(-50%);
  box-shadow: 0 0 6px rgba(255, 255, 255, 0.65);
}

.dock-item__badge {
  position: absolute;
  top: -4px;
  right: -4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.7);
  background: #4c8dff;
  color: #fff;
}

.dock-item__badge--done {
  background: #3f9f6a;
}

@media (max-width: 700px) {
  .desktop-dock {
    top: 4px;
    left: 2px;
    bottom: 4px;
    grid-template-rows: repeat(auto-fill, 60px);
    grid-auto-columns: 70px;
    gap: 2px;
    padding: 2px;
  }

  .dock-item__icon {
    width: 32px;
    height: 32px;
  }

  .dock-item__label {
    font-size: 10px;
  }
}
</style>