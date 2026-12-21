<script setup>
// 里程碑（api-15-milestones.md）：展示本队已经达成的里程碑及关联剧情通讯。
import { computed, onMounted, watch } from "vue";
import StatusMessage from "@/components/StatusMessage.vue";
import { useMilestones } from "@/composables/useMilestones";
import { usePuzzleMap } from "@/composables/usePuzzleMap";
import { useStories } from "@/composables/useStories";
import { useToast } from "@/composables/useToast";
import { router } from "@/router";

const { milestoneState, load, refresh } = useMilestones();
const { folders: puzzleFolders } = usePuzzleMap();
const { storyState, openStory } = useStories();
const { showToast } = useToast();

const items = computed(() => milestoneState.items);

const puzzleTitles = computed(() => {
  const map = new Map();
  for (const folder of puzzleFolders.value) {
    for (const entry of folder.entries ?? []) {
      map.set(entry.id, entry.title || entry.id);
    }
  }
  return map;
});

function puzzleLabel(key) {
  if (!key) return "";
  return puzzleTitles.value.get(key) || key;
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

function kindLabel(kind) {
  return kind === "set" ? "题目绑定" : "自定义";
}

async function openLinkedStory(key) {
  if (!key) return;
  const story = await openStory(key);
  if (!story) {
    showToast({
      tone: "error",
      title: "无法打开剧情通讯",
      text: storyState.detailError || "剧情通讯不存在或尚未解锁。",
    });
    return;
  }
  router.goToRoute("/communication");
}

onMounted(() => {
  load({ force: true });
});

// 窗口已存在时再次聚焦 / 从通知跳入，刷新一次已达成里程碑。
watch(
  () => router.currentRoute.name,
  (name, previousName) => {
    if (name === "milestone" && previousName !== "milestone") {
      refresh();
    }
  },
);
</script>

<template>
  <section class="page-shell">
    <header class="page-shell__head">
      <div class="page-shell__title">
        <p class="page-shell__eyebrow">档案管理</p>
        <h1>里程碑</h1>
      </div>
      <button
        type="button"
        class="ghost-button"
        :disabled="milestoneState.loading"
        @click="refresh()"
      >
        {{ milestoneState.loading ? "刷新中…" : "刷新" }}
      </button>
    </header>

    <div class="page-shell__body">
      <div class="panel-card panel-card--wide">
        <div class="panel-card__header">
          <p class="panel-card__label">本队已达成的里程碑</p>
          <strong>{{ items.length }} 项</strong>
        </div>

        <div
          v-if="milestoneState.loading && !items.length"
          class="milestone-state"
        >
          正在加载里程碑…
        </div>

        <div
          v-else-if="milestoneState.error && !items.length"
          class="milestone-state milestone-state--error"
        >
          <StatusMessage :message="milestoneState.error" tone="error" />
          <button type="button" class="ghost-button" @click="refresh()">
            重试
          </button>
        </div>

        <div
          v-else-if="milestoneState.loaded && !items.length"
          class="milestone-state"
        >
          <p v-if="milestoneState.teamId === null">
            加入队伍后可查看本队已达成的里程碑。
          </p>
          <p v-else>本队尚未达成任何里程碑。</p>
        </div>

        <template v-else>
          <p v-if="milestoneState.error" class="milestone-error">
            {{ milestoneState.error }}
          </p>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>里程碑</th>
                  <th>所属题目</th>
                  <th>奖励</th>
                  <th>关联通讯</th>
                  <th>达成时间</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="item in items" :key="item.key">
                  <td>
                    <div class="milestone-main">
                      <strong>{{ item.title }}</strong>
                      <span
                        class="milestone-kind"
                        :class="`milestone-kind--${item.kind}`"
                      >
                        {{ kindLabel(item.kind) }}
                      </span>
                    </div>
                    <p v-if="item.summary" class="milestone-summary">
                      {{ item.summary }}
                    </p>
                  </td>
                  <td>
                    <template v-if="item.puzzleKey">
                      <div class="milestone-puzzle">
                        {{ puzzleLabel(item.puzzleKey) }}
                      </div>
                      <code
                        v-if="puzzleLabel(item.puzzleKey) !== item.puzzleKey"
                        class="milestone-key"
                      >
                        {{ item.puzzleKey }}
                      </code>
                    </template>
                    <span v-else class="milestone-empty">—</span>
                  </td>
                  <td>
                    <span v-if="item.tipsReward > 0" class="progress-pill">
                      +{{ item.tipsReward }} Tips
                    </span>
                    <span v-else class="milestone-empty">—</span>
                  </td>
                  <td>
                    <button
                      v-if="item.storyKey"
                      type="button"
                      class="story-link"
                      @click="openLinkedStory(item.storyKey)"
                    >
                      查看通讯
                    </button>
                    <span v-else class="milestone-empty">—</span>
                  </td>
                  <td class="milestone-time">{{ formatTime(item.hitAt) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.page-shell {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-height: 100%;
}

.page-shell__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
}

.page-shell__title {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.page-shell__title h1 {
  margin: 0;
  font-size: 28px;
}

.page-shell__eyebrow {
  margin: 0;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.page-shell__body {
  display: flex;
  justify-content: center;
}

.panel-card {
  width: min(1180px, 100%);
  padding: 20px 18px 18px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.12);
}

.panel-card--wide {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.panel-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.panel-card__label {
  margin: 0;
  font-size: 11px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.panel-card__header strong {
  color: var(--text-strong);
  font-size: 14px;
}

.table-wrap {
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  min-width: 720px;
}

th,
td {
  padding: 14px 12px;
  border-bottom: 1px solid var(--border);
  text-align: left;
  vertical-align: top;
  color: var(--text);
}

th {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-dim);
}

tbody tr:last-child td {
  border-bottom: none;
}

.folder-name {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-weight: 600;
}

.folder-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(99, 161, 255, 0.9), rgba(139, 92, 246, 0.9));
  box-shadow: 0 0 0 3px rgba(99, 161, 255, 0.18);
}

.progress-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 58px;
  padding: 6px 10px;
  border: 1px solid color-mix(in srgb, var(--accent) 32%, transparent);
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 700;
  white-space: nowrap;
}

.ghost-button {
  border: 1px solid var(--border);
  border-radius: 10px;
  background: transparent;
  color: var(--text);
  padding: 9px 14px;
  cursor: pointer;
}

.ghost-button:disabled {
  opacity: 0.55;
  cursor: default;
}

.milestone-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 32px 16px;
  font-size: 13px;
  line-height: 1.6;
  color: var(--text-dim);
  text-align: center;
}

.milestone-state p {
  margin: 0;
}

.milestone-state--error {
  align-items: center;
}

.milestone-error {
  margin: 0;
  font-size: 12px;
  color: var(--danger);
}

.milestone-main {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.milestone-main strong {
  color: var(--text-strong);
  font-size: 14px;
}

.milestone-kind {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: var(--accent-soft);
  color: var(--accent);
}

.milestone-kind--custom {
  background: color-mix(in srgb, #d99a2b 16%, transparent);
  color: #c98c1c;
}

.milestone-summary {
  margin: 6px 0 0;
  max-width: 340px;
  font-size: 12px;
  line-height: 1.55;
  color: var(--text-dim);
}

.milestone-puzzle {
  font-size: 13px;
  line-height: 1.5;
}

.milestone-key {
  display: inline-block;
  margin-top: 4px;
  font-size: 11px;
  color: var(--text-dim);
}

.milestone-empty {
  color: var(--text-dim);
}

.milestone-time {
  white-space: nowrap;
  font-size: 12px;
  color: var(--text-dim);
}

.story-link {
  border: 1px solid color-mix(in srgb, var(--accent) 45%, var(--border));
  border-radius: 8px;
  background: var(--accent-soft);
  color: var(--accent);
  padding: 6px 10px;
  font-size: 12px;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: filter 0.14s ease;
}

.story-link:hover {
  filter: brightness(1.08);
}
</style>
