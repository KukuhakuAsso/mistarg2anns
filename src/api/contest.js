import request from "@/api/request";

/**
 * @file 比赛状态接口（`GET /api/contest/status`）。
 *
 * - 公开只读接口，不需要登录；`request` 默认不带访问令牌。
 * - 成功返回统一信封 `{ ok: true, data, req_id }`，失败时 `request` 抛出 {@link ApiError}。
 */

/**
 * `GET /api/contest/status` 的 `data`。
 * @typedef {Object} ContestStatus
 * @property {string|null} startAt 当前生效的官方开赛时间（ISO 8601，UTC）
 * @property {string} serverNow 服务器当前时间（ISO 8601，UTC）
 * @property {boolean} started 是否已开赛
 */

/**
 * `request` 抛出的接口错误。
 * @typedef {Error & { status: number, code: string, reasonCode: string, payload: Object }} ApiError
 */

export const contestApi = {
  /**
   * 获取比赛开赛状态（供倒计时与操作状态判定使用）。
   *
   * - 接口：`GET /api/contest/status`
   * - 鉴权：无（公开只读）
   *
   * @returns {Promise<{ ok: boolean, data: ContestStatus, req_id: string }>}
   * @throws {ApiError}
   *   - 非 2xx：按服务端返回的错误体抛出
   */
  getStatus: () =>
    request("/contest/status", {
      method: "GET",
      skipRefresh: true,
    }),
};

export default contestApi;
