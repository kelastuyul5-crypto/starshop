import { describe, expect, it } from "vitest";
import { greetingTime, today } from "../greetingTime";

const at = (hours: number, minutes = 0) => new Date(2026, 0, 1, hours, minutes, 0, 0);

describe("greetingTime", () => {
  it("greets at midnight with Good Morning", () => {
    expect(greetingTime(at(0, 0))).toBe("Good Morning");
  });

  it("greets just before noon with Good Morning", () => {
    expect(greetingTime(at(11, 59))).toBe("Good Morning");
  });

  it("greets at noon with Good Afternoon", () => {
    expect(greetingTime(at(12, 0))).toBe("Good Afternoon");
  });

  it("greets just before 18:00 with Good Afternoon", () => {
    expect(greetingTime(at(17, 59))).toBe("Good Afternoon");
  });

  it("greets at 18:00 with Good Evening", () => {
    expect(greetingTime(at(18, 0))).toBe("Good Evening");
  });

  it("greets late at night with Good Evening", () => {
    expect(greetingTime(at(23, 59))).toBe("Good Evening");
  });

  it("defaults to the current date when no argument is given", () => {
    expect(["Good Morning", "Good Afternoon", "Good Evening"]).toContain(greetingTime());
  });

  it("exports a non-empty formatted today string", () => {
    expect(typeof today).toBe("string");
    expect(today.length).toBeGreaterThan(0);
  });
});
