<script setup>
// Win11 风格右下角通知：显示题目结构的「加载中 / 加载失败」，失败时可重试。
import { computed } from "vue";
import WinToast from "@/components/WinToast.vue";
import { useGameState } from "@/composables/useGameState";
import { usePuzzleMap } from "@/composables/usePuzzleMap";

const { state } = useGameState();
const { loading, error, load } = usePuzzleMap();

const showError = computed(() =>
  Boolean(error.value && state.user.currentUser),
);
</script>

<template>
  <Transition name="win-toast">
    <WinToast
      v-if="loading || showError"
      :tone="showError ? 'error' : 'loading'"
      :title="showError ? '题目结构加载失败' : '正在加载题目结构'"
      :text="showError ? error : ''"
      :action-label="showError ? '重试' : ''"
      @action="load({ force: true })"
    />
  </Transition>
</template>
