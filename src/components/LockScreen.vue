<script setup>
// Win11 风格锁屏：点击任意位置或按任意键进入桌面。每次页面加载都会重新出现。
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import AppIcon from "@/components/AppIcon.vue";
import { useGameState } from "@/composables/useGameState";

const emit = defineEmits(["unlock"]);
const { state } = useGameState();

const now = ref(new Date());
let timer = null;
let unlocked = false;

const timeText = computed(() =>
  now.value.toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }),
);

const dateText = computed(() => {
  const datePart = now.value.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const weekday = now.value.toLocaleDateString("zh-CN", { weekday: "long" });
  return `${datePart} ${weekday}`;
});

const hintText = computed(() => {
  const username = state.user.currentUser?.username;
  return username
    ? `${username} · 点击或按任意键进入桌面`
    : "点击或按任意键进入桌面";
});

function unlock() {
  if (unlocked) return;
  unlocked = true;
  emit("unlock");
}

function handleKeydown(event) {
  if (["Shift", "Control", "Alt", "Meta"].includes(event.key)) return;
  unlock();
}

onMounted(() => {
  timer = window.setInterval(() => {
    now.value = new Date();
  }, 1000);
  window.addEventListener("keydown", handleKeydown);
});

onBeforeUnmount(() => {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  window.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
  <section
    class="lock-screen"
    role="button"
    tabindex="0"
    aria-label="点击进入桌面"
    @click="unlock"
    @keydown.enter.prevent="unlock"
    @keydown.space.prevent="unlock"
  >
    <div class="lock-screen__shade" aria-hidden="true"></div>

    <header class="lock-screen__top">
      <span class="lock-screen__brand-mark">
        <AppIcon name="desktop" :size="18" />
      </span>
      <span class="lock-screen__brand">
        mistarg2anns <small>// 档案终端</small>
      </span>
    </header>

    <div class="lock-screen__clock">
      <strong>{{ timeText }}</strong>
      <span>{{ dateText }}</span>
    </div>

    <div class="lock-screen__hint">
      <span class="lock-screen__avatar">
        <AppIcon name="lock" :size="16" />
      </span>
      <span>{{ hintText }}</span>
    </div>
  </section>
</template>

<style scoped>
.lock-screen {
  position: fixed;
  inset: 0;
  z-index: 200;
  overflow: hidden;
  color: #fff;
  background: var(--wallpaper) center / cover no-repeat;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
}

.lock-screen__shade {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(
      120% 90% at 20% 100%,
      rgba(0, 0, 0, 0.48),
      transparent 55%
    ),
    linear-gradient(
      180deg,
      rgba(0, 0, 0, 0.18),
      transparent 30%,
      rgba(0, 0, 0, 0.32)
    );
  pointer-events: none;
}

.lock-screen__top {
  position: absolute;
  top: 26px;
  left: 34px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  letter-spacing: 0.04em;
  color: rgba(255, 255, 255, 0.88);
  text-shadow: 0 1px 10px rgba(0, 0, 0, 0.35);
}

.lock-screen__brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.16);
  border: 1px solid rgba(255, 255, 255, 0.24);
  backdrop-filter: blur(14px);
}

.lock-screen__brand small {
  color: rgba(255, 255, 255, 0.62);
  font-size: 12px;
}

.lock-screen__clock {
  position: absolute;
  left: 44px;
  bottom: 86px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-shadow: 0 4px 28px rgba(0, 0, 0, 0.45);
}

.lock-screen__clock strong {
  font-size: clamp(64px, 10vw, 132px);
  font-weight: 200;
  line-height: 0.95;
  letter-spacing: -0.04em;
  font-variant-numeric: tabular-nums;
}

.lock-screen__clock span {
  font-size: clamp(18px, 2.2vw, 28px);
  font-weight: 300;
  color: rgba(255, 255, 255, 0.92);
}

.lock-screen__hint {
  position: absolute;
  right: 44px;
  bottom: 88px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px 10px 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(18px) saturate(1.4);
  -webkit-backdrop-filter: blur(18px) saturate(1.4);
  font-size: 13px;
  color: rgba(255, 255, 255, 0.94);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.24);
}

.lock-screen__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
}

@media (max-width: 700px) {
  .lock-screen__top {
    left: 20px;
    top: 20px;
  }

  .lock-screen__clock {
    left: 22px;
    right: 22px;
    bottom: 132px;
  }

  .lock-screen__hint {
    left: 22px;
    right: 22px;
    bottom: 44px;
    justify-content: center;
  }
}
</style>
