// 比赛倒计时的纯计算工具：时间解析、服务器时钟偏移与剩余时间拆段。

// 把接口返回的时间（ISO 字符串或毫秒时间戳）解析成毫秒；非法值返回 null。
export function parseTimeMs(value) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  const text = String(value ?? "").trim();
  if (!text) return null;

  const ms = Date.parse(text);
  return Number.isFinite(ms) ? ms : null;
}

// 用服务器时间校准本地时钟：返回值应加到 Date.now() 上才是「服务器当前时间」。
export function computeClockOffsetMs(serverNow, localNow = Date.now()) {
  const serverMs = parseTimeMs(serverNow);
  if (serverMs === null || !Number.isFinite(localNow)) return 0;
  return serverMs - localNow;
}

// 根据接口字段与本地时钟判断是否已开赛：服务端标记已开赛时直接生效，
// 否则用校准后的服务器时间与开赛时间比较。
export function resolveContestStarted(
  { startAtMs = null, serverStarted = false, clockOffsetMs = 0 } = {},
  localNow = Date.now(),
) {
  if (serverStarted) return true;
  if (startAtMs === null || !Number.isFinite(startAtMs)) return false;
  return localNow + clockOffsetMs >= startAtMs;
}

// 剩余毫秒数：已开赛返回 0；没有开赛时间返回 null（视为待公布）。
export function resolveRemainingMs(
  { startAtMs = null, serverStarted = false, clockOffsetMs = 0 } = {},
  localNow = Date.now(),
) {
  if (resolveContestStarted({ startAtMs, serverStarted, clockOffsetMs }, localNow)) {
    return 0;
  }
  if (startAtMs === null || !Number.isFinite(startAtMs)) return null;
  return Math.max(0, startAtMs - (localNow + clockOffsetMs));
}

// 把剩余毫秒数拆成天 / 时 / 分 / 秒；不足一秒按一秒计，避免剩余 0.2 秒时提前显示 0。
export function splitCountdown(remainingMs) {
  const safeMs = Math.max(0, Number(remainingMs) || 0);
  const totalSeconds = Math.max(0, Math.ceil(safeMs / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { totalSeconds, days, hours, minutes, seconds };
}

// 倒计时数字补零成两位。
export function padCountdownPart(value) {
  return String(Math.max(0, Number(value) || 0)).padStart(2, "0");
}
