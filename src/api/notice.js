import request from "@/api/request";

/**
 * @file 通知轮询接口（api-16-notices.md）。
 *
 * 只读增量轮询：承接新达成里程碑与新解锁剧情两类提醒，不包含公告。
 * 首次不传 `since` 只采基线（`items` 恒为空），后续原样回传上一次响应的 `cursor`。
 */

/**
 * 里程碑达成通知条目（`type: "milestone"`）。
 * @typedef {Object} MilestoneNotice
 * @property {"milestone"} type 恒为 `milestone`
 * @property {string} key 里程碑 key
 * @property {string} title 里程碑标题
 * @property {"set"|"custom"} kind 判定方式：题目绑定 / 自定义
 * @property {number} tipsReward 该里程碑配置的 tips 奖励
 * @property {string|null} storyKey 绑定的剧情通讯 key
 * @property {string|null} summary 消息简介
 * @property {string|null} puzzleKey 所属题目 key；`custom` 为 `null`
 * @property {string} hitAt 达成时间（ISO 8601）
 */

/**
 * 新剧情解锁通知条目（`type: "story"`）。
 * @typedef {Object} StoryNotice
 * @property {"story"} type 恒为 `story`
 * @property {string} key 剧情通讯 key
 * @property {string} title 剧情通讯标题
 * @property {string|null} summary 触发解锁的里程碑简介
 * @property {string} unlockedAt 本队解锁时间（ISO 8601）
 * @property {string|null} milestoneKey 触发解锁的里程碑 key
 */

/**
 * `GET /api/notices` 的 `data`。
 * @typedef {Object} NoticesData
 * @property {(MilestoneNotice|StoryNotice)[]} items 游标之后的新事件，按发生时间升序
 * @property {string} cursor 不透明游标，原样回传下一次的 `since`
 * @property {boolean} hasMore 是否还有未返回的事件（可立即带新 cursor 继续拉取）
 */

/**
 * `request` 抛出的接口错误。
 * @typedef {Error & { status: number, code: string, reasonCode: string, payload: Object }} ApiError
 */

export const noticeApi = {
  /**
   * 拉取里程碑 / 新剧情通知（增量轮询）。
   *
   * - 接口：`GET /api/notices`
   * - 鉴权：需要访问令牌；不要求取题门禁、队伍确认参赛或比赛已开始
   * - 文档：api-16-notices.md
   *
   * @param {Object} [query]
   * @param {string} [query.since] 上一次响应的 `cursor`；不传表示首轮采基线
   * @param {number} [query.limit] 1–50，默认 20
   * @returns {Promise<{ ok: boolean, data: NoticesData, req_id: string }>}
   * @throws {ApiError}
   *   - 400 `E_VALIDATION`：`since` 游标非法 / `limit` 越界
   *   - 401 `E_AUTH`：未登录或令牌失效
   */
  getNotices: ({ since, limit } = {}) =>
    request("/notices", {
      method: "GET",
      params: { since, limit },
      useAuth: true,
    }),
};

export default noticeApi;
