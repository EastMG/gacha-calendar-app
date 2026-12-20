/**
 * 数据新鲜度判定。
 *
 * 背景（2026-12-20）：GitHub 在仓库 60 天无活动后自动停用了定时工作流；
 * 更早之前，上游源站变化让抓取跌破阈值，脚本静默保留了旧快照。
 * 结果是**界面看起来正常、数据却停在 60 天前** —— 顶栏只有一行小字"更新于 X 天前"。
 *
 * 这里把"数据是否太旧"变成一个可测试的判定，界面据此显示醒目提示，
 * 避免"静默变旧"再次发生。
 */

/** 超过这个时长就认为数据过期（定时抓取是每 6 小时一次，24 小时足够宽松） */
export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

const DAY_MS = 86_400_000;

/**
 * 数据过期天数。
 * @returns 0 = 新鲜；>0 = 已过期 N 天（向下取整）
 */
export function staleDays(
  refreshedAt: number | null | undefined,
  nowMs: number,
  thresholdMs: number = STALE_AFTER_MS
): number {
  if (refreshedAt === null || refreshedAt === undefined || !Number.isFinite(refreshedAt)) return 0;
  const age = nowMs - refreshedAt;
  if (age <= thresholdMs) return 0;
  // 已过期就至少返回 1，不能因"不足整天"和新鲜混淆（自定义阈值小于 24h 时）
  return Math.max(1, Math.floor(age / DAY_MS));
}
