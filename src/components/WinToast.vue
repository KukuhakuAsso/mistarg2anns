<script setup>
// 右下角通知卡片：供题目结构提示与全局轻提示复用。
import { computed } from "vue";
import AppIcon from "@/components/AppIcon.vue";

const props = defineProps({
  tone: { type: String, default: "error" }, // error | loading | milestone | story
  title: { type: String, default: "" },
  text: { type: String, default: "" },
  source: { type: String, default: "mistarg2anns" },
  actionLabel: { type: String, default: "" },
  dismissible: { type: Boolean, default: false },
  // 独立使用时固定在右下角；由 AppToast 堆叠渲染时改为流式卡片。
  floating: { type: Boolean, default: true },
});

const emit = defineEmits(["action", "dismiss"]);

const iconName = computed(() => {
  if (props.tone === "milestone") return "flag";
  if (props.tone === "story") return "megaphone";
  return "alert";
});

function handleDismissClick(event) {
  if (!props.dismissible) return;
  if (event.target.closest("button")) return;
  emit("dismiss");
}
</script>

<template>
  <section
    class="win-toast"
    :class="[
      `win-toast--${tone}`,
      { 'win-toast--floating': floating, 'is-dismissible': dismissible },
    ]"
    :role="tone === 'error' ? 'alert' : 'status'"
    :aria-live="tone === 'error' ? 'assertive' : 'polite'"
    :title="dismissible ? (actionLabel ? '点击查看通知' : '点击关闭提示') : undefined"
    @click="handleDismissClick"
  >
    <span class="win-toast__icon" aria-hidden="true">
      <span v-if="tone === 'loading'" class="win-toast__spinner" />
      <AppIcon v-else :name="iconName" :size="18" />
    </span>

    <div class="win-toast__content">
      <p class="win-toast__source">{{ source }}</p>
      <strong class="win-toast__title">{{ title }}</strong>
      <p v-if="text" class="win-toast__text">{{ text }}</p>
    </div>

    <button
      v-if="actionLabel"
      class="win-toast__action"
      type="button"
      @click.stop="$emit('action')"
    >
      {{ actionLabel }}
    </button>
  </section>
</template>

<style scoped>
.win-toast {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  width: 100%;
  padding: 14px 16px;
  border: 1px solid var(--win-toast-border);
  border-radius: 8px;
  background: var(--win-toast-bg);
  color: var(--text);
  box-shadow: var(--win-toast-shadow);
  backdrop-filter: blur(32px) saturate(1.6);
  -webkit-backdrop-filter: blur(32px) saturate(1.6);
  pointer-events: auto;
}

.win-toast--floating {
  position: fixed;
  right: 16px;
  bottom: calc(var(--taskbar-h) + 12px);
  z-index: 60;
  width: min(380px, calc(100vw - 24px));
}

.win-toast--error {
  border-color: color-mix(in srgb, var(--danger) 35%, var(--win-toast-border));
}

.win-toast--milestone {
  border-color: color-mix(in srgb, #d99a2b 38%, var(--win-toast-border));
}

.win-toast--story {
  border-color: color-mix(in srgb, var(--accent) 38%, var(--win-toast-border));
}

.win-toast.is-dismissible {
  cursor: pointer;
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

.win-toast--milestone .win-toast__icon {
  background: color-mix(in srgb, #d99a2b 16%, transparent);
  color: #c98c1c;
}

.win-toast--story .win-toast__icon {
  background: var(--accent-soft);
  color: var(--accent);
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

.win-toast-move {
  transition:
    transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1),
    opacity 0.2s ease;
}

@media (prefers-reduced-motion: reduce) {
  .win-toast-enter-active,
  .win-toast-leave-active,
  .win-toast-move {
    transition: none;
  }

  .win-toast__spinner {
    animation: none;
  }
}
</style>
