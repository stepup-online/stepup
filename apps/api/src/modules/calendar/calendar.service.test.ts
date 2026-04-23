import { describe, expect, it } from "vitest";
import {
  buildCalendarAttendeeStatuses,
  deriveCalendarReminderDeliveryState
} from "./calendar.service";

describe("calendar attendee workflow", () => {
  it("preserves known attendee responses while adding new attendees as pending", () => {
    expect(
      buildCalendarAttendeeStatuses(
        ["a@company.com", "b@company.com"],
        [
          {
            email: "a@company.com",
            status: "ACCEPTED",
            respondedAt: "2026-04-01T10:00:00.000Z"
          }
        ]
      )
    ).toEqual([
      {
        email: "a@company.com",
        status: "ACCEPTED",
        respondedAt: "2026-04-01T10:00:00.000Z"
      },
      {
        email: "b@company.com",
        status: "PENDING",
        respondedAt: null
      }
    ]);
  });
});

describe("calendar reminder delivery state", () => {
  it("marks sent reminders when the sweep ran after the send time", () => {
    expect(
      deriveCalendarReminderDeliveryState({
        sendAt: "2026-04-01T09:00:00.000Z",
        lastReminderSweepAt: "2026-04-01T09:15:00.000Z"
      })
    ).toBe("SENT");
  });
});
