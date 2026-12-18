<script setup>
// Win11 风格右下角通知：显示题目结构的「加载中 / 加载失败」，失败时可重试。
import { computed } from "vue";
import AppIcon from "@/components/AppIcon.vue";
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
    <section
      v-if="loading || showError"
      class="win-toast"
      :class="showError ? 'win-toast--error' : 'win-toast--loading'"
      :role="showError ? 'alert' : 'status'"
      :aria-live="showError ? 'assertive' : 'polite'"
    >
      <span class="win-toast__icon" aria-hidden="true">
        <span v-if="!showError" class="win-toast__spinner" />
        <AppIcon v-else name="alert" :size="18" />
      </span>

      <div class="win-toast__content">
        <p class="win-toast__source">mistarg2anns</p>
        <strong class="win-toast__title">
          {{ showError ? "题目结构加载失败" : "正在加载题目结构" }}
        </strong>
        <p v-if="showError" class="win-toast__text">{{ error }}</p>
      </div>

      <button
        v-if="showError"
        class="win-toast__action"
        type="button"
        @click="load({ force: true })"
      >
        重试
      </button>
    </section>
  </Transition>
</template>

<style scoped>
.win-toast {
  position: fixed;
  right: 16px;
  bottom: calc(var(--taskbar-h) + 12px);
  z-index: 60;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: min(380px, calc(100vw - 24px));
  padding: 14px 16px;
  border: 1px solid var(--win-toast-border);
  border-radius: 8px;
  background: var(--win-toast-bg);
  color: var(--text);
  box-shadow: var(--win-toast-shadow);
  backdrop-filter: blur(32px) saturate(1.6);
  -webkit-backdrop-filter: blur(32px) saturate(1.6);
}

.win-toast--error {
  border-color: color-mix(in srgb, var(--danger) 35%, var(--win-toast-border));
}

.win-toast__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  width: 36px;
  height: 36px;
  border-radius: 6px;
  background: var(--accent-soft);
  color: var(--accent);
}

.win-toast--error .win-toast__icon {
  background: color-mix(in srgb, var(--danger) 14%, transparent);
  color: var(--danger);
}

.win-toast__spinner {
  width: 18px;
  height: 18px;
  border: 2px solid color-mix(in srgb, var(--accent) 28%, transparent);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: win-toast-spin 0.8s linear infinite;
}

@keyframes win-toast-spin {
  to {
    transform: rotate(360deg);
  }
}

.win-toast__content {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  gap: 2px;
}

.win-toast__source {
  margin: 0;
  font-size: 11px;
  color: var(--text-dim);
}

.win-toast__title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--text);
}

.win-toast--error .win-toast__title {
  color: var(--danger);
}

.win-toast__text {
  margin: 2px 0 0;
  font-size: 12px;
  line-height: 1.55;
  color: var(--text-dim);
  overflow-wrap: anywhere;
}

.win-toast__action {
  flex: none;
  align-self: flex-end;
  min-height: 28px;
  padding: 4px 14px;
  border: 1px solid color-mix(in srgb, var(--accent) 60%, var(--border-strong));
  border-radius: 6px;
  background: var(--accent);
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition:
    filter 0.14s ease,
    background 0.14s ease;
}

.win-toast__action:hover {
  filter: brightness(1.08);
}

.win-toast__action:active {
  filter: brightness(0.95);
}

.win-toast-enter-active,
.win-toast-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.win-toast-enter-from,
.win-toast-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.98);
}

@media (prefers-reduced-motion: reduce) {
  .win-toast-enter-active,
  .win-toast-leave-active {
    transition: none;
  }

  .win-toast__spinner {
    animation: none;
  }
}
</style>