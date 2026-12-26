import { formatAmount, formatDay, formatMoment, toDateInputValue } from "./format";

// Newer Node versions put a narrow no-break space before "pm"; compare with ordinary spaces.
const plain = (value) => value.replace(/\s/g, " ");

describe("format", () => {
  it("shows a stored calendar day as that same day, whatever the computer's time zone", () => {
    expect(formatDay("2026-12-05T00:00:00.000Z")).toBe("05 Dec 2026");
    expect(formatDay("2026-12-31T00:00:00.000Z")).toBe("31 Dec 2026");
  });

  it("shows a moment in the company's own time zone (India)", () => {
    expect(plain(formatMoment("2026-12-24T11:11:00.000Z"))).toBe("24 Dec 2026, 04:41 pm");
  });

  it("groups rupees the Indian way and drops needless decimals", () => {
    expect(formatAmount(115000)).toBe("1,15,000");
    expect(formatAmount("56000.5")).toBe("56,000.5");
    expect(formatAmount(0)).toBe("0");
  });

  it("shows a dash for a missing or unreadable value", () => {
    [null, undefined, "", "not a date"].forEach((value) => expect(formatDay(value)).toBe("-"));
    [null, undefined, ""].forEach((value) => expect(formatAmount(value)).toBe("-"));
    expect(formatAmount("abc")).toBe("-");
    expect(formatMoment(null)).toBe("-");
  });

  it("gives a date box the YYYY-MM-DD text it needs", () => {
    expect(toDateInputValue("2026-12-05T00:00:00.000Z")).toBe("2026-12-05");
    expect(toDateInputValue(null)).toBe("");
  });
});
