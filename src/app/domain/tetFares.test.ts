import { expect, it } from "vitest";
import type { Deal } from "../data/deals";
import { buildTetRows } from "./tetFares";
import { checkedBagFee } from "./checkedBag";

const fare = (patch: Partial<Deal>) =>
  ({ fromCode: "SGN", toCode: "HAN", region: "domestic", price: 3_000_000, airline: "Vietnam Airlines", airlineCode: "VN", departDate: "2027-02-01", returnDate: "2027-02-08", stops: 0, ...patch }) as Deal;

it("places the cheapest total per period and leaves gaps empty", () => {
  const rows = buildTetRows([fare({}), fare({ price: 2_900_000, airline: "Vietjet", airlineCode: "VJ" }), fare({ departDate: "2027-01-26", price: 2_000_000 })], "outbound_home");
  const row = rows.find((item) => item.route.pair === "SGN-HAN")!;
  expect(row.fares.before?.total).toBe(2_000_000);
  expect(row.fares.peak?.fare.airlineCode).toBe("VN");
  expect(row.fares.after).toBeNull();
});

it("does not call an unknown bag fee free", () => {
  expect(checkedBagFee(fare({}))).toBe(0);
  expect(checkedBagFee(fare({ airline: "Vietjet", airlineCode: "VJ" }))).toBeGreaterThan(0);
  expect(checkedBagFee(fare({ airline: "Some Air", airlineCode: "ZZ" }))).toBeNull();
});
