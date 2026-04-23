import { describe, it, expect } from "vitest";
import { stringifyExportValue, toCsv } from "./manufacturing.service";

describe("manufacturing.service utility functions", () => {
  describe("stringifyExportValue", () => {
    it("returns empty string for null", () => {
      expect(stringifyExportValue(null)).toBe("");
    });

    it("returns empty string for undefined", () => {
      expect(stringifyExportValue(undefined)).toBe("");
    });

    it("returns the same string if input is string", () => {
      expect(stringifyExportValue("hello")).toBe("hello");
      expect(stringifyExportValue("")).toBe("");
    });

    it("returns string representation for number", () => {
      expect(stringifyExportValue(123)).toBe("123");
      expect(stringifyExportValue(0)).toBe("0");
    });

    it("returns string representation for boolean", () => {
      expect(stringifyExportValue(true)).toBe("true");
      expect(stringifyExportValue(false)).toBe("false");
    });

    it("returns JSON string for object", () => {
      expect(stringifyExportValue({ a: 1 })).toBe('{"a":1}');
    });

    it("returns JSON string for array", () => {
      expect(stringifyExportValue([1, "a", true])).toBe('[1,"a",true]');
    });
  });

  describe("toCsv", () => {
    it("returns empty string for empty array", () => {
      expect(toCsv([])).toBe("");
    });

    it("returns header and single row", () => {
      const rows = [{ name: "item1", qty: 10 }];
      const csv = toCsv(rows);
      expect(csv).toBe('name,qty\n"item1","10"');
    });

    it("returns header and multiple rows", () => {
      const rows = [
        { id: 1, val: "A" },
        { id: 2, val: "B" },
      ];
      const csv = toCsv(rows);
      expect(csv).toBe('id,val\n"1","A"\n"2","B"');
    });

    it("escapes double quotes in values", () => {
      const rows = [{ desc: 'A "special" item' }];
      const csv = toCsv(rows);
      expect(csv).toBe('desc\n"A ""special"" item"');
    });

    it("handles varied data types in values", () => {
      const rows = [{ num: 1, bool: true, obj: { x: 1 } }];
      const csv = toCsv(rows);
      expect(csv).toBe('num,bool,obj\n"1","true","{""x"":1}"');
    });
  });
});
