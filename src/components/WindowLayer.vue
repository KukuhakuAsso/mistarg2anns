<script setup>
// 桌面窗口层：所有已打开的功能 / 档案窗口都在这里渲染，叠在壁纸与启动栏之上。
import WindowFrame from "@/components/WindowFrame.vue";
import { useDesktopWindows } from "@/composables/useDesktopWindows";

const { windows } = useDesktopWindows();
</script>

<template>
  <div class="window-layer" aria-label="窗口区域">
    <WindowFrame v-for="win in windows" :key="win.id" :win="win" />
  </div>
</template>

<style scoped>
.window-layer {
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  pointer-events: none;
}
</style>
