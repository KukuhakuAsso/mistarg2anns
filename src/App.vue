<script setup>
// Win11 风格桌面壳：锁屏 → 桌面（左侧启动栏 + 窗口层 + 右侧线索栏 + 底部任务栏）。
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import LockScreen from "@/components/LockScreen.vue";
import Taskbar from "@/components/Taskbar.vue";
import DesktopDock from "@/components/DesktopDock.vue";
import DevCorner from "@/components/DevCorner.vue";
import WindowLayer from "@/components/WindowLayer.vue";
import ClueBoard from "@/components/ClueBoard.vue";
import PuzzleMapToast from "@/components/PuzzleMapToast.vue";
import AppToast from "@/components/AppToast.vue";
import DragGhost from "@/components/DragGhost.vue";
import CountdownView from "@/views/CountdownView.vue";
import { usePuzzleMap } from "@/composables/usePuzzleMap";
import { useContestStatus } from "@/composables/useContestStatus";
import { useClueBoardSync } from "@/composables/useClueBoardSync";
import { useDesktopWindows } from "@/composables/useDesktopWindows";
import { useNotices } from "@/composables/useNotices";
import { useStories } from "@/composables/useStories";
import { useMilestones } from "@/composables/useMilestones";
import { router } from "@/router";
import { useGameState } from "@/composables/useGameState";
import { BAN_SCOPE_TEAM, resolveBanScope } from "@/utils/banScope";

const {
  state,
  teamSummary,
  refreshUnreadSummary,
  refreshTeamTips,
  refreshAccountStatus,
  markAccountBanned,
  markTeamBanned,
  forceLogout,
} = useGameState();

// 题目结构（stage1 目录 → stage2 题目）是服务端权威数据，档案窗口与启动栏都依赖它。
const {
  folders: puzzleFolders,
  load: loadPuzzleMap,
  refresh: refreshPuzzleMap,
  reset: resetPuzzleMap,
} = usePuzzleMap();

// 比赛状态（GET /api/contest/status，公开只读）：未开赛时由倒计时页全屏接管。
const {
  status: contestStatus,
  started: contestStarted,
  testNotStarted,
  load: loadContestStatus,
  refresh: refreshContestStatus,
  toggleTestNotStarted,
} = useContestStatus();
loadContestStatus();

// 线索栏快照
const {
  pull: pullClueBoard,
  flush: flushClueBoard,
  scheduleFlush: scheduleClueBoardFlush,
  reset: resetClueBoard,
  hydrateFromMap: hydrateClueBoardLabels,
} = useClueBoardSync();

const {
  windows,
  bindStage,
  clampAllWindows,
  syncRouteToWindows,
  syncFolderTitles,
  closeWindowAndRoute,
  closeWindowsExcept,
} = useDesktopWindows();

// 里程碑 / 剧情通知轮询（GET /api/notices）：登录且未封禁时按账号与队伍身份维护游标。
const { pollNotices, resetNotices } = useNotices();
const { resetStories } = useStories();
const { resetMilestones } = useMilestones();

const stageEl = ref(null);
// 每次页面加载都先停在锁屏，点击或按键后进入桌面。
const locked = ref(true);

function unlock() {
  locked.value = false;
}

function lockScreen() {
  locked.value = true;
}

// 当前路由对象（hash 路由维护的全局响应式状态），下面的派生判断都基于它。
const currentRoute = computed(() => router.currentRoute);

// 未登录也能访问的路由：桌面、开赛前倒计时、登录注册、找回密码。
const PUBLIC_ROUTES = new Set([
  "desktop",
  "countdown",
  "register",
  "forgot",
]);
// 封禁后仍可访问的路由：在公开路由之外再加申诉页（解封前唯一能用的接口是 /me/*）。
const BAN_SAFE_ROUTES = new Set([...PUBLIC_ROUTES, "appeal"]);
// 登出后仍可保留的窗口（公开功能窗口，不含受登录保护的档案目录）。
const PUBLIC_WINDOW_ROUTES = new Set(["countdown", "register", "forgot"]);

// 访问守卫 + 路由同步窗口：确认路由合法后，让当前路由对应的窗口打开 / 聚焦；
// 桌面路由表示显示桌面（最小化全部窗口）。
watch(
  () => [
    currentRoute.value.name,
    currentRoute.value.path,
    state.user.currentUser,
    state.accountStatus?.banned,
  ],
  ([routeName, , currentUser, banned]) => {
    if (!currentUser) {
      if (!PUBLIC_ROUTES.has(routeName)) {
        router.goToRoute("/register");
        return;
      }
    } else if (banned && !BAN_SAFE_ROUTES.has(routeName)) {
      router.goToRoute("/appeal");
      return;
    }
    syncRouteToWindows(router.currentRoute);
  },
  { immediate: true },
);

// 服务端数据轮询：未读角标、队伍 tips 余额与账号处罚状态
const UNREAD_POLL_MS = 60000;
// 比赛状态轮询：管理员可能临时调整开赛时间，定时刷新倒计时依据
const CONTEST_POLL_MS = 60000;
// 通知轮询：只对登录且未封禁的用户生效
const NOTICE_POLL_MS = 15000;
let unreadTimer = null;
let contestTimer = null;
let noticeTimer = null;
let stageResizeObserver = null;

function refreshBadgeIfLoggedIn() {
  if (state.user.currentUser) {
    refreshUnreadSummary();
    refreshTeamTips();
    refreshAccountStatus();
  }
}

function handleVisibilityChange() {
  if (!document.hidden) {
    refreshBadgeIfLoggedIn();
    refreshContestStatus();
    if (state.user.currentUser && !state.accountStatus?.banned) {
      pollNotices();
    }
    // 别的设备可能刚改过线索栏：回到页面时补一次 GET，并且有本地改动就试着上传
    pullClueBoard();
    flushClueBoard();
  }
}

// 通知游标与账号 / 队伍绑定：身份或队伍变化时丢弃旧游标并重新采基线。
const noticeScopeKey = computed(() => {
  const user = state.user.currentUser;
  if (!user || state.accountStatus?.banned) return "";
  const uid = user.id ?? user.username ?? "";
  const team = teamSummary.value;
  const teamKey = team.loaded ? (team.teamId ?? "none") : "pending";
  return `${uid}:${teamKey}`;
});

watch(
  noticeScopeKey,
  (scopeKey) => {
    resetNotices();
    if (scopeKey) pollNotices();
  },
  { immediate: true },
);

// 登录 / 切换账号后立即刷新一次角标、队伍 tips 与处罚状态。
watch(
  () => state.user.currentUser,
  (currentUser, previousUser) => {
    // 剧情通讯与里程碑都是账号 / 队伍级数据，身份变化时先清空上一个账号的状态。
    resetStories();
    resetMilestones();
    if (currentUser) {
      refreshUnreadSummary();
      refreshTeamTips();
      refreshAccountStatus();
      loadPuzzleMap();
      // 线索栏：拿到本账号的服务端快照后再考虑上传
      pullClueBoard();
    } else {
      // 登出 / 换账号：清掉上一个账号的解锁进度
      resetPuzzleMap();
      resetClueBoard();
      // 受登录保护的功能 / 档案窗口一并关闭，仅保留公开窗口。
      if (previousUser) {
        closeWindowsExcept(PUBLIC_WINDOW_ROUTES);
      }
    }
  },
);

// 封禁（个人 / 队伍）后只保留申诉、登录、倒计时等安全窗口。
watch(
  () => Boolean(state.accountStatus?.banned),
  (banned) => {
    if (banned) closeWindowsExcept(BAN_SAFE_ROUTES);
  },
);

// 本地线索栏一改（拖入 / 移动 / 拖出 / 清空 / 删除）就排一次上传；
// 冷却没到时 flush 会直接返回，本地状态照常可用。
watch(
  () =>
    state.board.map((item) => `${item.clueId}:${item.x}:${item.y}`).join("|") +
    `#${(state.removedClues ?? []).join(",")}`,
  () => scheduleClueBoardFlush(),
);

// map 回来后用它补全同步卡片的标题 / 封面，并更新已打开档案窗口的标题。
watch(puzzleFolders, (folders) => {
  hydrateClueBoardLabels();
  syncFolderTitles(folders);
});

// 未开赛时倒计时页全屏接管：替换锁屏并阻止进入桌面。
const contestGate = computed(
  () => contestStatus.value.loaded && !contestStarted.value,
);

// 开赛后再恢复正常桌面流程，并给已登录用户重拉题目结构以解除「未开赛」门禁。
let wasContestGate = false;
watch(
  [contestGate, () => contestStatus.value.loaded],
  ([gate, loaded]) => {
    if (gate) {
      wasContestGate = true;
      const countdownWin = windows.find(
        (win) => win.kind === "feature" && win.key === "countdown",
      );
      if (countdownWin) closeWindowAndRoute(countdownWin.id);
      return;
    }
    if (!loaded || !wasContestGate) return;
    wasContestGate = false;
    // 此前一直停在倒计时页：开赛后直接进入桌面，不再多要求一次解锁
    locked.value = false;
    if (state.user.currentUser) {
      refreshPuzzleMap();
    }
  },
  { immediate: true },
);

onMounted(() => {
  bindStage(stageEl.value);
  window.addEventListener("resize", clampAllWindows);
  if (typeof ResizeObserver !== "undefined" && stageEl.value) {
    stageResizeObserver = new ResizeObserver(() => clampAllWindows());
    stageResizeObserver.observe(stageEl.value);
  }
  refreshBadgeIfLoggedIn();
  if (state.user.currentUser) {
    loadPuzzleMap();
    pullClueBoard();
  }
  unreadTimer = window.setInterval(() => {
    if (!document.hidden) {
      refreshBadgeIfLoggedIn();
    }
  }, UNREAD_POLL_MS);
  contestTimer = window.setInterval(() => {
    if (!document.hidden) {
      refreshContestStatus();
    }
  }, CONTEST_POLL_MS);
  noticeTimer = window.setInterval(() => {
    if (
      !document.hidden &&
      state.user.currentUser &&
      !state.accountStatus?.banned
    ) {
      pollNotices();
    }
  }, NOTICE_POLL_MS);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  // 任意接口返回 403 E_BANNED / 会话彻底失效时，按情况登出或收敛到申诉页
  window.addEventListener("mistarg:banned", handleBanned);
  window.addEventListener("mistarg:session-lost", handleSessionLost);
});

onBeforeUnmount(() => {
  if (unreadTimer !== null) {
    clearInterval(unreadTimer);
    unreadTimer = null;
  }
  if (contestTimer !== null) {
    clearInterval(contestTimer);
    contestTimer = null;
  }
  if (noticeTimer !== null) {
    clearInterval(noticeTimer);
    noticeTimer = null;
  }
  resetNotices();
  if (stageResizeObserver) {
    stageResizeObserver.disconnect();
    stageResizeObserver = null;
  }
  window.removeEventListener("resize", clampAllWindows);
  document.removeEventListener("visibilitychange", handleVisibilityChange);
  window.removeEventListener("mistarg:banned", handleBanned);
  window.removeEventListener("mistarg:session-lost", handleSessionLost);
});

// 403 E_BANNED。detail 带机读 reason_code，两种封禁必须分开处理：
// - ACCOUNT_BANNED：封禁会递增 token_version，旧令牌已全部失效，
//   收敛到申诉页即可。
// - TEAM_BANNED：账号本身正常，只是所在队伍被封，令牌仍然有效，**不能登出**；
//   标记队伍状态后同样收敛到申诉页（队伍申诉由队长提交）。
function handleBanned(event) {
  const detail = event?.detail ?? {};

  if (resolveBanScope(detail) === BAN_SCOPE_TEAM) {
    markTeamBanned(detail);
    // 只从功能页收敛到申诉页；登录/注册、找回密码、桌面保持可用
    if (!BAN_SAFE_ROUTES.has(router.currentRoute.name)) {
      router.goToRoute("/appeal");
    }
    // 队伍名 / 申诉额度 / 是否队长只能从 /me/status 拿到
    refreshAccountStatus();
    return;
  }

  if (!state.sessionBanAcknowledged) {
    const reason = detail.reason;
    forceLogout(
      `账号已被封禁${reason ? `：${reason}` : ""}，请重新登录后提交申诉。`,
    );
    return;
  }

  markAccountBanned();
  // 只从功能页收敛到申诉页；登录/注册、找回密码、桌面保持可用
  if (!BAN_SAFE_ROUTES.has(router.currentRoute.name)) {
    router.goToRoute("/appeal");
  }
  // 拿一次完整状态（封禁原因 / 到期 / 申诉额度）给申诉页展示
  refreshAccountStatus();
}

// 401 且刷新令牌也失效：会话已无法恢复，强制登出回到登录页，避免「看似登录、实际全 401」。
function handleSessionLost() {
  if (!state.user.currentUser) return;
  forceLogout("登录状态已失效，请重新登录。");
}
</script>

<template>
  <div class="app">
    <div class="app-body" :inert="contestGate || undefined">
      <main ref="stageEl" class="desktop-stage">
        <DesktopDock />
        <DevCorner />
        <WindowLayer />
      </main>

      <!-- 线索栏常驻右侧可展开侧栏，任务栏提供开关 -->
      <ClueBoard />
    </div>

    <Taskbar @lock="lockScreen" :inert="contestGate || undefined" />

    <!-- 右下角题目结构状态浮层：登录后加载中 / 加载失败提示 -->
    <PuzzleMapToast />

    <!-- 右下角通用轻提示 -->
    <AppToast />

    <Transition name="lock">
      <section
        v-if="contestGate"
        class="contest-gate"
        aria-label="开赛倒计时"
      >
        <CountdownView mode="gate" />
        <button
          v-if="testNotStarted"
          class="contest-gate__dev-exit"
          type="button"
          @click="toggleTestNotStarted()"
        >
          退出未开赛模拟
        </button>
      </section>
      <LockScreen v-else-if="locked" @unlock="unlock" />
    </Transition>

    <DragGhost />
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  background: var(--bg);
}

.app-body {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
}

.desktop-stage {
  position: relative;
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--wallpaper) center / cover no-repeat;
  isolation: isolate;
}

.desktop-stage::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(
      120% 90% at 50% 0%,
      rgba(255, 255, 255, 0.08),
      transparent 55%
    ),
    linear-gradient(180deg, rgba(0, 0, 0, 0.14), transparent 30%, rgba(0, 0, 0, 0.22));
}

/* 未开赛全屏倒计时页：替代锁屏，覆盖桌面与任务栏 */
.contest-gate {
  --countdown-panel-w: clamp(340px, 36vw, 480px);
  position: fixed;
  inset: 0;
  z-index: 200;
  overflow: hidden;
  color: #fff;
  background: var(--wallpaper) center / cover no-repeat;
}

.contest-gate::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(
      120% 90% at 20% 100%,
      rgba(0, 0, 0, 0.48),
      transparent 55%
    ),
    linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.18),
      transparent 30%,
      rgba(0, 0, 0, 0.32)
    );
}

.contest-gate__dev-exit {
  position: absolute;
  top: 26px;
  right: calc(34px + var(--countdown-panel-w) + 44px);
  z-index: 2;
  height: 30px;
  padding: 0 12px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  border-radius: 9px;
  background: rgba(0, 0, 0, 0.34);
  color: #fff;
  font-size: 12px;
  cursor: pointer;
  backdrop-filter: blur(16px) saturate(1.4);
  -webkit-backdrop-filter: blur(16px) saturate(1.4);
}

.contest-gate__dev-exit:hover {
  background: rgba(0, 0, 0, 0.48);
}

@media (max-width: 960px) {
  .contest-gate__dev-exit {
    top: 16px;
    right: 16px;
  }
}
</style>