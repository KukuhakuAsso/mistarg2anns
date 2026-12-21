// 里程碑达成 / 新剧情解锁通知轮询（GET /api/notices）的单例。
// 游标由服务端下发，首轮只采基线不回放历史；事件转成右下角队列通知。
import { reactive } from "vue";
import { noticeApi } from "@/api/notice";
import { useToast } from "@/composables/useToast";
import { useDesktopWindows } from "@/composables/useDesktopWindows";
import { useStories } from "@/composables/useStories";
import { useMilestones } from "@/composables/useMilestones";
import { router } from "@/router";
import { extractErrorMessage } from "@/utils/errors";

const NOTICE_TOAST_DURATION = 6000;
// 单次轮询最多连续翻页次数，避免服务端异常时死循环。
const MAX_PAGES_PER_POLL = 10;
const MAX_SEEN_EVENTS = 500;

const { showToast } = useToast();
const { windows, focusWindowAndRoute } = useDesktopWindows();
const { storyState, openStory } = useStories();
const { refresh: refreshMilestones } = useMilestones();

const noticeState = reactive({
  cursor: "",
  initialized: false,
  polling: false,
  lastError: "",
  lastPolledAt: 0,
});

let inflight = null;
let generation = 0;
const seenEventKeys = new Set();

function markEventSeen(dedupeKey) {
  seenEventKeys.add(dedupeKey);
  if (seenEventKeys.size > MAX_SEEN_EVENTS) {
    const oldest = seenEventKeys.values().next().value;
    if (oldest !== undefined) seenEventKeys.delete(oldest);
  }
}

function openFeatureWindow(featureName) {
  const windowId = `feature:${featureName}`;
  const existing = windows.find((win) => win.id === windowId);
  if (existing) {
    focusWindowAndRoute(existing.id);
    return;
  }
  router.goToRoute(`/${featureName}`);
}

async function openStoryNotice(key) {
  if (!key) return;
  try {
    // 点击通知后以权威详情接口为准；成功即把当前账号标记为已读。
    const story = await openStory(key);
    if (!story) {
      showToast({
        tone: "error",
        title: "无法打开剧情通讯",
        text: storyState.detailError || "剧情通讯不存在或尚未解锁。",
      });
      return;
    }
  } catch (error) {
    showToast({
      tone: "error",
      title: "无法打开剧情通讯",
      text: extractErrorMessage(error, "剧情通讯不存在或尚未解锁。"),
    });
    return;
  }
  openFeatureWindow("communication");
}

function presentNotice(notice) {
  if (!notice || typeof notice !== "object") return;
  const type = notice.type === "story" ? "story" : "milestone";
  const key = String(notice.key ?? "");
  if (!key) return;

  const dedupeKey = `${type}:${key}`;
  if (seenEventKeys.has(dedupeKey)) return;
  markEventSeen(dedupeKey);

  if (type === "story") {
    showToast({
      tone: "story",
      source: "新剧情通讯",
      title: notice.title || "解锁新剧情通讯",
      text: notice.summary || "新的剧情通讯已解锁，点击查看。",
      actionLabel: "查看通讯",
      duration: NOTICE_TOAST_DURATION,
      onAction: () => openStoryNotice(key),
    });
    return;
  }

  const parts = [];
  if (notice.summary) parts.push(notice.summary);
  const tipsReward = Number(notice.tipsReward);
  if (Number.isFinite(tipsReward) && tipsReward > 0) {
    parts.push(`奖励 +${tipsReward} Tips`);
  }
  showToast({
    tone: "milestone",
    source: "里程碑达成",
    title: notice.title || "达成新里程碑",
    text: parts.join(" · ") || "新的里程碑已达成，点击查看。",
    actionLabel: "查看里程碑",
    duration: NOTICE_TOAST_DURATION,
    onAction: () => {
      refreshMilestones();
      openFeatureWindow("milestone");
    },
  });
}

function presentNotices(items) {
  for (const item of items) {
    presentNotice(item);
  }
}

// 丢弃当前游标与去重记录，作废在途请求；登出 / 换账号 / 换队伍时调用。
function resetNotices() {
  generation += 1;
  inflight = null;
  seenEventKeys.clear();
  noticeState.cursor = "";
  noticeState.initialized = false;
  noticeState.polling = false;
  noticeState.lastError = "";
  noticeState.lastPolledAt = 0;
}

// 拉取一次通知：首轮不带 since 采基线；之后带 cursor 增量拉取，hasMore 时接着翻页。
function pollNotices() {
  if (inflight) return inflight;

  const current = generation;
  noticeState.polling = true;

  const task = (async () => {
    let retriedBaseline = false;
    try {
      for (let page = 0; page < MAX_PAGES_PER_POLL; page += 1) {
        if (current !== generation) return;

        const cursorBefore = noticeState.cursor;
        const hadCursor = Boolean(cursorBefore);
        let response;
        try {
          response = await noticeApi.getNotices(
            hadCursor ? { since: cursorBefore } : {},
          );
        } catch (error) {
          if (current !== generation) return;
          // 400 E_VALIDATION：游标失效（如队伍切换后旧游标作废），丢弃并重采基线。
          if (hadCursor && error?.status === 400 && !retriedBaseline) {
            retriedBaseline = true;
            noticeState.cursor = "";
            noticeState.initialized = false;
            continue;
          }
          noticeState.lastError = extractErrorMessage(
            error,
            "获取通知失败。",
          );
          return;
        }

        if (current !== generation) return;

        const data = response?.data ?? response ?? {};
        const nextCursor =
          typeof data.cursor === "string" ? data.cursor : "";
        const items = Array.isArray(data.items) ? data.items : [];
        const hasMore = Boolean(data.hasMore);
        noticeState.lastPolledAt = Date.now();

        if (!hadCursor) {
          // 首轮基线不回放历史事件，只记录服务端游标。
          noticeState.cursor = nextCursor;
          noticeState.initialized = Boolean(nextCursor);
          noticeState.lastError = "";
          return;
        }

        if (nextCursor) noticeState.cursor = nextCursor;
        noticeState.initialized = Boolean(nextCursor || noticeState.initialized);
        noticeState.lastError = "";
        presentNotices(items);

        if (!hasMore || !nextCursor || nextCursor === cursorBefore) return;
      }
    } finally {
      if (current === generation) {
        noticeState.polling = false;
        inflight = null;
      }
    }
  })();

  inflight = task;
  return task;
}

export function useNotices() {
  return { noticeState, pollNotices, resetNotices };
}
