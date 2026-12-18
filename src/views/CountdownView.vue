<script setup>
// 开赛前倒计时页：展示按服务器时间校准的倒计时，并内嵌注册登录与组队功能。
import { computed, ref, watch } from "vue";
import { useContestStatus } from "@/composables/useContestStatus";
import { useGameState } from "@/composables/useGameState";
import { router } from "@/router";
import { padCountdownPart, splitCountdown } from "@/utils/contestCountdown";
import RegisterView from "@/views/RegisterView.vue";
import TeamView from "@/views/TeamView.vue";

const { status, remainingMs, refresh } = useContestStatus();
const { state } = useGameState();

const isLoggedIn = computed(() => Boolean(state.user.currentUser));
// 已登录时在「我的队伍」与「账户」之间切换；未登录固定展示登录 / 注册表单。
const activePanel = ref("team");

watch(
  isLoggedIn,
  (loggedIn) => {
    activePanel.value = loggedIn ? "team" : "account";
  },
  { immediate: true },
);

const countdown = computed(() => splitCountdown(remainingMs.value ?? 0));
const hasStartTime = computed(() => status.value.startAtMs !== null);
const formattedStartAt = computed(() => {
  if (!hasStartTime.value) return "";
  return new Date(status.value.startAtMs).toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
});
const countdownLabel = computed(() => {
  const { days, hours, minutes, seconds } = countdown.value;
  return `距离比赛开始还有 ${days} 天 ${hours} 小时 ${minutes} 分 ${seconds} 秒`;
});
</script>

<template>
  <section class="countdown-page">
    <header class="countdown-hero">
      <p class="countdown-hero__eyebrow">Mistarg 2anns · 赛事终端</p>
      <h1>比赛即将开始</h1>
      <p v-if="hasStartTime" class="countdown-hero__meta">
        官方开赛时间：
        <time :datetime="status.startAt">{{ formattedStartAt }}</time>
      </p>

      <p v-if="!status.loaded && !status.error" class="countdown-hero__note">
        正在获取比赛状态…
      </p>

      <div
        v-else-if="!status.loaded"
        class="countdown-hero__note countdown-hero__note--error"
      >
        <span>{{ status.error }}</span>
        <button class="text-button" type="button" @click="refresh">
          重试
        </button>
      </div>

      <template v-else-if="!status.started && hasStartTime">
        <p class="countdown-hero__lead">距离比赛开始还有</p>
        <div class="countdown-clock" role="timer" :aria-label="countdownLabel">
          <div class="countdown-unit">
            <strong>{{ padCountdownPart(countdown.days) }}</strong>
            <span>天</span>
          </div>
          <span class="countdown-sep" aria-hidden="true">:</span>
          <div class="countdown-unit">
            <strong>{{ padCountdownPart(countdown.hours) }}</strong>
            <span>时</span>
          </div>
          <span class="countdown-sep" aria-hidden="true">:</span>
          <div class="countdown-unit">
            <strong>{{ padCountdownPart(countdown.minutes) }}</strong>
            <span>分</span>
          </div>
          <span class="countdown-sep" aria-hidden="true">:</span>
          <div class="countdown-unit">
            <strong>{{ padCountdownPart(countdown.seconds) }}</strong>
            <span>秒</span>
          </div>
        </div>
        <p class="countdown-hero__note">
          开赛前可提前注册、登录并完成组队；开赛后页面会自动进入档案终端。
        </p>
        <div v-if="status.error" class="countdown-hero__note countdown-hero__note--error">
          <span>{{ status.error }}</span>
          <button class="text-button" type="button" @click="refresh">
            重试
          </button>
        </div>
      </template>

      <template v-else-if="!status.started">
        <p class="countdown-hero__lead">官方开赛时间尚未公布</p>
        <p class="countdown-hero__note">
          可先注册、登录并完成组队，开赛时间公布后会在这里显示倒计时。
        </p>
      </template>

      <template v-else>
        <p class="countdown-hero__lead">比赛已经开始</p>
        <button class="primary-button" type="button" @click="router.backToDesktop()">
          进入档案终端
        </button>
      </template>
    </header>

    <section class="countdown-panel">
      <template v-if="isLoggedIn">
        <nav class="countdown-panel__tabs" aria-label="倒计时页功能导航">
          <button
            type="button"
            :class="{ 'is-active': activePanel === 'team' }"
            @click="activePanel = 'team'"
          >
            我的队伍
          </button>
          <button
            type="button"
            :class="{ 'is-active': activePanel === 'account' }"
            @click="activePanel = 'account'"
          >
            账户
          </button>
        </nav>
        <TeamView v-if="activePanel === 'team'" embedded />
        <RegisterView v-else embedded />
      </template>
      <RegisterView v-else embedded />
    </section>
  </section>
</template>

<style scoped>
.countdown-page {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 22px;
  width: 100%;
  min-height: 100%;
}

.countdown-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: min(780px, 100%);
  padding: 28px 24px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background:
    radial-gradient(
      circle at 50% 0%,
      var(--accent-soft),
      transparent 62%
    ),
    var(--surface);
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.14);
  text-align: center;
}

.countdown-hero__eyebrow {
  margin: 0;
  font-size: 11px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.countdown-hero h1 {
  margin: 0;
  font-size: clamp(24px, 4vw, 34px);
}

.countdown-hero__meta,
.countdown-hero__note,
.countdown-hero__lead {
  margin: 0;
  color: var(--text-dim);
  font-size: 13px;
  line-height: 1.6;
}

.countdown-hero__meta time {
  color: var(--text);
  font-family: var(--mono);
}

.countdown-hero__lead {
  margin-top: 6px;
  color: var(--text);
  font-size: 14px;
}

.countdown-hero__note--error {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--danger);
}

.countdown-clock {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin: 4px 0;
  flex-wrap: wrap;
}

.countdown-unit {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-width: 78px;
  padding: 12px 10px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: var(--surface-alt);
}

.countdown-unit strong {
  font-family: var(--mono);
  font-size: clamp(24px, 4vw, 34px);
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.countdown-unit span {
  font-size: 11px;
  color: var(--text-dim);
}

.countdown-sep {
  color: var(--text-dim);
  font-family: var(--mono);
  font-size: 22px;
}

.countdown-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  width: min(820px, 100%);
}

.countdown-panel__tabs {
  display: inline-flex;
  gap: 6px;
  padding: 4px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-alt);
}

.countdown-panel__tabs button {
  min-width: 96px;
  padding: 7px 14px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--text-dim);
  cursor: pointer;
}

.countdown-panel__tabs button.is-active {
  border-color: var(--border-strong);
  background: var(--surface);
  color: var(--text);
  font-weight: 600;
}

.countdown-panel > :not(.countdown-panel__tabs) {
  width: 100%;
}

.primary-button,
.text-button {
  cursor: pointer;
}

.primary-button {
  min-height: 36px;
  padding: 8px 18px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  background: var(--accent-soft);
  color: var(--text);
  font-weight: 600;
}

.text-button {
  padding: 0;
  border: none;
  background: transparent;
  color: var(--accent);
  font-size: 13px;
  text-decoration: underline;
}

@media (max-width: 620px) {
  .countdown-hero {
    padding: 20px 14px;
  }

  .countdown-unit {
    min-width: 58px;
    padding: 10px 6px;
  }

  .countdown-sep {
    display: none;
  }
}
</style>
