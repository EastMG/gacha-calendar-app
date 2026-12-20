/**
 * 数据新鲜度判定测试。
 *
 * 这些用例对应 2026-12 的真实事故：数据 60 天没更新，界面却看起来一切正常。
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { STALE_AFTER_MS, staleDays } from "../src/freshness.ts";

const HOUR = 3_600_000;
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 20, 6, 0, 0);

describe("staleDays", () => {
  it("24 小时以内算新鲜", () => {
    assert.equal(staleDays(NOW - 1 * HOUR, NOW), 0);
    assert.equal(staleDays(NOW - 23 * HOUR, NOW), 0);
    assert.equal(staleDays(NOW, NOW), 0);
  });

  it("刚好超过阈值算过期 1 天", () => {
    assert.equal(staleDays(NOW - 25 * HOUR, NOW), 1);
    assert.equal(staleDays(NOW - STALE_AFTER_MS - 1_000, NOW), 1);
  });

  it("60 天前的数据报 60 天（对应 GitHub 停用工作流那次事故）", () => {
    assert.equal(staleDays(NOW - 60 * DAY, NOW), 60);
  });

  it("空值 / 非法值不误报", () => {
    assert.equal(staleDays(null, NOW), 0);
    assert.equal(staleDays(undefined, NOW), 0);
    assert.equal(staleDays(Number.NaN, NOW), 0);
  });

  it("时间戳在未来（时钟偏差）不报过期", () => {
    assert.equal(staleDays(NOW + 1 * DAY, NOW), 0);
  });

  it("阈值可调：过期 2 小时在 1 天阈值下也算过期（至少返回 1）", () => {
    assert.equal(staleDays(NOW - 2 * HOUR, NOW, 1 * HOUR), 1);
    assert.equal(staleDays(NOW - 2 * DAY, NOW, 1 * DAY), 2);
  });
});
