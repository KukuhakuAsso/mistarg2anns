import request from "@/api/request";

/**
 * @file 剧情通讯接口（api-14-story.md）。
 *
 * 解锁为队伍级、永久有效；打开详情成功即把当前账号标记为已读。
 */

/**
 * 剧情的单条消息。
 * @typedef {Object} StoryMessage
 * @property {number} seq 消息顺序，从 0 开始
 * @property {string} speaker 角色 / 发件人显示名
 * @property {string} content 消息正文（纯文本）
 */

/**
 * 已解锁剧情通讯摘要（列表项，不含消息正文）。
 * @typedef {Object} StoryListItem
 * @property {string} key 通讯 key
 * @property {string} title 通讯标题
 * @property {string} unlockedAt 本队解锁时间（ISO 8601）
 * @property {string|null} milestoneKey 触发解锁的里程碑 key
 * @property {string|null} summary 触发解锁的里程碑简介
 * @property {number} messageCount 消息条数
 * @property {boolean} unread 当前账号在本队下是否未读
 */

/**
 * 已解锁剧情通讯列表。
 * @typedef {Object} StoriesData
 * @property {number|null} teamId 当前队伍 id；无队伍为 `null`
 * @property {StoryListItem[]} items 按解锁时间倒序
 */

/**
 * 已解锁剧情通讯详情。
 * @typedef {Object} StoryDetail
 * @property {string} key 通讯 key
 * @property {string} title 通讯标题
 * @property {string} unlockedAt 本队解锁时间（ISO 8601）
 * @property {string|null} milestoneKey 触发解锁的里程碑 key
 * @property {string|null} summary 触发解锁的里程碑简介
 * @property {StoryMessage[]} messages 消息全文，按 `seq` 升序
 */

export const storyApi = {
  /**
   * 读取本队已解锁的剧情通讯列表。
   *
   * - 接口：`GET /api/stories`
   * - 鉴权：需要访问令牌
   * - 文档：api-14-story.md §玩家端
   *
   * 无队伍时返回 `{ teamId: null, items: [] }`，不是错误。
   *
   * @returns {Promise<{ ok: boolean, data: StoriesData, req_id: string }>}
   * @throws {ApiError}
   *   - 401 `E_AUTH`：未登录或令牌失效
   */
  getStories: () =>
    request("/stories", {
      method: "GET",
      useAuth: true,
    }),

  /**
   * 读取本队某条已解锁剧情通讯的详情。
   *
   * - 接口：`GET /api/stories/:key`
   * - 鉴权：需要访问令牌
   * - 文档：api-14-story.md §玩家端
   *
   * 成功返回即当前账号已读；未解锁 / 不存在 / 无队伍均返回 `404 E_NOT_FOUND`。
   *
   * @param {string} key 通讯 key
   * @returns {Promise<{ ok: boolean, data: { story: StoryDetail }, req_id: string }>}
   * @throws {ApiError}
   *   - 401 `E_AUTH`：未登录或令牌失效
   *   - 404 `E_NOT_FOUND`：剧情通讯不存在
   */
  getStory: (key) =>
    request(`/stories/${encodeURIComponent(String(key ?? ""))}`, {
      method: "GET",
      useAuth: true,
    }),
};

export default storyApi;
