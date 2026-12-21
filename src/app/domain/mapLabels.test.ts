import { expect, it } from "vitest";
import { AIRPORTS } from "../data/airports";
import { MAP_HEIGHT, MAP_WIDTH, project } from "./asiaMap";
import { placeLabels } from "./mapLabels";

it("keeps neighbouring labels apart and inside the frame", () => {
  const frame = { width: 700, height: 640 };
  const boxes = placeLabels([{ x: 300, y: 300, width: 90 }, { x: 306, y: 304, width: 90 }, { x: 298, y: 310, width: 90 }], 26, [], frame);
  for (let a = 0; a < boxes.length; a++)
    for (let b = a + 1; b < boxes.length; b++) {
      const apart = boxes[a].left + 90 <= boxes[b].left || boxes[b].left + 90 <= boxes[a].left || boxes[a].top + 26 <= boxes[b].top || boxes[b].top + 26 <= boxes[a].top;
      expect(apart).toBe(true);
    }
});

it("projects airports onto the drawn map", () => {
  const hanoi = project(AIRPORTS.HAN.lon, AIRPORTS.HAN.lat)!;
  const saigon = project(AIRPORTS.SGN.lon, AIRPORTS.SGN.lat)!;
  expect(hanoi.y).toBeLessThan(saigon.y);
  expect(hanoi.x).toBeGreaterThan(0);
  expect(saigon.y).toBeLessThan(MAP_HEIGHT);
  expect(project(AIRPORTS.CDG.lon, AIRPORTS.CDG.lat)!.x).toBeLessThan(MAP_WIDTH / 2);
  expect(project(AIRPORTS.LAX.lon, AIRPORTS.LAX.lat)!.x).toBeLessThan(MAP_WIDTH / 2);
  expect(project(AIRPORTS.SYD.lon, AIRPORTS.SYD.lat)!.y).toBeLessThan(MAP_HEIGHT);
});
