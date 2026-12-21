<script setup>
// 剧情通讯（api-14-story.md）：本队已解锁的会话列表与只读消息详情。
import { computed, onMounted, watch } from "vue";
import StatusMessage from "@/components/StatusMessage.vue";
import { useStories } from "@/composables/useStories";
import { router } from "@/router";

const {
  storyState,
  loadList,
  refreshStories,
  selectStory,
  loadStoryDetail,
} = useStories();

const items = computed(() => storyState.items);
const selectedStory = computed(() => storyState.detail);
const unreadCount = computed(
  () => items.value.filter((item) => item.unread).length,
);

function pad2(value) {
  return String(value).padStart(2, "0");
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function avatarText(name) {
  const text = String(name ?? "").trim();
  if (!text) return "通";
  return Array.from(text).slice(0, 2).join("").toUpperCase();
}

function selectItem(item) {
  selectStory(item.key);
}

function retryDetail() {
  if (storyState.selectedKey) {
    loadStoryDetail(storyState.selectedKey, { force: true });
  }
}

onMounted(() => {
  loadList({ force: true });
});

// 窗口已存在时再次聚焦 / 从通知跳入，也补拉一次列表（详情保持当前选中）。
watch(
  () => router.currentRoute.name,
  (name, previousName) => {
    if (name === "communication" && previousName !== "communication") {
      loadList({ force: true });
    }
  },
);
</script>

<template>
  <section class="communication-app">
    <header class="communication-app__header">
      <div class="communication-app__brand">
        <p class="eyebrow">剧情通讯</p>
        <h1>通讯</h1>
      </div>
      <button
        type="button"
        class="tiny-button"
        :disabled="storyState.loading"
        @click="refreshStories()"
      >
        {{ storyState.loading ? "刷新中…" : "刷新" }}
      </button>
    </header>

    <div class="communication-app__body">
      <aside class="conversation-list">
        <div class="conversation-list__head">
          <span>已解锁通讯</span>
          <small v-if="unreadCount">{{ unreadCount }} 条未读</small>
          <small v-else-if="items.length">{{ items.length }} 条</small>
        </div>

        <p v-if="storyState.loading && !items.length" class="conversation-list__state">
          正在读取通讯…
        </p>

        <div
          v-else-if="storyState.error && !items.length"
          class="conversation-list__state conversation-list__state--error"
        >
          <StatusMessage :message="storyState.error" tone="error" />
          <button type="button" class="tiny-button" @click="refreshStories()">
            重试
          </button>
        </div>

        <div
          v-else-if="storyState.loaded && !items.length"
          class="conversation-list__empty"
        >
          <p v-if="storyState.teamId === null">加入队伍后可查看本队解锁的剧情通讯。</p>
          <p v-else>尚未解锁任何剧情通讯，达成里程碑后会自动出现在这里。</p>
        </div>

        <template v-else>
          <p v-if="storyState.error" class="conversation-list__error">
            {{ storyState.error }}
          </p>
          <ul>
            <li v-for="item in items" :key="item.key">
              <button
                type="button"
                :class="['conversation-item', { 'is-active': item.key === storyState.selectedKey }]"
                @click="selectItem(item)"
              >
                <div class="conversation-item__avatar">{{ avatarText(item.title) }}</div>
                <div class="conversation-item__content">
                  <div class="conversation-item__row">
                    <strong>{{ item.title }}</strong>
                    <time>{{ formatTime(item.unlockedAt) }}</time>
                  </div>
                  <div class="conversation-item__row conversation-item__row--meta">
                    <span>{{ item.summary || `共 ${item.messageCount} 条消息` }}</span>
                    <em v-if="item.unread" class="badge">新</em>
                  </div>
                </div>
              </button>
            </li>
          </ul>
        </template>
      </aside>

      <main class="chat-panel">
        <template v-if="selectedStory">
          <header class="chat-panel__header">
            <div class="chat-panel__user">
              <div class="conversation-item__avatar conversation-item__avatar--large">
                {{ avatarText(selectedStory.title) }}
              </div>
              <div class="chat-panel__user-text">
                <h2>{{ selectedStory.title }}</h2>
                <small v-if="selectedStory.summary">{{ selectedStory.summary }}</small>
                <small>
                  {{ formatTime(selectedStory.unlockedAt) }} 解锁 ·
                  {{ selectedStory.messages.length }} 条消息
                </small>
              </div>
            </div>
          </header>

          <section class="chat-panel__messages">
            <div
              v-for="message in selectedStory.messages"
              :key="message.seq"
              class="message-row message-row--peer"
            >
              <div class="message-row__avatar">{{ avatarText(message.speaker) }}</div>
              <div class="message-bubble">
                <span class="message-bubble__meta">{{ message.speaker }}</span>
                <p>{{ message.content }}</p>
              </div>
            </div>
          </section>

          <footer class="chat-panel__composer chat-panel__composer--readonly">
            <span>剧情通讯为只读记录</span>
          </footer>
        </template>

        <div v-else-if="storyState.detailLoading" class="chat-panel__state">
          正在打开通讯…
        </div>

        <div
          v-else-if="storyState.detailError"
          class="chat-panel__state chat-panel__state--error"
        >
          <StatusMessage :message="storyState.detailError" tone="error" />
          <button type="button" class="tiny-button" @click="retryDetail">
            重试
          </button>
        </div>

        <div v-else class="chat-panel__state">
          从左侧选择一条剧情通讯。
        </div>
      </main>
    </div>
  </section>
</template>

<style scoped>
.communication-app {
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: 100%;
  min-height: 0;
}

.communication-app__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.communication-app__brand {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.communication-app__brand h1 {
  margin: 0;
  font-size: 28px;
}

.eyebrow {
  margin: 0;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.communication-app__body {
  display: flex;
  flex: 1;
  min-height: 0;
  border: 1px solid var(--border);
  border-radius: 20px;
  overflow: hidden;
  background: var(--surface);
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.12);
}

.conversation-list {
  width: 340px;
  border-right: 1px solid var(--border);
  background: rgba(255, 255, 255, 0.02);
}

.conversation-list__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 18px 16px 12px;
  font-weight: 700;
  border-bottom: 1px solid var(--border);
}

.conversation-list__head small {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-dim);
}

.conversation-list__state,
.conversation-list__empty {
  margin: 0;
  padding: 20px 16px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-dim);
}

.conversation-list__state--error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 10px;
}

.conversation-list__empty p {
  margin: 0;
}

.conversation-list__error {
  margin: 0;
  padding: 8px 14px 0;
  font-size: 12px;
  color: var(--danger);
}

.conversation-list ul {
  list-style: none;
  margin: 0;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.conversation-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 12px 10px;
  border: 0;
  border-radius: 14px;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.2s ease;
}

.conversation-item:hover,
.conversation-item.is-active {
  background: rgba(113, 160, 255, 0.12);
}

.conversation-item__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(108, 124, 255, 0.9), rgba(116, 220, 255, 0.7));
  color: #fff;
  font-weight: 700;
  flex-shrink: 0;
}

.conversation-item__avatar--large {
  width: 44px;
  height: 44px;
  border-radius: 16px;
}

.conversation-item__content {
  flex: 1;
  min-width: 0;
}

.conversation-item__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.conversation-item__row strong {
  font-size: 14px;
  color: var(--text);
}

.conversation-item__row time,
.conversation-item__row span {
  color: var(--text-dim);
  font-size: 12px;
}

.conversation-item__row--meta {
  margin-top: 6px;
}

.conversation-item__row--meta span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: #ff5f5f;
  color: white;
  font-style: normal;
  font-size: 11px;
}

.chat-panel {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  background: rgba(17, 22, 31, 0.1);
}

.chat-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 18px 22px;
  border-bottom: 1px solid var(--border);
}

.chat-panel__user {
  display: flex;
  align-items: center;
  gap: 12px;
}

.chat-panel__user h2 {
  margin: 0;
  font-size: 20px;
}

.chat-panel__user-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.chat-panel__user small {
  color: var(--text-dim);
  font-size: 12px;
  line-height: 1.5;
}

.chat-panel__state {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 28px;
  font-size: 13px;
  color: var(--text-dim);
  text-align: center;
}

.chat-panel__actions {
  display: flex;
  gap: 8px;
}

.tiny-button,
.ghost-button {
  border: 1px solid var(--border);
  border-radius: 10px;
  background: transparent;
  color: var(--text);
  padding: 7px 11px;
  cursor: pointer;
}

.chat-panel__messages {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 14px;
  padding: 22px;
  overflow-y: auto;
}

.message-row {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}

.message-row--self {
  justify-content: flex-end;
}

.message-row__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(129, 149, 255, 0.85), rgba(80, 190, 255, 0.7));
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

.message-bubble {
  max-width: min(72%, 460px);
  padding: 12px 14px 10px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid var(--border);
}

.message-row--self .message-bubble {
  background: linear-gradient(135deg, rgba(94, 117, 255, 0.36), rgba(75, 191, 214, 0.2));
}

.message-bubble__meta {
  display: block;
  margin-bottom: 6px;
  color: var(--text-dim);
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.message-bubble p {
  margin: 0;
  line-height: 1.7;
  color: var(--text);
  white-space: pre-wrap;
  word-break: break-word;
}

.message-bubble time {
  display: block;
  margin-top: 8px;
  color: var(--text-dim);
  font-size: 11px;
  text-align: right;
}

.chat-panel__composer {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 18px 18px;
  border-top: 1px solid var(--border);
}

.chat-panel__composer--readonly {
  justify-content: center;
  font-size: 12px;
  color: var(--text-dim);
}

.tiny-button:disabled {
  opacity: 0.55;
  cursor: default;
}

.composer-tools {
  display: flex;
  gap: 8px;
}

.chat-panel__composer input {
  flex: 1;
  min-height: 46px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.03);
  color: var(--text);
  padding: 0 14px;
}

.primary-button {
  border: 1px solid rgba(112, 160, 255, 0.6);
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(80, 127, 255, 0.24), rgba(136, 92, 246, 0.2));
  color: var(--text);
  padding: 10px 16px;
  cursor: pointer;
}
</style>
