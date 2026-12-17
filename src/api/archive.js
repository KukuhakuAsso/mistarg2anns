import request from "@/api/request";

/**
 * @file 档案接口（api-1-api-list.md「游戏与档案」）。
 *
 * `GET /api/archive/:id` 需要登录（`useAuth: true`），成功返回统一信封
 * `{ ok: true, data: { archive }, req_id }`，失败时 `request` 抛出 {@link ApiError}。
 *
 */

/**
 * 档案正文（`payload`）。
 * @typedef {Object} ArchivePayload
 * @property {string} body 档案正文（长文本，纯文本展示）
 * @property {boolean} test 是否为测试/种子数据
 * @property {string} rarity 稀有度（`N` / `R` / `SR` / `SSR`）
 * @property {string} source 来源标记
 * @property {number} chapter 章节序号
 */

/**
 * 档案详情（`data.archive`）。
 * @typedef {Object} ArchiveDetail
 * @property {number} id 档案编号（100000001～100026000）
 * @property {string} name 档案名称
 * @property {string} playerRef 关联玩家编号
 * @property {ArchivePayload} payload 档案正文
 * @property {string} updatedAt 更新时间（ISO 8601）
 */

/**
 * `request` 抛出的接口错误。
 * @typedef {Error & { status: number, code: string, reasonCode: string, payload: Object }} ApiError
 */

export const archiveApi = {
  /**
   * 查询档案详情。
   *
   * - 接口：`GET /api/archive/:id`
   * - 鉴权：需要访问令牌
   *
   * @param {number} archiveId 档案编号（100000001～100026000）
   * @returns {Promise<{ ok: boolean, data: { archive: ArchiveDetail }, req_id: string }>}
   * @throws {ApiError}
   *   - 401 `E_AUTH`：未登录或令牌失效
   *   - 404 `E_NOT_FOUND`：档案不存在
   */
  getArchive: (archiveId) =>
    request(`/archive/${archiveId}`, {
      method: "GET",
      useAuth: true,
    }),
};

export default archiveApi;
