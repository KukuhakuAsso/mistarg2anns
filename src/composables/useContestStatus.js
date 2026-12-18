// 比赛状态（GET /api/contest/status）的单例：顶栏 / 默认首页 / 倒计时页共用一份。
// 除了服务端下发的 started，还会按 serverNow 校准本地时钟，在开赛时刻自动切换状态。
import { computed, reactive } from "vue";
import { contestApi } from "@/api/contest";
import { extractErrorMessage } from "@/utils/errors";
import { computeClockOffsetMs, parseTimeMs } from "@/utils/contestCountdown";

// 本地「未开赛」模拟（仅前端测试用）：开启后忽略服务端开赛状态，把开赛时间设到未来。
const TEST_NOT_STARTED_STORAGE_KEY = "mistarg2anns:test-contest-not-started-until";
const TEST_NOT_STARTED_LEAD_MS = (26 * 60 + 3) * 60 * 1000;

function readTestNotStartedUntil() {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(TEST_NOT_STARTED_STORAGE_KEY);
    const ms = Number(raw);
    return raw && Number.isFinite(ms) && ms > Date.now() ? ms : null;
  } catch {
    return null;
  }
}

function writeTestNotStartedUntil(ms) {
  if (typeof window === "undefined") return;
  try {
    if (ms === null) {
      window.sessionStorage.removeItem(TEST_NOT_STARTED_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(TEST_NOT_STARTED_STORAGE_KEY, String(ms));
    }
  } catch {
    // sessionStorage 不可用时只保留内存状态
  }
}

const state = reactive({
  loaded: false,
  loading: false,
  error: "",
  startAt: null,
  serverNow: "",
  serverStarted: false,
  startAtMs: null,
  clockOffsetMs: 0,
  // 本地模拟未开赛时的目标开赛时间（毫秒时间戳）；null 表示未开启模拟。
  testNotStartedUntil: readTestNotStartedUntil(),
  // 每秒推进一次的本地时钟，用于驱动倒计时与开赛时刻自动判定。
  now: Date.now(),
});

let inflight = null;
// 每次重新拉取时递增，作废更早发出的请求结果。
let generation = 0;
let ticker = null;

function ensureTicker() {
  if (ticker !== null || typeof window === "undefined") return;
  ticker = window.setInterval(() => {
    const now = Date.now();
    state.now = now;
    // 模拟倒计时到期后自动关闭模拟，回落到服务端真实状态。
    if (state.testNotStartedUntil !== null && now >= state.testNotStartedUntil) {
      state.testNotStartedUntil = null;
      writeTestNotStartedUntil(null);
    }
  }, 1000);
}

// 拉取比赛状态。force=false 时已加载过直接复用；并发调用共享同一个请求。
function load({ force = false } = {}) {
  ensureTicker();
  if (inflight) return inflight;
  if (state.loaded && !force) return Promise.resolve(state);

  const current = generation;
  state.loading = true;
  if (!state.loaded) state.error = "";

  const task = (async () => {
    try {
      const response = await contestApi.getStatus();
      if (current !== generation) return state;

      const data = response?.data ?? response ?? {};
      const receivedAt = Date.now();
      const startAtMs = parseTimeMs(data.startAt);
      const serverNow = data.serverNow;

      state.startAt = data.startAt || null;
      state.startAtMs = startAtMs;
      state.serverNow = serverNow;
      state.serverStarted = Boolean(data.started);
      state.clockOffsetMs = computeClockOffsetMs(serverNow, receivedAt);
      state.now = receivedAt;
      state.loaded = true;
      state.error = "";
    } catch (error) {
      if (current !== generation) return state;
      state.error = extractErrorMessage(error, "获取比赛状态失败。");
      // 首次加载失败时清空脏数据，由调用方决定是否回退到正常页面；
      // 已有旧数据时保留最后一次已知状态，避免网络抖动把倒计时清掉。
      if (!state.loaded) {
        state.startAt = null;
        state.startAtMs = null;
        state.serverNow = "";
        state.serverStarted = false;
        state.clockOffsetMs = 0;
      }
    } finally {
      if (current === generation) {
        state.loading = false;
        inflight = null;
      }
    }
    return state;
  })();

  inflight = task;
  return task;
}

// 强制重拉：若有请求在飞先等它结束，避免复用旧结果。
async function refresh() {
  if (inflight) {
    await inflight;
  }
  return load({ force: true });
}

const testNotStarted = computed(() => state.testNotStartedUntil !== null);

const started = computed(() => {
  if (testNotStarted.value) return false;
  if (!state.loaded) return false;
  if (state.serverStarted) return true;
  if (state.startAtMs === null) return false;
  return state.now + state.clockOffsetMs >= state.startAtMs;
});

const remainingMs = computed(() => {
  if (testNotStarted.value) {
    return Math.max(0, state.testNotStartedUntil - state.now);
  }
  if (started.value) return 0;
  if (state.startAtMs === null) return null;
  return Math.max(0, state.startAtMs - (state.now + state.clockOffsetMs));
});

const status = computed(() => {
  if (testNotStarted.value) {
    return {
      loaded: true,
      loading: false,
      error: "",
      startAt: new Date(state.testNotStartedUntil).toISOString(),
      serverNow: new Date(state.now).toISOString(),
      started: false,
      startAtMs: state.testNotStartedUntil,
      serverNowMs: state.now,
    };
  }

  return {
    loaded: state.loaded,
    loading: state.loading,
    error: state.error,
    startAt: state.startAt,
    serverNow: state.serverNow,
    started: started.value,
    startAtMs: state.startAtMs,
    serverNowMs: state.now + state.clockOffsetMs,
  };
});

// 开启本地「未开赛」模拟：以当前本地时间为基准设置一个未来的开赛时间。
function enableTestNotStarted() {
  ensureTicker();
  const now = Date.now();
  state.now = now;
  state.testNotStartedUntil = now + TEST_NOT_STARTED_LEAD_MS;
  writeTestNotStartedUntil(state.testNotStartedUntil);
}

function disableTestNotStarted() {
  state.testNotStartedUntil = null;
  state.now = Date.now();
  writeTestNotStartedUntil(null);
}

// 切换本地「未开赛」模拟，返回切换后的状态。
function toggleTestNotStarted() {
  if (testNotStarted.value) {
    disableTestNotStarted();
  } else {
    enableTestNotStarted();
  }
  return testNotStarted.value;
}

export function useContestStatus() {
  return {
    status,
    started,
    remainingMs,
    testNotStarted,
    load,
    refresh,
    toggleTestNotStarted,
  };
}

export default useContestStatus;
