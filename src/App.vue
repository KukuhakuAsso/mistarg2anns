<script setup>
// 伪桌面布局：顶部设置栏 + 主界面（档案） + 右侧线索栏。
import { computed, onBeforeUnmount, onMounted, watch } from "vue";
import TopBar from "@/components/TopBar.vue";
import ClueBoard from "@/components/ClueBoard.vue";
import DragGhost from "@/components/DragGhost.vue";
import DesktopView from "@/views/DesktopView.vue";
import CountdownView from "@/views/CountdownView.vue";
import FolderView from "@/views/FolderView.vue";
import RegisterView from "@/views/RegisterView.vue";
import TeamView from "@/views/TeamView.vue";
import MessageView from "@/views/MessageView.vue";
import MilestoneView from "@/views/MilestoneView.vue";
import ArchiveSearchView from "@/views/ArchiveSearchView.vue";
import CommunicationView from "@/views/CommunicationView.vue";
import ToolsView from "@/views/ToolsView.vue";
import TimelineView from "@/views/TimelineView.vue";
import ChangePasswordView from "@/views/ChangePasswordView.vue";
import ForgotPasswordView from "@/views/ForgotPasswordView.vue";
import AppealView from "@/views/AppealView.vue";
import { usePuzzleMap } from "@/composables/usePuzzleMap";
import { useContestStatus } from "@/composables/useContestStatus";
import { useClueBoardSync } from "@/composables/useClueBoardSync";
import { FEATURE_ROUTES, router } from "@/router";
import { useGameState } from "@/composables/useGameState";
import { BAN_SCOPE_TEAM, resolveBanScope } from "@/utils/banScope";

const {
  state,
  refreshUnreadSummary,
  refreshTeamTips,
  refreshAccountStatus,
  markAccountBanned,
  markTeamBanned,
  forceLogout,
} = useGameState();
// 题目结构（stage1 目录 → stage2 题目）是服务端权威数据，档案页的路由参数要在这里解出。
const {
  folders: puzzleFolders,
  load: loadPuzzleMap,
  refresh: refreshPuzzleMap,
  reset: resetPuzzleMap,
  loading: mapLoading,
} = usePuzzleMap();
// 比赛状态（GET /api/contest/status，公开只读）：开赛前由倒计时页接管默认首页。
const {
  status: contestStatus,
  started: contestStarted,
  load: loadContestStatus,
  refresh: refreshContestStatus,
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

// 访问守卫
watch(
  () => [
    currentRoute.value.name,
    state.user.currentUser,
    state.accountStatus?.banned,
  ],
  ([routeName, currentUser, banned]) => {
    if (!currentUser) {
      if (!PUBLIC_ROUTES.has(routeName)) {
        router.goToRoute("/register");
      }
      return;
    }
    if (banned && !BAN_SAFE_ROUTES.has(routeName)) {
      router.goToRoute("/appeal");
    }
  },
  { immediate: true },
);

// 服务端数据轮询：未读角标、队伍 tips 余额与账号处罚状态
const UNREAD_POLL_MS = 60000;
// 比赛状态轮询：管理员可能临时调整开赛时间，定时刷新倒计时依据
const CONTEST_POLL_MS = 60000;
let unreadTimer = null;
let contestTimer = null;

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
    // 别的设备可能刚改过线索栏：回到页面时补一次 GET，并且有本地改动就试着上传
    pullClueBoard();
    flushClueBoard();
  }
}

// 登录 / 切换账号后立即刷新一次角标、队伍 tips 与处罚状态。
watch(
  () => state.user.currentUser,
  (currentUser) => {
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
    }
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

// map 回来后用它补全同步卡片的标题 / 封面（boardLabels 不同步，只补在板面上的卡）。
watch(puzzleFolders, () => hydrateClueBoardLabels());

// 开赛时刻到达后：倒计时功能页回到默认首页；已登录用户重拉题目结构以解除「未开赛」门禁。
// 只在确实观察到过「未开赛」再变为「已开赛」时触发，避免已开赛环境下首屏多拉一次 map。
let contestPendingObserved = false;
watch(
  [() => contestStatus.value.loaded, contestStarted],
  ([loaded, started]) => {
    if (!loaded) return;
    if (!started) {
      contestPendingObserved = true;
      return;
    }
    if (!contestPendingObserved) return;
    contestPendingObserved = false;
    if (currentRoute.value.name === "countdown") {
      router.backToDesktop();
    }
    if (state.user.currentUser) {
      refreshPuzzleMap();
    }
  },
  { immediate: true },
);

onMounted(() => {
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

// 当前打开的档案：仅 #/folder/:id 命中，未知 id（未解锁 / 已删除）视为未打开。
const activeFolder = computed(() =>
  currentRoute.value.name === "folder"
    ? (puzzleFolders.value.find(
        (folder) => folder.id === currentRoute.value.params.folderId,
      ) ?? null)
    : null,
);

// 路由指向档案但 map 还在路上：先显示加载态，避免闪一下桌面再跳回来。
const folderPending = computed(
  () =>
    currentRoute.value.name === "folder" &&
    !activeFolder.value &&
    mapLoading.value,
);

// 当前功能页名（模板据此挑选视图组件）；只有登记在 router 名单里的才算，其余返回 null 落回桌面。
const activeFeature = computed(() =>
  FEATURE_ROUTES.has(currentRoute.value.name) ? currentRoute.value.name : null,
);

// 比赛未开赛时，默认首页由倒计时页接管；封禁账号保持原有桌面 / 申诉流转。
const showCountdownHome = computed(
  () =>
    currentRoute.value.name === "desktop" &&
    contestStatus.value.loaded &&
    !contestStatus.value.started &&
    !state.accountStatus?.banned,
);

// 默认首页等待开赛状态首次返回时先占位，避免先闪一下正常桌面。
const contestStatusPending = computed(
  () =>
    currentRoute.value.name === "desktop" &&
    !contestStatus.value.loaded &&
    !contestStatus.value.error,
);

// 是否处于某个页面内部（非桌面），用于让 TopBar 显示返回入口。
const inFolder = computed(
  () => currentRoute.value.name !== "desktop" && currentRoute.value.name !== "",
);

// 打开指定档案。
function openFolder(folderId) {
  router.goToRoute(`/folder/${folderId}`);
}

// 打开功能页（功能名即路径片段）；未登记的功能名静默忽略。
function openFeature(featureName) {
  if (FEATURE_ROUTES.has(featureName)) {
    router.goToRoute(`/${featureName}`);
  }
}

// 返回桌面。
function backToDesktop() {
  router.backToDesktop();
}
</script>

<template>
  <div class="app">
    <TopBar :in-folder="inFolder" @go-desktop="backToDesktop" />

    <div class="app-body">
      <main class="app-main">
        <!-- 视图切换优先级：档案页 > 功能页（activeFeature）> 桌面 -->
        <FolderView
          v-if="activeFolder"
          :key="activeFolder.id"
          :folder="activeFolder"
          @close="backToDesktop"
        />
        <CountdownView v-else-if="activeFeature === 'countdown'" />
        <RegisterView v-else-if="activeFeature === 'register'" />
        <TeamView v-else-if="activeFeature === 'team'" />
        <MessageView v-else-if="activeFeature === 'messages'" />
        <MilestoneView v-else-if="activeFeature === 'milestone'" />
        <ArchiveSearchView v-else-if="activeFeature === 'archive'" />
        <CommunicationView v-else-if="activeFeature === 'communication'" />
        <ToolsView v-else-if="activeFeature === 'tools'" />
        <TimelineView
          v-else-if="activeFeature === 'timeline'"
          @close="backToDesktop"
        />
        <ChangePasswordView
          v-else-if="activeFeature === 'password'"
          @close="backToDesktop"
        />
        <AppealView v-else-if="activeFeature === 'appeal'" />
        <ForgotPasswordView v-else-if="activeFeature === 'forgot'" />
        <section v-else-if="folderPending" class="app-state">
          正在加载题目结构…
        </section>
        <CountdownView v-else-if="showCountdownHome" />
        <section v-else-if="contestStatusPending" class="app-state">
          正在获取比赛状态…
        </section>
        <DesktopView v-else @open="openFolder" @open-page="openFeature" />
      </main>

      <!-- 线索栏与拖拽浮层挂在外层，任何视图下都可用 -->
      <ClueBoard />
    </div>

    <DragGhost />
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--bg);
}

.app-body {
  position: relative;
  display: flex;
  flex: 1;
  min-height: 0;
}

.app-main {
  flex: 1;
  min-width: 0;
  padding: 24px 28px 32px;
  overflow-y: auto;
}

.app-state {
  padding: 24px 4px;
  font-size: 13px;
  color: var(--text-dim);
}
</style>
