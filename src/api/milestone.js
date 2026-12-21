import request from "@/api/request";

/**
 * @file 里程碑状态接口（api-15-milestones.md）。
 *
 * 只返回本队已经达成的里程碑（不含未达成定义与 keywords）；无队伍也返回 200。
 */

/**
 * 本队已达成的里程碑条目。
 * @typedef {Object} MilestoneStatusItem
 * @property {string} key 里程碑 key
 * @property {string} title 里程碑标题
 * @property {"set"|"custom"} kind 判定方式：题目绑定 / 自定义
 * @property {string|null} puzzleKey 所属题目 key；`custom` 为 `null`
 * @property {number} tipsReward 该里程碑配置的 tips 奖励
 * @property {string|null} summary 消息简介
 * @property {string|null} storyKey 绑定的剧情通讯 key；未绑定为 `null`
 * @property {boolean} achieved 恒为 `true`
 * @property {string} hitAt 达成时间（ISO 8601）
 */

/**
 * `GET /api/milestones/status` 的 `data`。
 * @typedef {Object} MilestonesStatusData
 * @property {number|null} teamId 当前队伍 id；无队伍为 `null`
 * @property {MilestoneStatusItem[]} items 按 `hitAt` 倒序、其次 `key` 升序
 */

export const milestoneApi = {
  /**
   * 获取本队已达成的里程碑。
   *
   * - 接口：`GET /api/milestones/status`
   * - 鉴权：需要访问令牌
   * - 文档：api-15-milestones.md
   *
   * @param {Object} [query]
   * @param {string} [query.puzzleKey] 只看这道题的已达成里程碑（题目 key；trim 后 ≤ 64 字符）
   * @returns {Promise<{ ok: boolean, data: MilestonesStatusData, req_id: string }>}
   * @throws {ApiError}
   *   - 400 `E_VALIDATION`：`puzzle_key` 超过 64 字符
   *   - 401 `E_AUTH`：未登录或令牌失效
   */
  getStatus: ({ puzzleKey } = {}) =>
    request("/milestones/status", {
      method: "GET",
      useAuth: true,
      params: { puzzle_key: puzzleKey },
    }),
};

export default milestoneApi;
