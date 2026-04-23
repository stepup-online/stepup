import { describe, expect, it } from "vitest";
import { stringifyExportValue, toCsv } from "./manufacturing.service";

describe("manufacturing service utilities", () => {
  describe("stringifyExportValue", () => {
    it("returns empty string for null and undefined", () => {
      expect(stringifyExportValue(null)).toBe("");
      expect(stringifyExportValue(undefined)).toBe("");
    });

    it("returns string as is", () => {
      expect(stringifyExportValue("hello")).toBe("hello");
      expect(stringifyExportValue("")).toBe("");
    });

    it("returns stringified numbers and booleans", () => {
      expect(stringifyExportValue(123)).toBe("123");
      expect(stringifyExportValue(0)).toBe("0");
      expect(stringifyExportValue(true)).toBe("true");
      expect(stringifyExportValue(false)).toBe("false");
    });

    it("returns JSON stringified objects and arrays", () => {
      expect(stringifyExportValue({ a: 1, b: "two" })).toBe('{"a":1,"b":"two"}');
      expect(stringifyExportValue([1, 2, 3])).toBe("[1,2,3]");
    });
  });

  describe("toCsv", () => {
    it("returns empty string for empty array", () => {
      expect(toCsv([])).toBe("");
    });

    it("generates correct headers and basic rows", () => {
      const data = [
        { name: "Alice", age: 30 },
        { name: "Bob", age: 25 }
      ];
      const result = toCsv(data);
      expect(result).toBe('name,age\n"Alice","30"\n"Bob","25"');
    });

    it("properly escapes double quotes", () => {
      const data = [
        { message: 'Hello "World"', reply: "Hi" }
      ];
      const result = toCsv(data);
      expect(result).toBe('message,reply\n"Hello ""World""","Hi"');
    });
  });
});
