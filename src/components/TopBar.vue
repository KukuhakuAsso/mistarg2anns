<script setup>
// 设置栏：只放功能性按钮与进度读数，不承载内容展示。
import { computed } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import { useGameState } from "@/composables/useGameState";
import { usePuzzleMap } from "@/composables/usePuzzleMap";
import { useTheme } from "@/composables/useTheme";
import { useContestStatus } from "@/composables/useContestStatus";
import { apiConfig, apiEnvironment, setApiEnvironment } from "@/config/api";
import { router } from "@/router";

defineProps({
  inFolder: { type: Boolean, default: false },
});

const emit = defineEmits(["go-desktop"]);

const {
  state,
  teamSummary,
  toggleCluePanel,
  resetProgress,
  canUseClueBoard,
} = useGameState();
const { progress, loaded: mapLoaded, error: mapError } = usePuzzleMap();
const { themeIcon, themeLabel, cycleTheme } = useTheme();
const isTestEnvironment = computed(() => apiEnvironment.value === "test");
const testEnvironmentAvailable = Boolean(apiConfig.testTicket);
const { testNotStarted, toggleTestNotStarted } = useContestStatus();
// 未开赛模拟只用于开发 / 测试环境，生产构建默认不可用。
const testNotStartedAvailable =
  import.meta.env.DEV || testEnvironmentAvailable;

// 线索栏可用性（已登录 + 进入游戏）与展开状态由 useGameState 统一判定/维护，
// 这里只负责按钮的禁用态与提示文案。
const isLoggedIn = computed(() => Boolean(state.user.currentUser));
const clueBoardTitle = computed(() => {
  if (!isLoggedIn.value) return "登录后才能打开线索栏";
  if (mapError.value) return `比赛开始后才能打开线索栏：${mapError.value}`;
  if (!mapLoaded.value) return "正在读取题目结构…";
  return "显示 / 隐藏线索栏";
});

// 右上角的 tips 是本队共享余额：无队伍时提示加入队伍后开始累积，
const teamTipsText = computed(() => {
  const tips = state.teamTips;
  if (!tips.loaded) {
    return "Tips —";
  }
  return tips.hasTeam ? `Tips ${tips.balance}` : "-";
});

const teamTipsTitle = computed(() => {
  const tips = state.teamTips;
  if (!tips.loaded) {
    return "正在读取本队 tips…";
  }
  if (!tips.hasTeam) {
    return "tips 是队伍级的：加入队伍后开始累积";
  }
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
  if (!team.loaded) {
    return "队伍：加载中…";
  }
  return `队伍：${team.inTeam ? team.name || "队伍" : "无队伍"}`;
});

const teamStatusTitle = computed(() => {
  const team = teamSummary.value;
  if (!team.loaded) {
    return "正在读取队伍信息…";
  }
  if (!team.inTeam) {
    return "当前账号未加入任何队伍";
  }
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
    return;
  }
  if (router.currentRoute.name === "countdown") {
    router.backToDesktop();
  }
}
</script>

<template>
  <header class="top-bar">
    <div class="top-bar__group">
      <button
        class="bar-btn"
        type="button"
        :disabled="!inFolder"
        title="返回主界面"
        @click="emit('go-desktop')"
      >
        <AppIcon name="back" />
        <span>桌面</span>
      </button>
      <button
        class="bar-btn"
        type="button"
        :class="{ 'is-active': canUseClueBoard && state.ui.cluePanelOpen }"
        :disabled="!canUseClueBoard"
        :title="clueBoardTitle"
        @click="toggleCluePanel()"
      >
        <AppIcon name="board" />
        <span>线索栏</span>
      </button>
    </div>

    <div class="top-bar__title">
      <span class="top-bar__name">mistarg2anns</span>
      <span class="top-bar__dim">// 档案终端</span>
    </div>

    <div class="top-bar__group">
      <span class="top-bar__stat" title="已解出题数 / 当前可见题数">
        解出 {{ progress.solvedCount }}/{{ progress.totalPuzzles }}
      </span>
      <div class="top-bar__status">
        <template v-if="isLoggedIn">
          <span class="top-bar__stat" :title="teamTipsTitle">
            {{ teamTipsText }}
          </span>
          <span class="top-bar__sep" aria-hidden="true"></span>
          <span class="top-bar__stat top-bar__stat--user" :title="loginStatusTitle">
            {{ loginStatusText }}
          </span>
          <span class="top-bar__sep" aria-hidden="true"></span>
          <span class="top-bar__stat" :title="teamStatusTitle">
            {{ teamStatusText }}
          </span>
        </template>
        <span v-else class="top-bar__stat" title="当前未登录">未登录</span>
      </div>
      <button
        class="bar-btn"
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
        class="bar-btn"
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
              : '本地模拟比赛未开赛并打开倒计时页（仅前端生效，不改服务器开赛时间）'
        "
        @click="handleToggleTestNotStarted"
      >
        <span>{{ testNotStarted ? "未开赛模拟中" : "测试未开赛" }}</span>
      </button>
      <button
        class="bar-btn"
        type="button"
        title="切换主题（跟随系统 / 浅色 / 深色）"
        @click="cycleTheme()"
      >
        <AppIcon :name="themeIcon" />
        <span>{{ themeLabel }}</span>
      </button>
      <button
        class="bar-btn bar-btn--danger"
        type="button"
        title="清空本地记录与线索板"
        @click="handleReset()"
      >
        <AppIcon name="reset" />
        <span>重置</span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.top-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  height: var(--bar-h);
  padding: 0 12px;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.top-bar__group {
  display: flex;
  align-items: center;
  gap: 4px;
}

.top-bar__title {
  flex: 1;
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  font-family: var(--mono);
  font-size: 12px;
}

.top-bar__name {
  letter-spacing: 0.04em;
  color: var(--text);
}

.top-bar__dim {
  color: var(--text-dim);
}

.top-bar__stat {
  font-family: var(--mono);
  font-size: 12px;
  color: var(--text-dim);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.top-bar__status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 24px;
  padding: 0 10px;
  margin-right: 6px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface-alt);
  max-width: 100%;
  overflow: hidden;
}

.top-bar__sep {
  width: 1px;
  height: 12px;
  background: var(--border-strong);
  flex-shrink: 0;
}

.top-bar__stat--user {
  color: var(--text);
}

@media (max-width: 860px) {
  .top-bar__title {
    display: none;
  }

  .top-bar__stat,
  .top-bar__status {
    display: none;
  }
}
</style>
