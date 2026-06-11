import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type {
  CreateClinicAppointmentInput,
  CreateClinicDoctorInput,
  CreateClinicInvoiceInput,
  CreateClinicInventoryInput,
  CreateClinicPatientInput,
  UpdateClinicAppointmentStatusInput,
  UpdateClinicAppointmentInput,
  UpdateClinicDoctorInput,
  UpdateClinicPatientInput,
} from "./clinic.schema";

function hoursUntil(value: Date | string) {
  const time =
    value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Math.floor((time - Date.now()) / (1000 * 60 * 60));
}

function getAppointmentReadiness(appointment: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const hoursToVisit = hoursUntil(appointment.scheduledAt);

  if (!appointment.reason?.trim()) {
    warnings.push("Visit reason is missing.");
  }

  if (!appointment.patient?.phone?.trim()) {
    warnings.push("Patient phone is missing.");
  }

  if (
    !appointment.doctor?.phone?.trim() &&
    !appointment.doctor?.email?.trim()
  ) {
    warnings.push("Doctor contact details are incomplete.");
  }

  if (appointment.status === "IN_PROGRESS" && !appointment.notes?.trim()) {
    warnings.push("In-progress visits should carry clinician notes.");
  }

  if (appointment.status === "COMPLETED" && !appointment.notes?.trim()) {
    blockers.push("Completed visits need closing notes.");
  }

  if (appointment.status === "SCHEDULED" && hoursToVisit < 0) {
    warnings.push("This scheduled appointment is already overdue.");
  }

  if (
    appointment.status === "SCHEDULED" &&
    hoursToVisit <= 2 &&
    !appointment.reason?.trim()
  ) {
    blockers.push("Near-term appointments need a recorded visit reason.");
  }

  return {
    appointment: {
      id: appointment.id,
      appointmentNo: appointment.appointmentNo,
      status: appointment.status,
      scheduledAt: appointment.scheduledAt,
      doctorName: appointment.doctor?.fullName ?? null,
      patientName: appointment.patient?.fullName ?? null,
    },
    blockers,
    warnings,
    recommendedAction:
      blockers.length > 0
        ? "fix_visit_blockers"
        : appointment.status === "SCHEDULED" && hoursToVisit < 0
          ? "follow_up_overdue_visit"
          : appointment.status === "IN_PROGRESS"
            ? "complete_documentation"
            : "review_visit",
    metrics: {
      hoursToVisit,
      hasPatientPhone: Boolean(appointment.patient?.phone?.trim()),
      hasDoctorContact: Boolean(
        appointment.doctor?.phone?.trim() || appointment.doctor?.email?.trim(),
      ),
      hasNotes: Boolean(appointment.notes?.trim()),
    },
  };
}

export const clinicService = {
  async listDoctors(session: RequestSession) {
    return prisma.clinicDoctor.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        appointments: {
          orderBy: { scheduledAt: "desc" },
          take: 5,
        },
      },
      orderBy: { updatedAt: "desc" },
    });
  },

  async listPatients(session: RequestSession) {
    return prisma.clinicPatient.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        appointments: {
          include: {
            doctor: true,
          },
          orderBy: { scheduledAt: "desc" },
          take: 5,
        },
      },
      orderBy: { updatedAt: "desc" },
    });
  },

  async listAppointments(session: RequestSession) {
    return prisma.clinicAppointment.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        doctor: true,
        patient: true,
      },
      orderBy: [{ scheduledAt: "asc" }],
    });
  },

  async getSummary(session: RequestSession) {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const endOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
    );

    const [
      totalDoctors,
      totalPatients,
      activePatients,
      scheduledToday,
      pendingAppointments,
    ] = await Promise.all([
      prisma.clinicDoctor.count({ where: { tenantId: session.tenant.id } }),
      prisma.clinicPatient.count({ where: { tenantId: session.tenant.id } }),
      prisma.clinicPatient.count({
        where: { tenantId: session.tenant.id, status: "ACTIVE" },
      }),
      prisma.clinicAppointment.count({
        where: {
          tenantId: session.tenant.id,
          scheduledAt: {
            gte: startOfToday,
            lt: endOfToday,
          },
        },
      }),
      prisma.clinicAppointment.count({
        where: { tenantId: session.tenant.id, status: "SCHEDULED" },
      }),
    ]);

    return {
      totalDoctors,
      totalPatients,
      activePatients,
      scheduledToday,
      pendingAppointments,
    };
  },
  async getOpsQueue(session: RequestSession) {
    const [doctors, patients, appointments] = await Promise.all([
      prisma.clinicDoctor.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.clinicPatient.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.clinicAppointment.findMany({
        where: { tenantId: session.tenant.id },
        include: { doctor: true, patient: true },
        orderBy: [{ scheduledAt: "asc" }],
      }),
    ]);

    const doctorItems = doctors
      .map((doctor: any) => {
        const reasons: string[] = [];
        if (!doctor.phone?.trim() && !doctor.email?.trim()) {
          reasons.push("Doctor contact details are missing.");
        }
        if (doctor.consultationFee <= 0) {
          reasons.push("Consultation fee is not configured.");
        }
        if (!reasons.length) {
          return null;
        }
        return {
          id: doctor.id,
          kind: "doctor",
          title: doctor.fullName,
          priority: "medium",
          reasons,
          recommendedAction: "complete_roster_profile",
          updatedAt: doctor.updatedAt,
        };
      })
      .filter(Boolean);

    const patientItems = patients
      .map((patient: any) => {
        const reasons: string[] = [];
        if (!patient.phone?.trim()) {
          reasons.push("Patient phone is missing.");
        }
        if (!patient.bloodGroup?.trim()) {
          reasons.push("Blood group is missing.");
        }
        if (!reasons.length) {
          return null;
        }
        return {
          id: patient.id,
          kind: "patient",
          title: patient.fullName,
          priority: "medium",
          reasons,
          recommendedAction: "complete_patient_profile",
          updatedAt: patient.updatedAt,
        };
      })
      .filter(Boolean);

    const appointmentItems = appointments
      .map((appointment: any) => {
        const readiness = getAppointmentReadiness(appointment);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }
        return {
          id: appointment.id,
          kind: "appointment",
          title: appointment.appointmentNo,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : readiness.metrics.hoursToVisit < 0
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: appointment.updatedAt,
        };
      })
      .filter(Boolean);

    const items = [...doctorItems, ...patientItems, ...appointmentItems].sort(
      (left: any, right: any) =>
        +new Date(right.updatedAt) - +new Date(left.updatedAt),
    );

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical")
          .length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length,
      },
      items,
    };
  },
  async getAppointmentReadiness(
    session: RequestSession,
    appointmentId: string,
  ) {
    const appointment = await prisma.clinicAppointment.findFirst({
      where: { id: appointmentId, tenantId: session.tenant.id },
      include: { doctor: true, patient: true },
    });

    if (!appointment) {
      throw new Error("Clinic appointment not found.");
    }

    return getAppointmentReadiness(appointment);
  },

  async createDoctor(session: RequestSession, input: CreateClinicDoctorInput) {
    const created = await prisma.clinicDoctor.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.doctor.create",
        entityType: "clinic_doctor",
        entityId: created.id,
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "clinic",
      sourceRef: created.id,
      title: `Doctor added: ${created.fullName}`,
      content: `${created.fullName} joined the clinic roster in ${created.specialty}. Consultation fee is ${created.consultationFee}.`,
      tags: ["clinic", "doctor", created.specialty.toLowerCase()],
    });

    return created;
  },

  async createPatient(
    session: RequestSession,
    input: CreateClinicPatientInput,
  ) {
    const created = await prisma.clinicPatient.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        fullName: input.fullName,
        patientCode: input.patientCode,
        phone: input.phone,
        email: input.email,
        dateOfBirth: input.dateOfBirth
          ? new Date(input.dateOfBirth)
          : undefined,
        gender: input.gender,
        bloodGroup: input.bloodGroup,
        notes: input.notes,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.patient.create",
        entityType: "clinic_patient",
        entityId: created.id,
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "clinic",
      sourceRef: created.id,
      title: `Patient onboarded: ${created.fullName}`,
      content: `${created.fullName} was added with patient code ${created.patientCode}.${created.bloodGroup ? ` Blood group: ${created.bloodGroup}.` : ""}`,
      tags: ["clinic", "patient", "care-journey"],
    });

    return created;
  },

  async createAppointment(
    session: RequestSession,
    input: CreateClinicAppointmentInput,
  ) {
    const scheduledAt = new Date(input.scheduledAt);
    const [doctor, patient] = await Promise.all([
      prisma.clinicDoctor.findFirst({
        where: { id: input.doctorId, tenantId: session.tenant.id },
      }),
      prisma.clinicPatient.findFirst({
        where: { id: input.patientId, tenantId: session.tenant.id },
      }),
    ]);

    if (!doctor) {
      throw new Error("Clinic doctor not found.");
    }

    if (!patient) {
      throw new Error("Clinic patient not found.");
    }

    const conflictingAppointment = await prisma.clinicAppointment.findFirst({
      where: {
        tenantId: session.tenant.id,
        doctorId: doctor.id,
        scheduledAt,
        status: {
          notIn: ["CANCELLED", "COMPLETED", "NO_SHOW"],
        },
      },
    });

    if (conflictingAppointment) {
      throw new Error("Doctor already has an appointment at this time.");
    }

    const created = await prisma.clinicAppointment.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        doctorId: doctor.id,
        patientId: patient.id,
        appointmentNo: input.appointmentNo,
        scheduledAt,
        reason: input.reason,
        notes: input.notes,
      },
      include: {
        doctor: true,
        patient: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.appointment.create",
        entityType: "clinic_appointment",
        entityId: created.id,
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "clinic",
      sourceRef: created.id,
      title: `Appointment booked: ${created.appointmentNo}`,
      content: `Appointment ${created.appointmentNo} is scheduled for ${created.patient.fullName} with Dr. ${created.doctor.fullName} at ${created.scheduledAt.toISOString()}.`,
      tags: ["clinic", "appointment", "schedule"],
    });

    return created;
  },

  async updateAppointmentStatus(
    session: RequestSession,
    appointmentId: string,
    input: UpdateClinicAppointmentStatusInput,
  ) {
    const appointment = await prisma.clinicAppointment.findFirst({
      where: { id: appointmentId, tenantId: session.tenant.id },
    });

    if (!appointment) {
      throw new Error("Clinic appointment not found.");
    }

    const hydratedAppointment = await prisma.clinicAppointment.findFirst({
      where: { id: appointment.id, tenantId: session.tenant.id },
      include: { doctor: true, patient: true },
    });

    const readiness = hydratedAppointment
      ? getAppointmentReadiness({
          ...hydratedAppointment,
          status: input.status,
          notes: input.notes ?? hydratedAppointment.notes,
        })
      : null;

    if (
      readiness &&
      input.status === "COMPLETED" &&
      readiness.blockers.length > 0
    ) {
      throw new Error(readiness.blockers[0]!);
    }

    const updated = await prisma.clinicAppointment.update({
      where: { id: appointment.id },
      data: {
        status: input.status,
        notes: input.notes ?? appointment.notes,
      },
      include: {
        doctor: true,
        patient: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.appointment.update",
        entityType: "clinic_appointment",
        entityId: updated.id,
        payload: JSON.stringify({ status: updated.status }),
      },
    });

    await atmaIngestService.addCompanyKnowledge(session, {
      sourceModule: "clinic",
      sourceRef: updated.id,
      title: `Appointment ${updated.appointmentNo} moved to ${updated.status}`,
      content: `Appointment ${updated.appointmentNo} for ${updated.patient.fullName} with Dr. ${updated.doctor.fullName} is now ${updated.status}.`,
      tags: ["clinic", "appointment-status", updated.status.toLowerCase()],
    });

    return updated;
  },
  async getDoctorById(session: RequestSession, doctorId: string) {
    const doctor = await prisma.clinicDoctor.findFirst({
      where: { id: doctorId, tenantId: session.tenant.id },
      include: { appointments: { orderBy: { scheduledAt: "desc" }, take: 5 } },
    });
    if (!doctor) throw new Error("Clinic doctor not found.");
    return doctor;
  },
  async getPatientById(session: RequestSession, patientId: string) {
    const patient = await prisma.clinicPatient.findFirst({
      where: { id: patientId, tenantId: session.tenant.id },
      include: {
        appointments: {
          include: { doctor: true },
          orderBy: { scheduledAt: "desc" },
          take: 5,
        },
      },
    });
    if (!patient) throw new Error("Clinic patient not found.");
    return patient;
  },
  async getAppointmentById(session: RequestSession, appointmentId: string) {
    const appointment = await prisma.clinicAppointment.findFirst({
      where: { id: appointmentId, tenantId: session.tenant.id },
      include: { doctor: true, patient: true },
    });
    if (!appointment) throw new Error("Clinic appointment not found.");
    return appointment;
  },
  async updateDoctor(
    session: RequestSession,
    doctorId: string,
    input: UpdateClinicDoctorInput,
  ) {
    const doctor = await prisma.clinicDoctor.findFirst({
      where: { id: doctorId, tenantId: session.tenant.id },
    });
    if (!doctor) throw new Error("Clinic doctor not found.");
    const updated = await prisma.clinicDoctor.update({
      where: { id: doctor.id },
      data: { ...input, updatedAt: new Date() },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.doctor.update",
        entityType: "clinic_doctor",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });
    return updated;
  },
  async updatePatient(
    session: RequestSession,
    patientId: string,
    input: UpdateClinicPatientInput,
  ) {
    const patient = await prisma.clinicPatient.findFirst({
      where: { id: patientId, tenantId: session.tenant.id },
    });
    if (!patient) throw new Error("Clinic patient not found.");
    const updated = await prisma.clinicPatient.update({
      where: { id: patient.id },
      data: {
        fullName: input.fullName ?? patient.fullName,
        phone: input.phone === null ? null : (input.phone ?? patient.phone),
        email: input.email === null ? null : (input.email ?? patient.email),
        dateOfBirth:
          input.dateOfBirth === null
            ? null
            : input.dateOfBirth
              ? new Date(input.dateOfBirth)
              : patient.dateOfBirth,
        gender: input.gender === null ? null : (input.gender ?? patient.gender),
        bloodGroup:
          input.bloodGroup === null
            ? null
            : (input.bloodGroup ?? patient.bloodGroup),
        notes: input.notes === null ? null : (input.notes ?? patient.notes),
        status: input.status ?? patient.status,
        updatedAt: new Date(),
      },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.patient.update",
        entityType: "clinic_patient",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });
    return updated;
  },
  async updateAppointment(
    session: RequestSession,
    appointmentId: string,
    input: UpdateClinicAppointmentInput,
  ) {
    const appointment = await prisma.clinicAppointment.findFirst({
      where: { id: appointmentId, tenantId: session.tenant.id },
    });
    if (!appointment) throw new Error("Clinic appointment not found.");
    if (input.doctorId) {
      const doctor = await prisma.clinicDoctor.findFirst({
        where: { id: input.doctorId, tenantId: session.tenant.id },
      });
      if (!doctor) throw new Error("Clinic doctor not found.");
    }
    if (input.patientId) {
      const patient = await prisma.clinicPatient.findFirst({
        where: { id: input.patientId, tenantId: session.tenant.id },
      });
      if (!patient) throw new Error("Clinic patient not found.");
    }
    const updated = await prisma.clinicAppointment.update({
      where: { id: appointment.id },
      data: {
        doctorId: input.doctorId ?? appointment.doctorId,
        patientId: input.patientId ?? appointment.patientId,
        scheduledAt: input.scheduledAt
          ? new Date(input.scheduledAt)
          : appointment.scheduledAt,
        reason:
          input.reason === null ? null : (input.reason ?? appointment.reason),
        notes: input.notes === null ? null : (input.notes ?? appointment.notes),
        updatedAt: new Date(),
      },
      include: { doctor: true, patient: true },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.appointment.update",
        entityType: "clinic_appointment",
        entityId: updated.id,
        payload: JSON.stringify(input),
      },
    });
    return updated;
  },
  async deleteDoctor(session: RequestSession, doctorId: string) {
    const doctor = await prisma.clinicDoctor.findFirst({
      where: { id: doctorId, tenantId: session.tenant.id },
    });
    if (!doctor) throw new Error("Clinic doctor not found.");
    await prisma.clinicDoctor.delete({ where: { id: doctor.id } });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.doctor.delete",
        entityType: "clinic_doctor",
        entityId: doctorId,
      },
    });
    return { id: doctorId, deleted: true };
  },
  async deletePatient(session: RequestSession, patientId: string) {
    const patient = await prisma.clinicPatient.findFirst({
      where: { id: patientId, tenantId: session.tenant.id },
    });
    if (!patient) throw new Error("Clinic patient not found.");
    await prisma.clinicPatient.delete({ where: { id: patient.id } });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.patient.delete",
        entityType: "clinic_patient",
        entityId: patientId,
      },
    });
    return { id: patientId, deleted: true };
  },
  async deleteAppointment(session: RequestSession, appointmentId: string) {
    const appointment = await prisma.clinicAppointment.findFirst({
      where: { id: appointmentId, tenantId: session.tenant.id },
    });
    if (!appointment) throw new Error("Clinic appointment not found.");
    await prisma.clinicAppointment.delete({ where: { id: appointment.id } });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.appointment.delete",
        entityType: "clinic_appointment",
        entityId: appointmentId,
      },
    });
    return { id: appointmentId, deleted: true };
  },
  async duplicateDoctor(session: RequestSession, doctorId: string) {
    const doctor = await prisma.clinicDoctor.findFirst({
      where: { id: doctorId, tenantId: session.tenant.id },
    });
    if (!doctor) throw new Error("Clinic doctor not found.");
    const created = await prisma.clinicDoctor.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        fullName: `${doctor.fullName} (Copy)`,
        specialty: doctor.specialty,
        phone: doctor.phone,
        email: doctor.email,
        consultationFee: doctor.consultationFee,
        status: doctor.status,
      },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.doctor.duplicate",
        entityType: "clinic_doctor",
        entityId: created.id,
      },
    });
    return created;
  },
  async duplicatePatient(session: RequestSession, patientId: string) {
    const patient = await prisma.clinicPatient.findFirst({
      where: { id: patientId, tenantId: session.tenant.id },
    });
    if (!patient) throw new Error("Clinic patient not found.");
    const created = await prisma.clinicPatient.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        fullName: `${patient.fullName} (Copy)`,
        patientCode: `${patient.patientCode}-copy`,
        phone: patient.phone,
        email: patient.email,
        dateOfBirth: patient.dateOfBirth,
        gender: patient.gender,
        bloodGroup: patient.bloodGroup,
        notes: patient.notes,
        status: patient.status,
      },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.patient.duplicate",
        entityType: "clinic_patient",
        entityId: created.id,
      },
    });
    return created;
  },
  async duplicateAppointment(session: RequestSession, appointmentId: string) {
    const appointment = await prisma.clinicAppointment.findFirst({
      where: { id: appointmentId, tenantId: session.tenant.id },
      include: { doctor: true, patient: true },
    });
    if (!appointment) throw new Error("Clinic appointment not found.");
    const created = await prisma.clinicAppointment.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        doctorId: appointment.doctorId,
        patientId: appointment.patientId,
        appointmentNo: `${appointment.appointmentNo}-copy`,
        scheduledAt: new Date(
          appointment.scheduledAt.getTime() + 24 * 60 * 60 * 1000,
        ),
        reason: appointment.reason,
        notes: appointment.notes,
      },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.appointment.duplicate",
        entityType: "clinic_appointment",
        entityId: created.id,
      },
    });
    return created;
  },
  async exportData(session: RequestSession, format: "json" | "txt") {
    const [doctors, patients, appointments] = await Promise.all([
      prisma.clinicDoctor.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.clinicPatient.findMany({
        where: { tenantId: session.tenant.id },
        orderBy: { updatedAt: "desc" },
      }),
      prisma.clinicAppointment.findMany({
        where: { tenantId: session.tenant.id },
        include: { doctor: true, patient: true },
        orderBy: { scheduledAt: "desc" },
      }),
    ]);
    const payload = {
      doctors,
      patients,
      appointments,
      exportedAt: new Date().toISOString(),
    };
    if (format === "json")
      return {
        filename: "stepup-clinic-export.json",
        payload: JSON.stringify(payload, null, 2),
      };
    const lines: string[] = [
      `StepUp Clinic Export — ${new Date().toISOString()}`,
      `Doctors: ${doctors.length}`,
      `Patients: ${patients.length}`,
      `Appointments: ${appointments.length}`,
      "",
    ];
    lines.push("--- Doctors ---");
    for (const d of doctors)
      lines.push(`${d.fullName} | ${d.specialty} | Fee: ₹${d.consultationFee}`);
    lines.push("", "--- Patients ---");
    for (const p of patients)
      lines.push(`${p.fullName} | ${p.patientCode} | ${p.phone ?? "No phone"}`);
    lines.push("", "--- Appointments ---");
    for (const a of appointments)
      lines.push(
        `${a.appointmentNo} | ${a.patient.fullName} with Dr. ${a.doctor.fullName} | ${a.status} | ${a.scheduledAt.toISOString()}`,
      );
    return { filename: "stepup-clinic-export.txt", payload: lines.join("\n") };
  },
  async listInvoices(session: RequestSession) {
    return prisma.invoice.findMany({
      where: { tenantId: session.tenant.id, notes: { contains: "clinic" } },
      include: { items: true },
      orderBy: { issuedAt: "desc" },
    });
  },
  async createInvoice(
    session: RequestSession,
    input: CreateClinicInvoiceInput,
  ) {
    const subtotal = input.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0,
    );
    const created = await prisma.invoice.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        invoiceNumber: `CLINIC-${Date.now()}`,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        totalAmount: input.totalAmount || subtotal,
        subtotal: input.totalAmount || subtotal,
        notes: input.notes ? `${input.notes} | clinic` : "clinic",
        status: "DRAFT",
        items: {
          create: input.items.map((item) => ({
            tenantId: session.tenant.id,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: item.quantity * item.unitPrice,
          })),
        },
      },
      include: { items: true },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.invoice.create",
        entityType: "invoice",
        entityId: created.id,
      },
    });
    return created;
  },
  async listInventory(session: RequestSession) {
    return prisma.inventoryItem.findMany({
      where: {
        tenantId: session.tenant.id,
        category: { startsWith: "CLINIC" },
      },
      orderBy: { updatedAt: "desc" },
    });
  },
  async createInventory(
    session: RequestSession,
    input: CreateClinicInventoryInput,
  ) {
    const created = await prisma.inventoryItem.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input,
      },
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "clinic.inventory.create",
        entityType: "inventory_item",
        entityId: created.id,
      },
    });
    return created;
  },
};
