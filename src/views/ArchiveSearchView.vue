<script setup>
// 档案搜索视图组件：对接 GET /api/archive/:id（登录后按档案编号查询）。
import { computed, onUnmounted, ref } from "vue";
import { archiveApi } from "@/api/archive";
import {
  ARCHIVE_ID_MAX,
  ARCHIVE_ID_MIN,
  normalizeArchiveId,
} from "@/utils/archiveId";
import { extractErrorMessage } from "@/utils/errors";

// 稀有度展示文案与色调：后端只在 payload.rarity 给 N / R / SR / SSR。
const RARITY_LABELS = {
  N: "普通",
  R: "稀有",
  SR: "精英",
  SSR: "传说",
};
const RARITY_TONES = {
  N: "n",
  R: "r",
  SR: "sr",
  SSR: "ssr",
};

const query = ref("");
const loading = ref(false);
const errorMessage = ref("");
const record = ref(null);

// 结果打字机效果：正文与底部相关信息逐字揭示，模拟命令行输入（标题单独做乱码解码）。
const typedCount = ref(0);
let typingTimer = null;

// 标题乱码解码效果：搜索成功后标题先以乱码滚动，再逐步解码为真实标题。
const SCRAMBLE_CHARS = "█▓▒░▚▞▙▟◢◣◤◥※〇◇◆□■△▲";
const titleText = ref("");
let titleScrambleTimer = null;

// 系统开启「减弱动态效果」时跳过逐字动画，直接展示全文。
const REDUCED_MOTION =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function randomScrambleChar() {
  return SCRAMBLE_CHARS[Math.floor(Math.random() * SCRAMBLE_CHARS.length)];
}

// 停止正在进行的打字动画（重复搜索 / 组件卸载时调用）。
function stopTyping() {
  if (typingTimer !== null) {
    window.clearInterval(typingTimer);
    typingTimer = null;
  }
}

// 停止标题乱码动画。
function stopTitleScramble() {
  if (titleScrambleTimer !== null) {
    window.clearInterval(titleScrambleTimer);
    titleScrambleTimer = null;
  }
}

// 标题乱码解码：先整段乱码，再自左向右逐步「定格」成真实标题。
function scrambleTitle(finalText) {
  stopTitleScramble();
  const target = String(finalText ?? "");
  if (!target || REDUCED_MOTION) {
    titleText.value = target;
    return;
  }

  // 每个字符的定稿进度（从左到右 + 随机抖动），形成解码波。
  const revealAt = target.split("").map(
    (_, index) =>
      (index / Math.max(1, target.length)) * 0.55 + Math.random() * 0.45,
  );

  const durationMs = 900;
  const intervalMs = 45;
  const startedAt = performance.now();
  titleText.value = target
    .split("")
    .map(() => randomScrambleChar())
    .join("");

  titleScrambleTimer = window.setInterval(() => {
    const progress = Math.min(1, (performance.now() - startedAt) / durationMs);
    let output = "";
    for (let i = 0; i < target.length; i += 1) {
      output += progress >= revealAt[i] ? target[i] : randomScrambleChar();
    }
    titleText.value = output;

    if (progress >= 1) {
      titleText.value = target;
      stopTitleScramble();
    }
  }, intervalMs);
}

// 开始逐字揭示；节奏自适应：短内容稍慢，长内容整体控制在 7 秒内。
function startTyping() {
  stopTyping();
  const total = totalTextLength.value;
  if (!total) {
    typedCount.value = 0;
    return;
  }

  if (REDUCED_MOTION) {
    typedCount.value = total;
    return;
  }

  typedCount.value = 0;
  const intervalMs = Math.max(12, Math.min(30, Math.floor(7000 / total)));

  typingTimer = window.setInterval(() => {
    typedCount.value += 1;
    if (typedCount.value >= total) {
      stopTyping();
    }
  }, intervalMs);
}

onUnmounted(() => {
  stopTyping();
  stopTitleScramble();
});

const rarityLabel = computed(
  () =>
    RARITY_LABELS[record.value?.payload?.rarity] ??
    record.value?.payload?.rarity ??
    "",
);
const rarityTone = computed(
  () => RARITY_TONES[record.value?.payload?.rarity] ?? "",
);
const chapterText = computed(() => {
  const chapter = record.value?.payload?.chapter;
  return Number.isFinite(chapter) ? `第 ${chapter} 章` : "";
});
const updatedAtText = computed(() => {
  const value = record.value?.updatedAt;
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("zh-CN", { hour12: false });
});

// 相关信息各字段的展示顺序与键名。
const META_KEYS = ["id", "player", "chapter", "source", "updated"];

// 需要逐字揭示的文本段（按展示顺序；空段过滤）。
const resultSegments = computed(() => {
  const r = record.value;
  if (!r) return [];

  return [
    { key: "body", text: r.payload?.body ?? "" },
    { key: "id", text: `编号：${r.id}` },
    { key: "player", text: r.playerRef ? `关联玩家：${r.playerRef}` : "" },
    { key: "chapter", text: chapterText.value ? `章节：${chapterText.value}` : "" },
    { key: "source", text: r.payload?.source ? `来源：${r.payload.source}` : "" },
    { key: "updated", text: updatedAtText.value ? `更新时间：${updatedAtText.value}` : "" },
  ].filter((segment) => segment.text.length > 0);
});

// 整块结果的总字符数，用于判定是否打完与计算节奏。
const totalTextLength = computed(() =>
  resultSegments.value.reduce((sum, segment) => sum + segment.text.length, 0),
);

// 每段当前应展示的文字（按全局 typedCount 切分）。
const typedSegments = computed(() => {
  let cursor = typedCount.value;
  return resultSegments.value.map((segment) => {
    const shown = Math.max(0, Math.min(segment.text.length, cursor));
    cursor -= segment.text.length;
    return { ...segment, visible: segment.text.slice(0, shown) };
  });
});

// 光标所在段：尚未打完时，落在第一个未完全展示的段上。
const activeSegmentKey = computed(() => {
  if (typedCount.value >= totalTextLength.value) return null;
  return (
    typedSegments.value.find(
      (segment) => segment.visible.length < segment.text.length,
    )?.key ?? null
  );
});

const bodySegment = computed(
  () => typedSegments.value.find((segment) => segment.key === "body") ?? null,
);
const metaSegments = computed(() =>
  typedSegments.value.filter((segment) => META_KEYS.includes(segment.key)),
);

async function search() {
  const id = normalizeArchiveId(query.value);
  record.value = null;
  errorMessage.value = "";
  stopTyping();
  typedCount.value = 0;
  stopTitleScramble();
  titleText.value = "";

  if (id === null) {
    errorMessage.value = `请输入 ${ARCHIVE_ID_MIN}～${ARCHIVE_ID_MAX} 之间的档案编号。`;
    return;
  }

  loading.value = true;
  try {
    const response = await archiveApi.getArchive(id);
    record.value = response?.data?.archive ?? null;
    if (!record.value) {
      errorMessage.value = "未找到该档案记录。";
    }
  } catch (error) {
    errorMessage.value = extractErrorMessage(error, "档案检索失败，请稍后再试。");
  } finally {
    loading.value = false;
  }

  if (record.value) {
    scrambleTitle(record.value.name);
    startTyping();
  }
}

function handleSubmit(event) {
  event.preventDefault();
  search();
}
</script>

<template>
  <section class="page-shell">
    <header class="page-shell__head">
      <div class="page-shell__title">
        <p class="page-shell__eyebrow">档案检索</p>
        <h1>数据库搜索</h1>
      </div>
    </header>

    <div class="page-shell__body">
      <div class="panel-card panel-card--wide">
        <form class="search-form" @submit="handleSubmit">
          <label class="search-field">
            <span>档案 ID</span>
            <div class="search-input-wrap">
              <input
                v-model="query"
                type="text"
                inputmode="numeric"
                placeholder="例如：100000001"
                autocomplete="off"
                :disabled="loading"
              />
              <button class="primary-button" type="submit" :disabled="loading">
                {{ loading ? "检索中…" : "搜索" }}
              </button>
            </div>
          </label>
        </form>

        <div v-if="loading" class="empty-state">
          <p>正在检索档案…</p>
        </div>

        <div v-else-if="record" class="result-block">
          <div class="result-block__head">
            <h2>{{ titleText }}</h2>
            <span
              v-if="rarityLabel"
              :class="['tag', rarityTone ? `tag--${rarityTone}` : '']"
            >
              {{ rarityLabel }}
            </span>
          </div>
          <p class="archive-body">
            {{ bodySegment?.visible }}<span
              v-if="activeSegmentKey === 'body'"
              class="typing-cursor"
              aria-hidden="true"
            ></span>
          </p>
          <div class="meta-row">
            <template v-for="segment in metaSegments" :key="segment.key">
              <span v-if="segment.visible || activeSegmentKey === segment.key">
                {{ segment.visible }}<span
                  v-if="activeSegmentKey === segment.key"
                  class="typing-cursor"
                  aria-hidden="true"
                ></span>
              </span>
            </template>
          </div>
        </div>

        <div v-else-if="errorMessage" class="empty-state empty-state--error">
          <p>{{ errorMessage }}</p>
        </div>

        <div v-else class="empty-state empty-state--hint">
          <p>输入档案编号后即可查询对应文件。</p>
          <small>
            当前可检索范围：{{ ARCHIVE_ID_MIN }} ～ {{ ARCHIVE_ID_MAX }}
          </small>
        </div>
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
  width: min(980px, 100%);
  padding: 20px 18px 18px;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.12);
}

.panel-card--wide {
  display: flex;
  flex-direction: column;
  gap: 18px;
  animation: archive-search-rise 0.5s cubic-bezier(0.22, 0.61, 0.36, 1) 0.06s
    backwards;
}

.search-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.search-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-dim);
}

.search-input-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-input-wrap input {
  flex: 1;
  min-height: 46px;
  padding: 0 14px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.02);
  color: var(--text);
  font-size: 15px;
}

.primary-button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 46px;
  min-height: 36px;
  padding: 8px 12px;
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  font-weight: 600;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.02);
  color: var(--text);
  transition:
    filter 0.2s ease,
    opacity 0.2s ease,
    border-color 0.2s ease;
}

.primary-button:disabled {
  opacity: 0.7;
  cursor: wait;
}

.result-block {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.02);
}

.result-block__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.tag {
  display: inline-flex;
  align-items: center;
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(113, 187, 255, 0.12);
  color: #a7d9ff;
  font-size: 11px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.tag--n {
  background: rgba(170, 178, 190, 0.14);
  color: #b8bfc8;
}

.tag--r {
  background: rgba(113, 187, 255, 0.12);
  color: #a7d9ff;
}

.tag--sr {
  background: rgba(178, 126, 255, 0.14);
  color: #c8a7ff;
}

.tag--ssr {
  background: rgba(255, 196, 104, 0.16);
  color: #ffd59a;
}

.result-block h2 {
  margin: 0;
  font-size: 22px;
}

.archive-body {
  margin: 0;
  color: var(--text-dim);
  line-height: 1.8;
  white-space: pre-wrap;
  word-break: break-word;
}

.typing-cursor {
  display: inline-block;
  width: 2px;
  height: 1em;
  margin-left: 2px;
  vertical-align: -0.18em;
  background: var(--accent);
  animation: typing-cursor-blink 0.9s steps(2, start) infinite;
}

@keyframes typing-cursor-blink {
  0%,
  49% {
    opacity: 1;
  }

  50%,
  100% {
    opacity: 0;
  }
}

.meta-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  font-size: 12px;
  color: var(--text-dim);
}

.empty-state {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 24px;
  border: 1px dashed var(--border);
  border-radius: 14px;
  color: var(--text-dim);
}

.empty-state p,
.empty-state small {
  margin: 0;
}

.empty-state--hint {
  padding: 22px 18px;
}

.empty-state--error {
  border-color: var(--danger);
}

.empty-state--error p {
  color: var(--danger);
}

/* ---------- 入场动效：整个搜索卡片自下向上浮现 ---------- */
@keyframes archive-search-rise {
  from {
    opacity: 0;
    transform: translateY(16px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .panel-card--wide {
    animation: none;
  }

  .typing-cursor {
    animation: none;
  }
}
</style>
