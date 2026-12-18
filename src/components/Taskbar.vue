<script setup>
// 底部任务栏：左侧品牌 + 已打开窗口列表，右侧状态读数、环境 / 主题 / 线索栏等控制与「返回桌面」。
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import { useGameState } from "@/composables/useGameState";
import { usePuzzleMap } from "@/composables/usePuzzleMap";
import { useTheme } from "@/composables/useTheme";
import { useContestStatus } from "@/composables/useContestStatus";
import { useDesktopWindows } from "@/composables/useDesktopWindows";
import { apiConfig, apiEnvironment, setApiEnvironment } from "@/config/api";
import { router } from "@/router";

const emit = defineEmits(["lock"]);

const {
  state,
  teamSummary,
  toggleCluePanel,
  resetProgress,
  canUseClueBoard,
} = useGameState();
const { progress, loaded: mapLoaded, error: mapError } = usePuzzleMap();
const { themeIcon, themeLabel, cycleTheme } = useTheme();
const { testNotStarted, toggleTestNotStarted } = useContestStatus();
const {
  windows,
  activeId,
  toggleTaskbarWindow,
  showDesktopAndRoute,
  closeFeatureWindow,
} = useDesktopWindows();

const isTestEnvironment = computed(() => apiEnvironment.value === "test");
const testEnvironmentAvailable = Boolean(apiConfig.testTicket);
const testNotStartedAvailable =
  import.meta.env.DEV || testEnvironmentAvailable;

const isLoggedIn = computed(() => Boolean(state.user.currentUser));

const now = ref(new Date());
let clockTimer = null;

// 已打开窗口列表可能超出可用宽度：支持滚轮横向滚动、左右箭头与自动滚动到当前窗口。
const windowsEl = ref(null);
const canScrollWindowsLeft = ref(false);
const canScrollWindowsRight = ref(false);
let windowsResizeObserver = null;

function updateWindowsScrollState() {
  const el = windowsEl.value;
  if (!el) {
    canScrollWindowsLeft.value = false;
    canScrollWindowsRight.value = false;
    return;
  }
  const maxScroll = el.scrollWidth - el.clientWidth;
  canScrollWindowsLeft.value = el.scrollLeft > 1;
  canScrollWindowsRight.value = maxScroll - el.scrollLeft > 1;
}

function scrollWindowsBy(direction) {
  const el = windowsEl.value;
  if (!el) return;
  const step = Math.max(180, Math.round(el.clientWidth * 0.7));
  const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
  el.scrollLeft = Math.min(
    maxScroll,
    Math.max(0, el.scrollLeft + direction * step),
  );
  // 部分环境不会为程序化滚动派发 scroll 事件，这里主动刷新左右箭头状态。
  updateWindowsScrollState();
}

function handleWindowsWheel(event) {
  const el = windowsEl.value;
  if (!el) return;
  if (el.scrollWidth <= el.clientWidth) return;
  // 横向触控板手势交给浏览器原生处理；纵向滚轮转换为横向滚动。
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
  el.scrollLeft += event.deltaY;
  event.preventDefault();
}

function revealActiveWindow() {
  const el = windowsEl.value;
  if (!el || !activeId.value) return;
  const button = el.querySelector(
    `[data-win-id="${CSS.escape(String(activeId.value))}"]`,
  );
  if (!button) return;
  const listRect = el.getBoundingClientRect();
  const buttonRect = button.getBoundingClientRect();
  if (buttonRect.left < listRect.left) {
    el.scrollLeft -= listRect.left - buttonRect.left + 6;
  } else if (buttonRect.right > listRect.right) {
    el.scrollLeft += buttonRect.right - listRect.right + 6;
  }
}

watch(
  [() => windows.length, () => activeId.value],
  async () => {
    await nextTick();
    revealActiveWindow();
    updateWindowsScrollState();
  },
);

const clockTime = computed(() =>
  now.value.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }),
);
const clockDate = computed(() =>
  now.value.toLocaleDateString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
  }),
);

const clueBoardTitle = computed(() => {
  if (!isLoggedIn.value) return "登录后才能打开线索栏";
  if (mapError.value) return `比赛开始后才能打开线索栏：${mapError.value}`;
  if (!mapLoaded.value) return "正在读取题目结构…";
  return "显示 / 隐藏线索栏";
});

const teamTipsText = computed(() => {
  const tips = state.teamTips;
  if (!tips.loaded) return "Tips —";
  return tips.hasTeam ? `Tips ${tips.balance}` : "-";
});

const teamTipsTitle = computed(() => {
  const tips = state.teamTips;
  if (!tips.loaded) return "正在读取本队 tips…";
  if (!tips.hasTeam) return "tips 是队伍级的：加入队伍后开始累积";
  return tips.today
    ? `本队共享 tips；今日已累积 ${tips.today.accrued}/${tips.today.cap}`
    : "本队共享 tips";
});

const loginStatusText = computed(
  () => state.user.currentUser?.username || "用户",
);
const loginStatusTitle = computed(
  () => `已登录：${state.user.currentUser?.username || "用户"}`,
);

const teamStatusText = computed(() => {
  const team = teamSummary.value;
  if (!team.loaded) return "队伍：加载中…";
  return `队伍：${team.inTeam ? team.name || "队伍" : "无队伍"}`;
});

const teamStatusTitle = computed(() => {
  const team = teamSummary.value;
  if (!team.loaded) return "正在读取队伍信息…";
  if (!team.inTeam) return "当前账号未加入任何队伍";
  return `当前队伍：${team.name || "队伍"}`;
});

function handleReset() {
  const confirmed = window.confirm(
    "确定要清空本地记录吗？线索板排布与浏览标记会被清空；解题进度由服务端保存，不受影响。",
  );
  if (confirmed) resetProgress();
}

function toggleApiEnvironment() {
  setApiEnvironment(isTestEnvironment.value ? "production" : "test");
}

function handleToggleTestNotStarted() {
  const active = toggleTestNotStarted();
  if (active) {
    router.goToRoute("/countdown");
  } else {
    closeFeatureWindow("countdown");
  }
}

onMounted(() => {
  clockTimer = window.setInterval(() => {
    now.value = new Date();
  }, 15000);
  window.addEventListener("resize", updateWindowsScrollState);
  if (typeof ResizeObserver !== "undefined" && windowsEl.value) {
    windowsResizeObserver = new ResizeObserver(updateWindowsScrollState);
    windowsResizeObserver.observe(windowsEl.value);
  }
  updateWindowsScrollState();
});

onBeforeUnmount(() => {
  if (clockTimer !== null) {
    clearInterval(clockTimer);
    clockTimer = null;
  }
  window.removeEventListener("resize", updateWindowsScrollState);
  if (windowsResizeObserver) {
    windowsResizeObserver.disconnect();
    windowsResizeObserver = null;
  }
});
</script>

<template>
  <footer class="taskbar" aria-label="任务栏">
    <div class="taskbar__left">
      <span class="taskbar__brand" title="mistarg2anns // 档案终端">
        <span class="taskbar__brand-mark">
          <AppIcon name="desktop" :size="15" />
        </span>
        <span class="taskbar__brand-name">mistarg2anns</span>
        <small>// 档案终端</small>
      </span>

      <div class="taskbar__windows-wrap">
        <button
          v-show="canScrollWindowsLeft"
          class="taskbar__scroll"
          type="button"
          title="向左滚动已打开窗口"
          aria-label="向左滚动已打开窗口"
          @click="scrollWindowsBy(-1)"
        >
          <AppIcon name="chevron-left" :size="14" />
        </button>
        <div
          ref="windowsEl"
          class="taskbar__windows"
          aria-label="打开的功能窗口"
          @scroll="updateWindowsScrollState"
          @wheel="handleWindowsWheel"
        >
          <button
            v-for="win in windows"
            :key="win.id"
            class="taskbar__win"
            :class="{
              'is-active': activeId === win.id,
              'is-minimized': win.minimized,
            }"
            type="button"
            :data-win-id="win.id"
            :title="win.title"
            @click="toggleTaskbarWindow(win.id)"
          >
            <AppIcon :name="win.icon" :size="15" />
            <span class="taskbar__win-title">{{ win.title }}</span>
          </button>
          <span v-if="!windows.length" class="taskbar__hint">桌面</span>
        </div>
        <button
          v-show="canScrollWindowsRight"
          class="taskbar__scroll"
          type="button"
          title="向右滚动已打开窗口"
          aria-label="向右滚动已打开窗口"
          @click="scrollWindowsBy(1)"
        >
          <AppIcon name="chevron-right" :size="14" />
        </button>
      </div>
    </div>

    <div class="taskbar__right">
      <div class="taskbar__status-pill">
        <span class="taskbar__stat" title="已解出题数 / 当前可见题数">
          解出 {{ progress.solvedCount }}/{{ progress.totalPuzzles }}
        </span>
        <span class="taskbar__sep" aria-hidden="true" />
        <template v-if="isLoggedIn">
          <span class="taskbar__stat" :title="teamTipsTitle">
            {{ teamTipsText }}
          </span>
          <span class="taskbar__sep" aria-hidden="true" />
          <span
            class="taskbar__stat taskbar__stat--user"
            :title="loginStatusTitle"
          >
            {{ loginStatusText }}
          </span>
          <span class="taskbar__sep" aria-hidden="true" />
          <span class="taskbar__stat" :title="teamStatusTitle">
            {{ teamStatusText }}
          </span>
        </template>
        <span v-else class="taskbar__stat" title="当前未登录">未登录</span>
      </div>

      <button
        class="task-btn"
        :class="{
          'is-active': canUseClueBoard && state.ui.cluePanelOpen,
        }"
        type="button"
        :disabled="!canUseClueBoard"
        :title="clueBoardTitle"
        @click="toggleCluePanel()"
      >
        <AppIcon name="board" :size="16" />
        <span class="task-btn__label">线索栏</span>
      </button>

      <button
        class="task-btn"
        :class="{ 'is-active': isTestEnvironment }"
        type="button"
        role="switch"
        :aria-checked="isTestEnvironment"
        :disabled="!testEnvironmentAvailable"
        :title="
          testEnvironmentAvailable
            ? `切换到${isTestEnvironment ? '正式' : '测试'}环境请求头`
            : '未配置测试票据，无法启用测试环境'
        "
        @click="toggleApiEnvironment"
      >
        <span>{{ isTestEnvironment ? "测试环境" : "正式环境" }}</span>
      </button>

      <button
        class="task-btn"
        :class="{ 'is-active': testNotStarted }"
        type="button"
        role="switch"
        :aria-checked="testNotStarted"
        :disabled="!testNotStartedAvailable"
        :title="
          !testNotStartedAvailable
            ? '未开赛模拟仅开发 / 测试环境可用'
            : testNotStarted
              ? '关闭未开赛模拟，恢复服务器真实比赛状态'
              : '本地模拟比赛未开赛并打开倒计时（仅前端生效，不改服务器开赛时间）'
        "
        @click="handleToggleTestNotStarted"
      >
        <span>{{ testNotStarted ? "未开赛模拟中" : "测试未开赛" }}</span>
      </button>

      <button
        class="task-btn"
        type="button"
        :title="`切换主题（当前：${themeLabel}）`"
        @click="cycleTheme()"
      >
        <AppIcon :name="themeIcon" :size="16" />
        <span class="task-btn__label">{{ themeLabel }}</span>
      </button>

      <button
        class="task-btn task-btn--danger"
        type="button"
        title="清空本地记录与线索板"
        @click="handleReset()"
      >
        <AppIcon name="reset" :size="16" />
        <span class="task-btn__label">重置</span>
      </button>

      <span class="taskbar__clock" :title="`当前时间 ${clockTime}`">
        <strong>{{ clockTime }}</strong>
        <small>{{ clockDate }}</small>
      </span>

      <button
        class="task-btn task-btn--lock"
        type="button"
        title="锁定屏幕"
        aria-label="锁定屏幕"
        @click="emit('lock')"
      >
        <AppIcon name="lock" :size="16" />
      </button>

      <button
        class="task-btn task-btn--desktop"
        type="button"
        title="最小化全部窗口并返回桌面"
        @click="showDesktopAndRoute()"
      >
        <AppIcon name="desktop" :size="16" />
        <span class="task-btn__label">返回桌面</span>
      </button>
    </div>
  </footer>
</template>

<style scoped>
.taskbar {
  position: relative;
  z-index: 50;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: none;
  height: var(--taskbar-h);
  padding: 0 10px;
  border-top: 1px solid var(--taskbar-border);
  background: var(--taskbar-bg);
  color: var(--taskbar-text);
  backdrop-filter: blur(26px) saturate(1.6);
  -webkit-backdrop-filter: blur(26px) saturate(1.6);
}

.taskbar__left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 0;
  height: 100%;
}

.taskbar__brand {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  flex: none;
  font-family: var(--mono);
  font-size: 12px;
  white-space: nowrap;
}

.taskbar__brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  background: var(--accent-soft);
  color: var(--accent);
}

.taskbar__brand-name {
  color: var(--taskbar-text);
  letter-spacing: 0.04em;
}

.taskbar__brand small {
  color: var(--taskbar-text-dim);
  font-size: 11px;
}

.taskbar__windows-wrap {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.taskbar__windows {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 1;
  min-width: 0;
  padding-bottom: 2px;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
  scrollbar-color: var(--taskbar-border) transparent;
}

.taskbar__windows::-webkit-scrollbar {
  height: 4px;
}

.taskbar__windows::-webkit-scrollbar-thumb {
  border-radius: 4px;
  background: var(--taskbar-border);
}

.taskbar__windows::-webkit-scrollbar-track {
  background: transparent;
}

.taskbar__scroll {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 24px;
  height: 30px;
  border: 1px solid var(--taskbar-border);
  border-radius: 8px;
  background: var(--taskbar-pill);
  color: var(--taskbar-text-dim);
  cursor: pointer;
  transition:
    background 0.14s ease,
    color 0.14s ease;
}

.taskbar__scroll:hover {
  background: var(--taskbar-hover);
  color: var(--taskbar-text);
}

.taskbar__hint {
  padding: 0 8px;
  font-size: 12px;
  color: var(--taskbar-text-dim);
}

.taskbar__win {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: none;
  height: 34px;
  max-width: 190px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: var(--taskbar-text-dim);
  font-size: 12px;
  cursor: pointer;
  transition:
    background 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease;
}

.taskbar__win:hover {
  background: var(--taskbar-hover);
  color: var(--taskbar-text);
}

.taskbar__win.is-active {
  border-color: var(--taskbar-border);
  background: var(--taskbar-active);
  color: var(--taskbar-text);
  font-weight: 600;
}

.taskbar__win.is-active::after {
  content: "";
  position: absolute;
  left: 12px;
  right: 12px;
  bottom: 1px;
  height: 2px;
  border-radius: 2px;
  background: var(--accent);
}

.taskbar__win.is-minimized {
  opacity: 0.75;
}

.taskbar__win-title {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.taskbar__right {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: none;
  min-width: 0;
}

.taskbar__status-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 30px;
  max-width: 360px;
  padding: 0 10px;
  margin-right: 4px;
  overflow: hidden;
  border: 1px solid var(--taskbar-border);
  border-radius: 999px;
  background: var(--taskbar-pill);
}

.taskbar__stat {
  overflow: hidden;
  font-family: var(--mono);
  font-size: 11px;
  color: var(--taskbar-text-dim);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.taskbar__stat--user {
  color: var(--taskbar-text);
}

.taskbar__sep {
  flex: none;
  width: 1px;
  height: 12px;
  background: var(--taskbar-border);
}

.task-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex: none;
  height: 32px;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--taskbar-text-dim);
  font-size: 12px;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease;
}

.task-btn:hover:not(:disabled) {
  background: var(--taskbar-hover);
  color: var(--taskbar-text);
}

.task-btn:disabled {
  opacity: 0.42;
  cursor: default;
}

.task-btn.is-active {
  border-color: var(--taskbar-border);
  background: var(--taskbar-active);
  color: var(--taskbar-text);
}

.task-btn--danger:hover:not(:disabled) {
  color: var(--danger);
}

.task-btn--lock {
  padding: 0 8px;
}

.task-btn--desktop {
  border-color: var(--taskbar-border);
  background: var(--taskbar-pill);
  color: var(--taskbar-text);
  font-weight: 600;
  padding: 0 11px;
}

.task-btn--desktop:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent);
}

.taskbar__clock {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: none;
  padding: 0 6px;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}

.taskbar__clock strong {
  font-size: 12px;
  font-weight: 600;
}

.taskbar__clock small {
  font-size: 10px;
  color: var(--taskbar-text-dim);
}

@media (max-width: 1180px) {
  .taskbar__brand small,
  .task-btn__label {
    display: none;
  }

  .taskbar__status-pill {
    max-width: 250px;
  }
}

@media (max-width: 960px) {
  .taskbar__status-pill,
  .taskbar__clock {
    display: none;
  }
}

@media (max-width: 700px) {
  .taskbar__brand-name {
    display: none;
  }

  .taskbar {
    gap: 6px;
    padding: 0 6px;
  }
}
</style>
