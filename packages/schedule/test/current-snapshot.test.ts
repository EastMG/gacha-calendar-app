/**
 * 对**当前 PWA 快照**（`apps/preview/data/latest.json`）的解析覆盖测试。
 *
 * 用途：core 0.15.4 把游戏从 28 扩到 66 后，新数据里出现了旧基线没覆盖过的写法
 * （跨年窗口、带年份、日文原始串……）。`fixtures/sample-result.json` 保留为 10 月的
 * 历史回归基线，这份测试则盯住"现在线上用的这份数据能不能被正确解析"。
 *
 * 快照会随抓取更新；门槛写得偏松，但「解析失败 = 挂」是硬的。
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { formatWindow, gameTz, parseWindow, toEvents, type ResultLike } from "../src/index.ts";

const SNAPSHOT = fileURLToPath(new URL("../../../apps/preview/data/latest.json", import.meta.url));
const result = JSON.parse(readFileSync(SNAPSHOT, "utf8")) as ResultLike & { refreshedAt: number };
const NOW = result.refreshedAt;
const metas = Object.entries(result.games ?? {}).map(([id, rec]) => ({ id, name: rec.name ?? id }));

describe("当前快照（apps/preview/data/latest.json）", () => {
  it("每一条日期展示串都能解析，且按源站时区还原后逐字符一致", () => {
    const failures: string[] = [];
    let checked = 0;
    for (const [gameId, rec] of Object.entries(result.games ?? {})) {
      const tzMin = gameTz(gameId);
      for (const field of ["bannerDates", "eventDates"] as const) {
        const text = rec[field];
        if (!text) continue;
        checked++;
        const w = parseWindow(text, tzMin, NOW);
        if (!w) {
          failures.push(`${gameId}.${field} 解析失败: ${JSON.stringify(text)}`);
          continue;
        }
        const withYear = /\d{4}-\d{2}-\d{2}/.test(text);
        const got = formatWindow(w, tzMin, withYear);
        if (got !== text) failures.push(`${gameId}.${field}: ${JSON.stringify(text)} → ${JSON.stringify(got)}`);
      }
    }
    assert.deepEqual(failures, []);
    assert.ok(checked >= 50, `当前快照只有 ${checked} 条日期，似乎数据退化了`);
  });

  it("快照里的游戏都在 GAME_TZ 里（新游戏漏配会让时间偏 8–9 小时）", async () => {
    const { GAME_TZ } = await import("../src/timezone.ts");
    const missing = Object.keys(result.games ?? {}).filter((id) => GAME_TZ[id] === undefined);
    assert.deepEqual(missing, []);
  });

  it("事件展开：id 唯一、时间不倒挂、数量合理", () => {
    const events = toEvents(result, metas, NOW);
    const ids = new Set(events.map((e) => e.id));
    assert.equal(ids.size, events.length, "事件 id 有重复");
    assert.equal(events.filter((e) => e.endAt < e.startAt).length, 0);
    assert.ok(events.length >= 100, `事件数只有 ${events.length}`);
    assert.ok(events.some((e) => e.origin === "detail"), "明细展开为 0，Hover 解析可能退化");
  });

  it("跨年窗口的结束时间落在开始之后（core 0.15.4 的数据里有这类）", () => {
    // 例：genshin 的 "12-16 06:00 ~ 01-05 17:59"（当年 12 月 → 次年 1 月）
    const genshin = result.games?.["genshin"];
    if (genshin?.bannerDates) {
      const w = parseWindow(genshin.bannerDates, gameTz("genshin"), NOW);
      assert.ok(w, "genshin 日期解析失败");
      assert.ok(w!.endAt > w!.startAt, "跨年窗口的 endAt 应大于 startAt");
    }
  });
});
