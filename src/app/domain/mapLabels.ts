export interface LabelBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const GAP = 3;
const overlaps = (a: LabelBox, b: LabelBox) =>
  a.left < b.left + b.width + GAP && b.left < a.left + a.width + GAP && a.top < b.top + b.height + GAP && b.top < a.top + a.height + GAP;

/**
 * Puts each label beside its dot: above, right, left, below, then further out.
 * Earlier items win the best spot. Returned boxes match the input order.
 */
export function placeLabels(items: { x: number; y: number; width: number }[], height: number, reserved: LabelBox[], frame: { width: number; height: number }): LabelBox[] {
  const taken = [...reserved];
  return items.map(({ x, y, width }) => {
    const middle = y - height / 2;
    const spots = [0, 1, 2].flatMap((step) => {
      const away = step * (height + GAP + 1);
      return [
        { left: x - width / 2, top: y - height - 7 - away },
        { left: x + 8, top: middle - away },
        { left: x - width - 8, top: middle - away },
        { left: x - width / 2, top: y + 7 + away },
        { left: x + 8, top: middle + away },
        { left: x - width - 8, top: middle + away },
      ];
    });
    const boxes = spots.map((spot) => ({ ...spot, width, height }));
    const inside = (box: LabelBox) => box.left >= 4 && box.left + width <= frame.width - 4 && box.top >= 4 && box.top + height <= frame.height - 4;
    const box = boxes.find((spot) => inside(spot) && !taken.some((other) => overlaps(spot, other))) ?? boxes[0];
    taken.push(box);
    return box;
  });
}
