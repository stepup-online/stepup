"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { SiteFrame } from "../../../components/site-frame";
import { authorizedRequest } from "../../../lib/auth/api";
import { getAuthToken } from "../../../lib/auth/storage";

type HotelRoom = {
  id: string;
  roomNumber: string;
  roomType: string;
  status: string;
  baseRate: number;
};

type HotelReservation = {
  id: string;
  bookingRef: string;
  guestName: string;
  checkInDate: string;
  checkOutDate: string;
  status: "RESERVED" | "CHECKED_IN" | "CHECKED_OUT" | "CANCELLED";
  source: string;
  room: HotelRoom;
};

type HotelSummary = {
  totalRooms: number;
  occupiedRooms: number;
  reservedToday: number;
  activeStays: number;
  expectedCheckouts: number;
};

type HotelReservationReadiness = {
  reservation: {
    id: string;
    bookingRef: string;
    status: string;
    guestName: string;
    roomNumber: string | null;
    checkInDate: string;
    checkOutDate: string;
  };
  blockers: string[];
  warnings: string[];
  recommendedAction: string;
  metrics: {
    daysToCheckIn: number;
    daysToCheckOut: number;
    hasGuestContact: boolean;
    hasNotes: boolean;
    hasAmount: boolean;
  };
};

type HotelOpsQueue = {
  summary: {
    total: number;
    critical: number;
    high: number;
    medium: number;
  };
  items: Array<{
    id: string;
    kind: string;
    title: string;
    priority: string;
    reasons: string[];
    recommendedAction: string;
    updatedAt: string;
  }>;
};

export default function WorkspaceHotelPage() {
  const [rooms, setRooms] = useState<HotelRoom[]>([]);
  const [reservations, setReservations] = useState<HotelReservation[]>([]);
  const [summary, setSummary] = useState<HotelSummary | null>(null);
  const [activeReservationId, setActiveReservationId] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [opsQueue, setOpsQueue] = useState<HotelOpsQueue | null>(null);
  const [readiness, setReadiness] = useState<HotelReservationReadiness | null>(null);

  const activeReservation = useMemo(
    () => reservations.find((reservation) => reservation.id === activeReservationId) ?? reservations[0] ?? null,
    [activeReservationId, reservations]
  );

  async function load() {
    const token = getAuthToken();
    if (!token) return;

    const [roomResult, reservationResult, summaryResult, opsResult] = await Promise.all([
      authorizedRequest<HotelRoom[]>("/api/v1/hotel/rooms", token),
      authorizedRequest<HotelReservation[]>("/api/v1/hotel/reservations", token),
      authorizedRequest<HotelSummary>("/api/v1/hotel/summary", token),
      authorizedRequest<HotelOpsQueue>("/api/v1/hotel/ops-queue", token)
    ]);

    setRooms(roomResult);
    setReservations(reservationResult);
    setSummary(summaryResult);
    setOpsQueue(opsResult);
    setActiveReservationId((current) =>
      reservationResult.some((reservation) => reservation.id === current) ? current : reservationResult[0]?.id ?? ""
    );
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const token = getAuthToken();
    if (!token || !activeReservation) {
      setReadiness(null);
      return;
    }

    void authorizedRequest<HotelReservationReadiness>(`/api/v1/hotel/reservations/${activeReservation.id}/readiness`, token)
      .then(setReadiness)
      .catch(() => setReadiness(null));
  }, [activeReservation?.id]);

  async function handleCreateRoom(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Adding room...");
    await authorizedRequest("/api/v1/hotel/rooms", token, {
      method: "POST",
      body: JSON.stringify({
        roomNumber: String(formData.get("roomNumber") ?? "").trim(),
        roomType: String(formData.get("roomType") ?? "").trim(),
        floor: String(formData.get("floor") ?? "").trim() || undefined,
        baseRate: Number(formData.get("baseRate") ?? 0),
        capacity: Number(formData.get("capacity") ?? 2)
      })
    });
    setMessage("Room added.");
    await load();
  }

  async function handleCreateReservation(formData: FormData) {
    const token = getAuthToken();
    if (!token) return;
    setMessage("Creating reservation...");
    await authorizedRequest("/api/v1/hotel/reservations", token, {
      method: "POST",
      body: JSON.stringify({
        bookingRef: String(formData.get("bookingRef") ?? "").trim(),
        guestName: String(formData.get("guestName") ?? "").trim(),
        guestPhone: String(formData.get("guestPhone") ?? "").trim() || undefined,
        guestEmail: String(formData.get("guestEmail") ?? "").trim() || undefined,
        roomId: String(formData.get("roomId") ?? "").trim(),
        checkInDate: new Date(String(formData.get("checkInDate") ?? "")).toISOString(),
        checkOutDate: new Date(String(formData.get("checkOutDate") ?? "")).toISOString(),
        adults: Number(formData.get("adults") ?? 1),
        children: Number(formData.get("children") ?? 0),
        totalAmount: Number(formData.get("totalAmount") ?? 0),
        source: String(formData.get("source") ?? "DIRECT").trim(),
        notes: String(formData.get("notes") ?? "").trim() || undefined
      })
    });
    setMessage("Reservation created.");
    await load();
  }

  async function handleStatus(status: HotelReservation["status"]) {
    const token = getAuthToken();
    if (!token || !activeReservation) return;
    setMessage(`Updating ${activeReservation.bookingRef} to ${status}...`);
    await authorizedRequest(
      `/api/v1/hotel/reservations/${activeReservation.id}/status`,
      token,
      {
        method: "PATCH",
        body: JSON.stringify({ status })
      }
    );
    setMessage("Reservation updated.");
    await load();
  }

  return (
    <SiteFrame>
      <section className="page-hero compact-hero">
        <div className="page-copy">
          <div className="eyebrow">Hotel / PMS</div>
          <h1>Manage rooms, reservations, check-in, and check-out from StepUp.</h1>
          <p>
            This hotel slice adds a front-desk core with room inventory, direct
            bookings, occupancy changes, and active stay visibility.
          </p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/workspace">
              Workspace
            </Link>
            <Link className="button button-secondary" href="/workspace/build">
              Open StepUp Build
            </Link>
          </div>
        </div>
      </section>

      <section className="section workspace-grid">
        <article className="panel auth-card">
          <div className="eyebrow">Summary</div>
          <h2>Front desk snapshot</h2>
          <div className="workspace-metrics">
            <div><strong>Rooms</strong><p>{summary?.totalRooms ?? 0}</p></div>
            <div><strong>Occupied</strong><p>{summary?.occupiedRooms ?? 0}</p></div>
            <div><strong>Reserved</strong><p>{summary?.reservedToday ?? 0}</p></div>
            <div><strong>Active stays</strong><p>{summary?.activeStays ?? 0}</p></div>
            <div><strong>Check-outs today</strong><p>{summary?.expectedCheckouts ?? 0}</p></div>
          </div>
          {opsQueue ? (
            <div className="workspace-metrics">
              <div><strong>Ops items</strong><p>{opsQueue.summary.total}</p></div>
              <div><strong>Critical</strong><p>{opsQueue.summary.critical}</p></div>
              <div><strong>High</strong><p>{opsQueue.summary.high}</p></div>
              <div><strong>Medium</strong><p>{opsQueue.summary.medium}</p></div>
            </div>
          ) : null}
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Inventory</div>
          <h2>Add room</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateRoom(fd)}>
            <label className="field"><span>Room number</span><input name="roomNumber" placeholder="401" required /></label>
            <label className="field"><span>Room type</span><input name="roomType" placeholder="Deluxe King" required /></label>
            <label className="field"><span>Floor</span><input name="floor" placeholder="4" /></label>
            <label className="field"><span>Base rate</span><input name="baseRate" type="number" defaultValue={3500} /></label>
            <label className="field"><span>Capacity</span><input name="capacity" type="number" defaultValue={2} /></label>
            {message ? <p className="muted">{message}</p> : null}
            <button className="button button-primary" type="submit">Add room</button>
          </form>
        </article>

        <article className="panel auth-card">
          <div className="eyebrow">Reservations</div>
          <h2>Create reservation</h2>
          <form className="auth-form workspace-form" action={(fd) => void handleCreateReservation(fd)}>
            <label className="field"><span>Booking ref</span><input name="bookingRef" placeholder="BK-2026-001" required /></label>
            <label className="field"><span>Guest name</span><input name="guestName" placeholder="Aditi Verma" required /></label>
            <label className="field"><span>Guest phone</span><input name="guestPhone" placeholder="+91 9999999999" /></label>
            <label className="field"><span>Guest email</span><input name="guestEmail" placeholder="guest@example.com" /></label>
            <label className="field"><span>Room</span><select name="roomId" defaultValue="" required><option value="" disabled>Select room</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.roomNumber} | {room.roomType}</option>)}</select></label>
            <label className="field"><span>Check-in</span><input name="checkInDate" type="date" required /></label>
            <label className="field"><span>Check-out</span><input name="checkOutDate" type="date" required /></label>
            <label className="field"><span>Adults</span><input name="adults" type="number" defaultValue={1} /></label>
            <label className="field"><span>Children</span><input name="children" type="number" defaultValue={0} /></label>
            <label className="field"><span>Total amount</span><input name="totalAmount" type="number" defaultValue={0} /></label>
            <label className="field"><span>Source</span><input name="source" defaultValue="DIRECT" /></label>
            <label className="field"><span>Notes</span><textarea name="notes" rows={3} placeholder="Airport pickup requested." /></label>
            <button className="button button-secondary" type="submit">Create reservation</button>
          </form>
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Stay desk</div>
          <h2>{activeReservation?.bookingRef ?? "Choose a reservation"}</h2>
          <div className="workspace-list">
            {reservations.length ? reservations.map((reservation) => (
              <button
                key={reservation.id}
                type="button"
                className={`workspace-list-item workspace-list-button${activeReservation?.id === reservation.id ? " is-active" : ""}`}
                onClick={() => setActiveReservationId(reservation.id)}
              >
                <div>
                  <strong>{reservation.guestName}</strong>
                  <p>{reservation.bookingRef} | Room {reservation.room.roomNumber} | {new Date(reservation.checkInDate).toLocaleDateString()} to {new Date(reservation.checkOutDate).toLocaleDateString()}</p>
                </div>
                <span>{reservation.status}</span>
              </button>
            )) : <p className="muted">No reservations yet.</p>}
          </div>
          {activeReservation ? (
            <>
              {readiness ? (
                <div className="stack-list">
                  <div className="stack-item">
                    <strong>
                      {readiness.blockers.length > 0
                        ? "Reservation readiness blocked"
                        : readiness.warnings.length > 0
                          ? "Reservation needs review"
                          : "Reservation is healthy"}
                    </strong>
                    <p>
                      Recommended action: {readiness.recommendedAction.replace(/_/g, " ")} | Days to check-in:{" "}
                      {readiness.metrics.daysToCheckIn}
                    </p>
                    <p>
                      Guest contact: {readiness.metrics.hasGuestContact ? "Yes" : "No"} | Notes:{" "}
                      {readiness.metrics.hasNotes ? "Yes" : "No"} | Amount:{" "}
                      {readiness.metrics.hasAmount ? "Yes" : "No"}
                    </p>
                  </div>
                  {readiness.blockers.map((blocker) => (
                    <div className="stack-item" key={`blocker-${blocker}`}>
                      <strong>Blocker</strong>
                      <p>{blocker}</p>
                    </div>
                  ))}
                  {readiness.warnings.map((warning) => (
                    <div className="stack-item" key={`warning-${warning}`}>
                      <strong>Warning</strong>
                      <p>{warning}</p>
                    </div>
                  ))}
                </div>
              ) : null}
              <div className="hero-actions">
                <button className="button button-primary" type="button" onClick={() => void handleStatus("CHECKED_IN")}>Check in</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("CHECKED_OUT")}>Check out</button>
                <button className="button button-secondary" type="button" onClick={() => void handleStatus("CANCELLED")}>Cancel</button>
              </div>
              <div className="workspace-list">
                <div className="workspace-list-item">
                  <div>
                    <strong>Booking source</strong>
                    <p>{activeReservation.source}</p>
                  </div>
                  <span>{activeReservation.room.roomType}</span>
                </div>
              </div>
            </>
          ) : null}
        </article>

        <article className="panel auth-card workspace-wide">
          <div className="eyebrow">Front desk ops</div>
          <h2>Room and reservation issues that need follow-up</h2>
          <div className="workspace-list">
            {opsQueue?.items.length ? (
              opsQueue.items.map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  className={`workspace-list-item workspace-list-button${activeReservation?.id === item.id ? " is-active" : ""}`}
                  onClick={() => {
                    if (item.kind === "reservation") {
                      setActiveReservationId(item.id);
                    }
                  }}
                >
                  <div>
                    <strong>{item.title}</strong>
                    <p>{item.kind.toUpperCase()} | {item.priority.toUpperCase()}</p>
                    <p>{item.reasons[0]}</p>
                  </div>
                  <span>{item.recommendedAction.replace(/_/g, " ")}</span>
                </button>
              ))
            ) : (
              <p className="muted">Hotel queue is healthy right now.</p>
            )}
          </div>
        </article>
      </section>
    </SiteFrame>
  );
}
