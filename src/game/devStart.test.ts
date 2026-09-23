import { describe, expect, it } from "vitest";
import { getDevelopmentStartLevel, getDevelopmentStartMode } from "./devStart";

describe("development start level", () => {
  it("reads a valid level from the development URL", () => {
    expect(getDevelopmentStartLevel("?level=12", true)).toBe(12);
  });

  it("falls back to level one for invalid values", () => {
    expect(getDevelopmentStartLevel("?level=13", true)).toBe(1);
    expect(getDevelopmentStartLevel("?level=abc", true)).toBe(1);
    expect(getDevelopmentStartLevel("", true)).toBe(1);
  });

  it("ignores the URL outside development", () => {
    expect(getDevelopmentStartLevel("?level=12", false)).toBe(1);
  });

  it("supports direct endless smoke tests only in development", () => {
    expect(getDevelopmentStartMode("?mode=endless&level=21", true)).toBe("endless");
    expect(getDevelopmentStartLevel("?mode=endless&level=21", true, "endless")).toBe(21);
    expect(getDevelopmentStartMode("?mode=endless&level=21", false)).toBe("campaign");
  });
});
