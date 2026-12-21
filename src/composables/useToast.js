// 全局轻提示：右下角通知卡片堆叠队列，每条独立展示与自动消失。
import { reactive } from "vue";

const DEFAULT_DURATION = 3000;
// 同时保留的通知卡片上限，超出时移除最早的一条，避免重复点击时铺满整个屏幕。
const MAX_TOASTS = 10;

const toasts = reactive([]);
const timers = new Map();
let toastSeq = 0;

function clearToastTimer(id) {
  const timer = timers.get(id);
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timers.delete(id);
  }
}

function removeToast(id) {
  clearToastTimer(id);
  const index = toasts.findIndex((item) => item.id === id);
  if (index !== -1) toasts.splice(index, 1);
}

function showToast({
  tone = "error",
  title = "",
  text = "",
  source = "mistarg2anns",
  actionLabel = "",
  duration = DEFAULT_DURATION,
  onAction = null,
} = {}) {
  const entry = {
    id: ++toastSeq,
    tone,
    title,
    text,
    source,
    actionLabel,
    onAction,
  };
  toasts.push(entry);

  while (toasts.length > MAX_TOASTS) {
    removeToast(toasts[0].id);
  }

  if (duration > 0) {
    const timer = window.setTimeout(() => {
      timers.delete(entry.id);
      removeToast(entry.id);
    }, duration);
    timers.set(entry.id, timer);
  }
  return entry.id;
}

function hideToast(id) {
  if (id !== undefined) {
    removeToast(id);
    return;
  }
  const latest = toasts[toasts.length - 1];
  if (latest) removeToast(latest.id);
}

function runToastAction(id) {
  const target =
    id !== undefined
      ? toasts.find((item) => item.id === id)
      : toasts[toasts.length - 1];
  if (!target) return;
  const handler = target.onAction;
  removeToast(target.id);
  handler?.();
}

function clearToasts() {
  for (const toast of toasts) {
    clearToastTimer(toast.id);
  }
  timers.clear();
  toasts.splice(0, toasts.length);
}

export function useToast() {
  return { toasts, showToast, hideToast, runToastAction, clearToasts };
}
