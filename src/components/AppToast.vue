<script setup>
// 全局轻提示宿主：把 useToast 的每条提示渲染成右下角独立堆叠的通知卡片。
import { TransitionGroup } from "vue";
import WinToast from "@/components/WinToast.vue";
import { useToast } from "@/composables/useToast";

const { toasts, hideToast, runToastAction } = useToast();

function handleDismiss(item) {
  if (item.actionLabel) {
    runToastAction(item.id);
    return;
  }
  hideToast(item.id);
}
</script>

<template>
  <TransitionGroup
    name="win-toast"
    tag="div"
    class="toast-stack"
    :aria-label="toasts.length ? '通知' : undefined"
  >
    <WinToast
      v-for="item in toasts"
      :key="item.id"
      :tone="item.tone"
      :title="item.title"
      :text="item.text"
      :source="item.source"
      :action-label="item.actionLabel"
      :floating="false"
      dismissible
      @action="runToastAction(item.id)"
      @dismiss="handleDismiss(item)"
    />
  </TransitionGroup>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  right: 16px;
  bottom: calc(var(--taskbar-h) + 12px);
  z-index: 60;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
  width: min(380px, calc(100vw - 24px));
  pointer-events: none;
}
</style>
