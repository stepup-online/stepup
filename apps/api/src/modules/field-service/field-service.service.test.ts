import { describe, it, expect } from "vitest";
import { createFieldWorkOrderNo } from "./field-service.service";

describe("createFieldWorkOrderNo", () => {
  it("should generate a secure work order number", () => {
    const workOrderNo = createFieldWorkOrderNo();
    expect(workOrderNo).toMatch(/^FS-\d{8}-[a-fA-F0-9]{4}$/);
  });

  it("should generate different work order numbers", () => {
    const w1 = createFieldWorkOrderNo();
    const w2 = createFieldWorkOrderNo();
    expect(w1).not.toBe(w2);
  });
});
