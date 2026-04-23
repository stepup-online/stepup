import { describe, expect, it, vi, beforeEach } from "vitest";
import { eventsService } from "./events.service";

describe("events export format", () => {
  const mockSession: any = {
    user: { id: "user-1" },
    tenant: { id: "tenant-1" }
  };

  const mockSummary = {
    totalEvents: 1,
    publishedEvents: 1,
    completedEvents: 0,
    totalRegistrations: 2,
    attendedRegistrations: 1,
    waitlistedRegistrations: 0,
    sentReminders: 1
  };

  beforeEach(() => {
    vi.spyOn(eventsService, "getSummary").mockResolvedValue(mockSummary);
  });

  it("exports data in JSON format", async () => {
    const mockEvents = [
      {
        id: "evt-1",
        name: "Test Event",
        slug: "test-event",
        status: "PUBLISHED",
        startAt: new Date("2024-01-01T10:00:00Z"),
        endAt: new Date("2024-01-01T12:00:00Z"),
        location: "Online",
        capacity: 100,
        seatsRemaining: 98,
        ticketTypes: [{ name: "General" }],
        reminderCounts: { total: 1 },
        registrations: [
          {
            attendeeName: "John Doe",
            attendeeEmail: "john@example.com",
            ticketType: "General",
            status: "REGISTERED"
          }
        ]
      }
    ];

    vi.spyOn(eventsService, "listEvents").mockResolvedValue({
      items: mockEvents,
      total: 1,
      page: 1,
      pageSize: 50,
      totalPages: 1
    });

    const result = await eventsService.exportData(mockSession, { format: "json" });

    expect(result.format).toBe("json");
    expect(result.data).toBeDefined();
    expect((result.data as any).summary).toEqual(mockSummary);
    expect((result.data as any).events).toEqual(mockEvents);
  });

  it("exports data in CSV format for an event without registrations", async () => {
    const mockEvents = [
      {
        id: "evt-no-reg",
        name: "Empty Event",
        slug: "empty-event",
        status: "DRAFT",
        startAt: new Date("2024-02-01T10:00:00Z"),
        endAt: new Date("2024-02-01T12:00:00Z"),
        location: "TBA",
        capacity: 50,
        seatsRemaining: 50,
        ticketTypes: [],
        reminderCounts: { total: 0 },
        registrations: []
      }
    ];

    vi.spyOn(eventsService, "listEvents").mockResolvedValue({
      items: mockEvents,
      total: 1,
      page: 1,
      pageSize: 50,
      totalPages: 1
    });

    const result = await eventsService.exportData(mockSession, { format: "csv" });

    expect(result.format).toBe("csv");

    const csvData = result.data as string;
    const rows = csvData.split("\n");

    // Headers + 1 data row
    expect(rows.length).toBe(2);

    // Verify specific properties match ""
    const headerRow = rows[0].split(",");
    const dataRow = rows[1].split(",");

    const attendeeNameIdx = headerRow.indexOf("attendeeName");
    const attendeeEmailIdx = headerRow.indexOf("attendeeEmail");
    const ticketTypeIdx = headerRow.indexOf("ticketType");
    const registrationStatusIdx = headerRow.indexOf("registrationStatus");

    expect(dataRow[attendeeNameIdx]).toBe('""');
    expect(dataRow[attendeeEmailIdx]).toBe('""');
    expect(dataRow[ticketTypeIdx]).toBe('""');
    expect(dataRow[registrationStatusIdx]).toBe('""');
  });

  it("exports data in CSV format for an event with multiple registrations", async () => {
    const mockEvents = [
      {
        id: "evt-multi",
        name: "Multi Event",
        slug: "multi-event",
        status: "PUBLISHED",
        startAt: new Date("2024-03-01T10:00:00Z"),
        endAt: new Date("2024-03-01T12:00:00Z"),
        location: "Venue",
        capacity: 10,
        seatsRemaining: 8,
        ticketTypes: [{ name: "VIP" }, { name: "Regular" }],
        reminderCounts: { total: 2 },
        registrations: [
          {
            attendeeName: "Alice",
            attendeeEmail: "alice@example.com",
            ticketType: "VIP",
            status: "CONFIRMED"
          },
          {
            attendeeName: "Bob",
            attendeeEmail: "bob@example.com",
            ticketType: "Regular",
            status: "WAITLISTED"
          }
        ]
      }
    ];

    vi.spyOn(eventsService, "listEvents").mockResolvedValue({
      items: mockEvents,
      total: 1,
      page: 1,
      pageSize: 50,
      totalPages: 1
    });

    const result = await eventsService.exportData(mockSession, { format: "csv" });

    expect(result.format).toBe("csv");

    const csvData = result.data as string;
    const rows = csvData.split("\n");

    // Headers + 2 data rows
    expect(rows.length).toBe(3);

    const headerRow = rows[0].split(",");
    const aliceRow = rows[1].split(",");
    const bobRow = rows[2].split(",");

    const attendeeNameIdx = headerRow.indexOf("attendeeName");
    const attendeeEmailIdx = headerRow.indexOf("attendeeEmail");
    const ticketTypeIdx = headerRow.indexOf("ticketType");
    const registrationStatusIdx = headerRow.indexOf("registrationStatus");

    expect(aliceRow[attendeeNameIdx]).toBe('"Alice"');
    expect(aliceRow[attendeeEmailIdx]).toBe('"alice@example.com"');
    expect(aliceRow[ticketTypeIdx]).toBe('"VIP"');
    expect(aliceRow[registrationStatusIdx]).toBe('"CONFIRMED"');

    expect(bobRow[attendeeNameIdx]).toBe('"Bob"');
    expect(bobRow[attendeeEmailIdx]).toBe('"bob@example.com"');
    expect(bobRow[ticketTypeIdx]).toBe('"Regular"');
    expect(bobRow[registrationStatusIdx]).toBe('"WAITLISTED"');
  });
});
