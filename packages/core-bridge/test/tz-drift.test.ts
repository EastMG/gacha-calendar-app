/**
 * `GAME_TZ` 与上游 `SOURCES[].tz` 的**防漂移测试**。
 *
 * 背景：core 0.15.4 把游戏从 28 款扩到 66 款，但 `listGames()` 仍不返回 `tz`，
 * 所以时区表由本仓库维护。上游每次加游戏/改源站，只要漏配，这里就会挂 ——
 * 而不是让新游戏的时间静默按 UTC+8 算错。
 *
 * 上游 `SOURCES` 通过 `engine.__test.SOURCES` 读到（引擎公开契约之外，测试专用）。
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createEngine } from "gacha-calendar-core";
import { GAME_TZ } from "../../schedule/src/timezone.ts";

/** 上游用 IANA 时区名；本项目只用到这 5 个，且全部无夏令时（固定偏移才成立） */
const TZ_NAME_TO_MINUTES: Record<string, number> = {
  "Asia/Shanghai": 480,
  "Asia/Taipei": 480,
  "Asia/Tokyo": 540,
  "Asia/Seoul": 540,
  UTC: 0
};

interface SourceLike {
  id: string;
  tz?: string;
}

function upstreamSources(): SourceLike[] {
  const engine = createEngine({
    transport: {
      async fetchRaw() {
        throw new Error("offline");
      },
      async fetchViaProxy() {
        throw new Error("offline");
      }
    },
    storage: {
      async get() {
        return undefined;
      },
      async set() {}
    },
    now: () => Date.now(),
    timer: { setTimeout, clearTimeout }
  });
  const sources = (engine.__test as { SOURCES?: SourceLike[] }).SOURCES ?? [];
  assert.ok(sources.length > 0, "读不到 upstream SOURCES");
  return sources;
}

describe("GAME_TZ 与上游 SOURCES 防漂移", () => {
  const sources = upstreamSources();

  it("上游的每个时区名都在我们的固定偏移映射表里", () => {
    const unknown = [...new Set(sources.map((s) => s.tz))].filter((tz) => tz !== undefined && TZ_NAME_TO_MINUTES[tz] === undefined);
    assert.deepEqual(unknown, [], `出现未支持的时区：${unknown.join(", ")}`);
  });

  it("每一款的偏移都与上游 tz 一致（含改过源站的）", () => {
    const mismatches: string[] = [];
    for (const source of sources) {
      if (!source.tz) continue;
      const expected = TZ_NAME_TO_MINUTES[source.tz];
      if (expected === undefined) continue;
      if (GAME_TZ[source.id] !== expected) {
        mismatches.push(`${source.id}: 本地 ${GAME_TZ[source.id]} ≠ 上游 ${source.tz}(${expected})`);
      }
    }
    assert.deepEqual(mismatches, []);
  });

  it("没有漏配，也没有已从上游删除的僵尸条目", () => {
    const upstreamIds = new Set(sources.map((s) => s.id));
    const localIds = Object.keys(GAME_TZ);
    const missing = [...upstreamIds].filter((id) => !(id in GAME_TZ));
    const extra = localIds.filter((id) => !upstreamIds.has(id));
    assert.deepEqual(missing, [], "漏配时区（会静默按 UTC+8 算错）");
    assert.deepEqual(extra, [], "本地表里有上游已不存在的 id");
  });

  it("表的规模与上游一致（记录当前口径，改款数时需同步更新）", () => {
    assert.equal(sources.length, 66, "上游游戏数变了，记得同步文档与 fixtures 口径");
    assert.equal(Object.keys(GAME_TZ).length, sources.length);
  });
});
