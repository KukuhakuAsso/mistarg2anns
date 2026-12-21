// 本队已达成里程碑（api-15-milestones.md）的单例状态。
// 接口只返回已达成项，无队伍时返回空列表，不是错误。
import { reactive } from "vue";
import { milestoneApi } from "@/api/milestone";
import { extractErrorMessage } from "@/utils/errors";

const milestoneState = reactive({
  loaded: false,
  loading: false,
  error: "",
  teamId: null,
  items: [],
});

let inflight = null;
let generation = 0;

function load({ force = false } = {}) {
  if (inflight) return inflight;
  if (milestoneState.loaded && !force) return Promise.resolve(milestoneState);

  const current = generation;
  milestoneState.loading = true;
  milestoneState.error = "";

  const task = (async () => {
    try {
      const payload = await milestoneApi.getStatus();
      if (current !== generation) return milestoneState;
      const data = payload?.data ?? {};
      milestoneState.teamId = data.teamId ?? null;
      milestoneState.items = Array.isArray(data.items) ? data.items : [];
      milestoneState.loaded = true;
      milestoneState.error = "";
    } catch (error) {
      if (current !== generation) return milestoneState;
      milestoneState.error = extractErrorMessage(error, "里程碑加载失败。");
      if (!milestoneState.loaded) {
        milestoneState.teamId = null;
        milestoneState.items = [];
      }
    } finally {
      if (current === generation) {
        milestoneState.loading = false;
        inflight = null;
      }
    }
    return milestoneState;
  })();

  inflight = task;
  return task;
}

// 已有请求在飞时直接复用，否则强制重拉一次。
function refresh() {
  if (inflight) return inflight;
  return load({ force: true });
}

function resetMilestones() {
  generation += 1;
  inflight = null;
  milestoneState.loaded = false;
  milestoneState.loading = false;
  milestoneState.error = "";
  milestoneState.teamId = null;
  milestoneState.items = [];
}

export function useMilestones() {
  return { milestoneState, load, refresh, resetMilestones };
}

export default useMilestones;
