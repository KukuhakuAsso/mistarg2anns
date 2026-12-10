// 档案编号规则：GET /api/archive/:id 的 id 为 100000001～100026000 的整数。
export const ARCHIVE_ID_MIN = 100000001;
export const ARCHIVE_ID_MAX = 100026000;

// 把用户输入归一化成合法档案 id：合法返回整数，否则返回 null。
// 只接受纯数字（不允许空格、正负号、小数点），并落在 [MIN, MAX] 闭区间内。
export function normalizeArchiveId(input) {
  const raw = String(input ?? "").trim();
  if (!/^\d+$/.test(raw)) return null;

  const id = Number(raw);
  if (!Number.isSafeInteger(id)) return null;
  if (id < ARCHIVE_ID_MIN || id > ARCHIVE_ID_MAX) return null;

  return id;
}

export default normalizeArchiveId;
