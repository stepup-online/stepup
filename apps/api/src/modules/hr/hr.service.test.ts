import { describe, expect, it } from "vitest";
import { buildEmployeeWorkflow } from "./hr.service";

describe("hr employee workflow", () => {
  it("blocks activation when emergency contact and documents are missing", () => {
    expect(
      buildEmployeeWorkflow({
        managerName: "Vidit",
        location: "Delhi",
        phone: "9999999999",
        emergencyContactName: "",
        emergencyContactPhone: "",
        documents: []
      }).blockers
    ).toEqual([
      "Emergency contact missing.",
      "Employee documents missing."
    ]);
  });

  it("marks onboarding ready when the required people record is complete", () => {
    expect(
      buildEmployeeWorkflow({
        managerName: "Vidit",
        location: "Delhi",
        phone: "9999999999",
        emergencyContactName: "Parent",
        emergencyContactPhone: "8888888888",
        documents: ["Offer letter", "ID proof"]
      }).onboardingReady
    ).toBe(true);
  });
});
