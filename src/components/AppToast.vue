<script setup>
// 全局轻提示宿主：把 useToast 的当前提示渲染成右下角通知卡片。
import WinToast from "@/components/WinToast.vue";
import { useToast } from "@/composables/useToast";

const { toast, hideToast, runToastAction } = useToast();
</script>

<template>
  <Transition name="win-toast">
    <WinToast
      v-if="toast.visible"
      :tone="toast.tone"
      :title="toast.title"
      :text="toast.text"
      :source="toast.source"
      :action-label="toast.actionLabel"
      dismissible
      @action="runToastAction"
      @dismiss="hideToast"
    />
  </Transition>
</template>
