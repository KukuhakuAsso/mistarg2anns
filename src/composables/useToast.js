// 全局轻提示：在右下角显示一条 toast，默认 3 秒后自动消失。
import { reactive } from "vue";

const DEFAULT_DURATION = 3000;

const toast = reactive({
  visible: false,
  tone: "error",
  title: "",
  text: "",
  source: "mistarg2anns",
  actionLabel: "",
});

let hideTimer = null;
let actionHandler = null;

function clearHideTimer() {
  if (hideTimer !== null) {
    window.clearTimeout(hideTimer);
    hideTimer = null;
  }
}

function hideToast() {
  clearHideTimer();
  toast.visible = false;
  actionHandler = null;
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
  clearHideTimer();
  toast.tone = tone;
  toast.title = title;
  toast.text = text;
  toast.source = source;
  toast.actionLabel = actionLabel;
  toast.visible = true;
  actionHandler = onAction;

  if (duration > 0) {
    hideTimer = window.setTimeout(() => {
      hideTimer = null;
      toast.visible = false;
      actionHandler = null;
    }, duration);
  }
}

function runToastAction() {
  const handler = actionHandler;
  hideToast();
  handler?.();
}

export function useToast() {
  return { toast, showToast, hideToast, runToastAction };
}
