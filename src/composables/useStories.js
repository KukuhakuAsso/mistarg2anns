// 剧情通讯的单例状态：列表、详情与已读状态。
// 打开详情成功即视为当前账号已读，因此详情请求同时负责把列表项的 unread 清掉。
import { reactive } from "vue";
import { storyApi } from "@/api/story";
import { extractErrorMessage } from "@/utils/errors";

const storyState = reactive({
  loaded: false,
  loading: false,
  error: "",
  teamId: null,
  items: [],
  selectedKey: null,
  detail: null,
  detailLoading: false,
  detailError: "",
});

let listInflight = null;
let listGeneration = 0;
let detailInflight = null;
let detailInflightKey = "";
let detailGeneration = 0;

function markItemRead(key) {
  const item = storyState.items.find((entry) => entry.key === key);
  if (item) item.unread = false;
}

// 拉取本队已解锁剧情列表。无队伍时服务端返回空列表，不是错误。
function loadList({ force = false } = {}) {
  if (listInflight) return listInflight;
  if (storyState.loaded && !force) return Promise.resolve(storyState);

  const current = listGeneration;
  storyState.loading = true;
  storyState.error = "";

  const task = (async () => {
    let selectedKey = null;
    try {
      const payload = await storyApi.getStories();
      if (current !== listGeneration) return storyState;

      const data = payload?.data ?? {};
      storyState.teamId = data.teamId ?? null;
      storyState.items = Array.isArray(data.items) ? data.items : [];
      storyState.loaded = true;
      storyState.error = "";

      // 选中项在新列表里已不存在（换队 / 权限变化）时清掉旧详情。
      if (
        storyState.selectedKey &&
        !storyState.items.some((item) => item.key === storyState.selectedKey)
      ) {
        storyState.selectedKey = null;
        storyState.detail = null;
        storyState.detailError = "";
      }
      if (!storyState.selectedKey && storyState.items.length) {
        storyState.selectedKey = storyState.items[0].key;
      }
      selectedKey = storyState.selectedKey;
    } catch (error) {
      if (current !== listGeneration) return storyState;
      storyState.error = extractErrorMessage(error, "剧情通讯加载失败。");
      if (!storyState.loaded) {
        storyState.teamId = null;
        storyState.items = [];
      }
    } finally {
      if (current === listGeneration) {
        storyState.loading = false;
        listInflight = null;
      }
    }

    // 已有的详情（例如从通知点击直接打开）保持不动，缺详情时才补拉。
    if (
      current === listGeneration &&
      selectedKey &&
      storyState.detail?.key !== selectedKey
    ) {
      await loadStoryDetail(selectedKey);
    }
    return storyState;
  })();

  listInflight = task;
  return task;
}

// 拉取单条剧情详情；成功即清掉该条在当前账号下的未读标记。
function loadStoryDetail(key, { force = false } = {}) {
  if (!key) return Promise.resolve(null);
  if (!force && detailInflight && detailInflightKey === key) {
    return detailInflight;
  }
  if (!force && storyState.detail?.key === key && !storyState.detailError) {
    storyState.selectedKey = key;
    return Promise.resolve(storyState.detail);
  }

  storyState.selectedKey = key;
  if (storyState.detail?.key !== key) storyState.detail = null;
  storyState.detailError = "";
  storyState.detailLoading = true;

  const current = ++detailGeneration;
  detailInflightKey = key;
  const task = (async () => {
    try {
      const payload = await storyApi.getStory(key);
      if (current !== detailGeneration) return null;
      const story = payload?.data?.story ?? null;
      if (!story) throw new Error("剧情通讯不存在或尚未解锁。");
      storyState.detail = story;
      markItemRead(key);
      return story;
    } catch (error) {
      if (current !== detailGeneration) return null;
      storyState.detail = null;
      storyState.detailError = extractErrorMessage(
        error,
        "剧情通讯不存在或尚未解锁。",
      );
      return null;
    } finally {
      if (current === detailGeneration) {
        storyState.detailLoading = false;
        detailInflight = null;
        detailInflightKey = "";
      }
    }
  })();

  detailInflight = task;
  return task;
}

// 切换会话：已读详情复用，否则拉取详情。
function selectStory(key) {
  if (!key) return Promise.resolve(null);
  storyState.selectedKey = key;
  if (storyState.detail?.key === key) {
    storyState.detailError = "";
    return Promise.resolve(storyState.detail);
  }
  return loadStoryDetail(key);
}

// 通知点击：强制走权威详情接口（同时完成已读标记）。
function openStory(key) {
  return loadStoryDetail(key, { force: true });
}

async function refreshStories() {
  const hadDetailKey = storyState.detail?.key ?? "";
  await loadList({ force: true });
  if (
    storyState.selectedKey &&
    hadDetailKey === storyState.selectedKey &&
    !storyState.detailLoading
  ) {
    await loadStoryDetail(storyState.selectedKey, { force: true });
  }
  return storyState;
}

function resetStories() {
  listGeneration += 1;
  detailGeneration += 1;
  listInflight = null;
  detailInflight = null;
  detailInflightKey = "";
  storyState.loaded = false;
  storyState.loading = false;
  storyState.error = "";
  storyState.teamId = null;
  storyState.items = [];
  storyState.selectedKey = null;
  storyState.detail = null;
  storyState.detailLoading = false;
  storyState.detailError = "";
}

export function useStories() {
  return {
    storyState,
    loadList,
    refreshStories,
    loadStoryDetail,
    selectStory,
    openStory,
    resetStories,
  };
}

export default useStories;
