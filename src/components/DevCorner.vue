<script setup>
// 桌面右上角的开发人员工具：API 环境切换与「未开赛」本地模拟。
// 仅在开发环境或配置了测试票据时显示，不占用底部任务栏宽度。
import { computed } from "vue";
import { apiConfig, apiEnvironment, setApiEnvironment } from "@/config/api";
import { useContestStatus } from "@/composables/useContestStatus";

const { testNotStarted, toggleTestNotStarted } = useContestStatus();

const testEnvironmentAvailable = Boolean(apiConfig.testTicket);
const testNotStartedAvailable = import.meta.env.DEV || testEnvironmentAvailable;
const devToolsAvailable = testNotStartedAvailable;
// 用户端前端版本号，手动维护（与管理端各自单独管理）
const appVersion = "1.0.0";

const isTestEnvironment = computed(() => apiEnvironment.value === "test");

function toggleApiEnvironment() {
  setApiEnvironment(isTestEnvironment.value ? "production" : "test");
}
</script>

<template>
  <div
    v-if="devToolsAvailable"
    class="dev-corner"
    role="group"
    aria-label="开发人员工具"
  >
    <span class="dev-corner__tag" aria-hidden="true">DEV</span>
    <span class="dev-corner__version" title="前端版本号">v{{ appVersion }}</span>
    <button
      class="dev-corner__btn"
      :class="{ 'is-active': isTestEnvironment }"
      type="button"
      role="switch"
      :aria-checked="isTestEnvironment"
      :disabled="!testEnvironmentAvailable"
      :title="
        testEnvironmentAvailable
          ? `切换到${isTestEnvironment ? '正式' : '测试'}环境请求头`
          : '未配置测试票据，无法启用测试环境'
      "
      @click="toggleApiEnvironment"
    >
      {{ isTestEnvironment ? "测试环境" : "正式环境" }}
    </button>
    <button
      class="dev-corner__btn"
      :class="{ 'is-active': testNotStarted }"
      type="button"
      role="switch"
      :aria-checked="testNotStarted"
      :disabled="!testNotStartedAvailable"
      :title="
        !testNotStartedAvailable
          ? '未开赛模拟仅开发 / 测试环境可用'
          : testNotStarted
            ? '关闭未开赛模拟，恢复服务器真实比赛状态'
            : '本地模拟比赛未开赛并打开倒计时（仅前端生效，不改服务器开赛时间）'
      "
      @click="toggleTestNotStarted()"
    >
      {{ testNotStarted ? "未开赛模拟中" : "测试未开赛" }}
    </button>
  </div>
</template>

<style scoped>
.dev-corner {
  position: absolute;
  top: 10px;
  right: 10px;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 4px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 11px;
  background: rgba(0, 0, 0, 0.3);
  color: #fff;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.22);
  backdrop-filter: blur(18px) saturate(1.4);
  -webkit-backdrop-filter: blur(18px) saturate(1.4);
}

.dev-corner__tag {
  padding: 0 6px;
  font-family: var(--mono);
  font-size: 10px;
  letter-spacing: 0.08em;
  color: rgba(255, 255, 255, 0.55);
  user-select: none;
}

.dev-corner__version {
  padding: 0 6px;
  border-right: 1px solid rgba(255, 255, 255, 0.2);
  font-family: var(--mono);
  font-size: 10px;
  color: rgba(255, 255, 255, 0.62);
  white-space: nowrap;
  user-select: none;
}

.dev-corner__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 26px;
  padding: 0 9px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: rgba(255, 255, 255, 0.8);
  font-size: 11px;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background 0.14s ease,
    border-color 0.14s ease,
    color 0.14s ease;
}

.dev-corner__btn:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.14);
  color: #fff;
}

.dev-corner__btn:disabled {
  opacity: 0.42;
  cursor: default;
}

.dev-corner__btn.is-active {
  border-color: rgba(255, 255, 255, 0.38);
  background: rgba(255, 255, 255, 0.22);
  color: #fff;
  font-weight: 600;
}

@media (max-width: 700px) {
  .dev-corner {
    top: 6px;
    right: 6px;
  }

  .dev-corner__tag {
    display: none;
  }
}
</style>
