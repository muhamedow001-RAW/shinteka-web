import { describe, expect, it } from "vitest";
import { blocksText, type Block } from "@/lib/content";

describe("блоки статьи: шаги и таблицы", () => {
  it("текст шагов и таблицы учитывается в длине и уникальности", () => {
    const b: Block[] = [
      { type: "ol", items: ["Снимите колесо", "Осмотрите шину"] },
      { type: "table", caption: "Индексы", head: ["Индекс", "кг"], rows: [["91", "615"], ["94", "670"]] },
    ];
    const t = blocksText(b);
    expect(t).toContain("Снимите колесо\nОсмотрите шину");
    expect(t).toContain("Индексы\nИндекс кг\n91 615\n94 670");
  });
});
