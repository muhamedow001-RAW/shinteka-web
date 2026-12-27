import { expect, it } from "vitest";
import { NEAR, nearText } from "../lib/near";

it("ближайшие места есть у каждой точки и только у существующих", () => {
  const ids = ["yunona", "rustaveli", "yanino"]; // точки из начальных данных (lib/store.ts)
  for (const id of Object.keys(NEAR)) expect(ids).toContain(id);
  expect(nearText("yanino")).toContain("Кудрово — около 5 км");
  expect(nearText("yunona")).toContain("3,5 км");
  expect(nearText("нет-такой")).toBeUndefined();
});
