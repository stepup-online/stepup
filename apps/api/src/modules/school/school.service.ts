import { prisma } from "../../lib/prisma";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateSchoolAttendanceInput,
  CreateSchoolClassInput,
  CreateSchoolInvoiceInput,
  CreateSchoolInventoryInput,
  CreateSchoolScheduleInput,
  CreateSchoolStudentInput,
  UpdateSchoolClassInput,
  UpdateSchoolStudentInput
} from "./school.schema";

function daysSince(value: Date | string) {
  const time = value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Math.floor((Date.now() - time) / (1000 * 60 * 60 * 24));
}

function getStudentReadiness(student: any) {
  const blockers: string[] = [];
  const warnings: string[] = [];
  const recentAttendance = Array.isArray(student.attendance) ? student.attendance[0] : null;

  if (!student.classId) {
    blockers.push("Student is not assigned to a class.");
  }

  if (!student.parentName?.trim()) {
    warnings.push("Parent name is missing.");
  }

  if (!student.parentPhone?.trim()) {
    warnings.push("Parent phone is missing.");
  }

  if (student.feeBalance > 0) {
    warnings.push(`Fee balance is pending: ${student.feeBalance}.`);
  }

  if (!recentAttendance) {
    warnings.push("No attendance has been recorded yet.");
  } else if (daysSince(recentAttendance.attendanceDate) > 7) {
    warnings.push("Attendance has not been updated in more than 7 days.");
  }

  return {
    student: {
      id: student.id,
      fullName: student.fullName,
      admissionNo: student.admissionNo,
      status: student.status,
      feeBalance: student.feeBalance,
      classId: student.classId ?? null
    },
    blockers,
    warnings,
    recommendedAction:
      blockers.length > 0
        ? "assign_class"
        : student.feeBalance > 0
          ? "follow_up_fees"
          : !recentAttendance
            ? "record_attendance"
            : "review_student",
    metrics: {
      hasParentPhone: Boolean(student.parentPhone?.trim()),
      hasRecentAttendance: Boolean(recentAttendance),
      daysSinceAttendance: recentAttendance ? daysSince(recentAttendance.attendanceDate) : null
    }
  };
}

export const schoolService = {
  async listClasses(session: RequestSession) {
    return prisma.schoolClass.findMany({
      where: { tenantId: session.tenant.id },
      include: { students: true },
      orderBy: { updatedAt: "desc" }
    });
  },
  async listStudents(session: RequestSession) {
    return prisma.schoolStudent.findMany({
      where: { tenantId: session.tenant.id },
      include: {
        schoolClass: true,
        attendance: { orderBy: { attendanceDate: "desc" }, take: 5 }
      },
      orderBy: { updatedAt: "desc" }
    });
  },
  async getSummary(session: RequestSession) {
    const [classes, totalStudents, activeStudents, feeAggregation] = await Promise.all([
      prisma.schoolClass.count({ where: { tenantId: session.tenant.id } }),
      prisma.schoolStudent.count({ where: { tenantId: session.tenant.id } }),
      prisma.schoolStudent.count({ where: { tenantId: session.tenant.id, status: "ACTIVE" } }),
      prisma.schoolStudent.aggregate({
        where: { tenantId: session.tenant.id },
        _sum: { feeBalance: true }
      })
    ]);

    return {
      totalClasses: classes,
      totalStudents: totalStudents,
      activeStudents: activeStudents,
      feeDue: feeAggregation._sum.feeBalance || 0
    };
  },
  async getOpsQueue(session: RequestSession) {
    const [classes, students] = await Promise.all([
      prisma.schoolClass.findMany({
        where: { tenantId: session.tenant.id },
        include: { students: true },
        orderBy: { updatedAt: "desc" }
      }),
      prisma.schoolStudent.findMany({
        where: { tenantId: session.tenant.id },
        include: {
          schoolClass: true,
          attendance: { orderBy: { attendanceDate: "desc" }, take: 5 }
        },
        orderBy: { updatedAt: "desc" }
      })
    ]);

    const classItems = classes
      .map((schoolClass: any) => {
        const reasons: string[] = [];
        if (!schoolClass.classTeacher?.trim()) {
          reasons.push("Class teacher is not assigned.");
        }
        if (!schoolClass.students.length) {
          reasons.push("No students are enrolled in this class.");
        }
        if (!reasons.length) {
          return null;
        }
        return {
          id: schoolClass.id,
          kind: "class",
          title: `${schoolClass.name}${schoolClass.section ? `-${schoolClass.section}` : ""}`,
          priority: !schoolClass.classTeacher?.trim() ? "high" : "medium",
          reasons,
          recommendedAction: !schoolClass.classTeacher?.trim() ? "assign_teacher" : "enroll_students",
          updatedAt: schoolClass.updatedAt
        };
      })
      .filter(Boolean);

    const studentItems = students
      .map((student: any) => {
        const readiness = getStudentReadiness(student);
        const reasons = [...readiness.blockers, ...readiness.warnings];
        if (!reasons.length) {
          return null;
        }
        return {
          id: student.id,
          kind: "student",
          title: student.fullName,
          priority:
            readiness.blockers.length > 0
              ? "critical"
              : student.feeBalance > 0
                ? "high"
                : "medium",
          reasons,
          recommendedAction: readiness.recommendedAction,
          updatedAt: student.updatedAt
        };
      })
      .filter(Boolean);

    const items = [...classItems, ...studentItems].sort(
      (left: any, right: any) => +new Date(right.updatedAt) - +new Date(left.updatedAt)
    );

    return {
      summary: {
        total: items.length,
        critical: items.filter((item: any) => item.priority === "critical").length,
        high: items.filter((item: any) => item.priority === "high").length,
        medium: items.filter((item: any) => item.priority === "medium").length
      },
      items
    };
  },
  async getStudentReadiness(session: RequestSession, studentId: string) {
    const student = await prisma.schoolStudent.findFirst({
      where: { id: studentId, tenantId: session.tenant.id },
      include: {
        schoolClass: true,
        attendance: { orderBy: { attendanceDate: "desc" }, take: 5 }
      }
    });

    if (!student) {
      throw new Error("School student not found.");
    }

    return getStudentReadiness(student);
  },
  async createClass(session: RequestSession, input: CreateSchoolClassInput) {
    const created = await prisma.schoolClass.create({
      data: { tenantId: session.tenant.id, createdBy: session.user.id, ...input }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "school.class.create",
        entityType: "school_class",
        entityId: created.id
      }
    });
    return created;
  },
  async createStudent(session: RequestSession, input: CreateSchoolStudentInput) {
    const created = await prisma.schoolStudent.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        fullName: input.fullName,
        admissionNo: input.admissionNo,
        parentName: input.parentName,
        parentPhone: input.parentPhone,
        classId: input.classId,
        feeBalance: input.feeBalance
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "school.student.create",
        entityType: "school_student",
        entityId: created.id
      }
    });
    return created;
  },
  async markAttendance(session: RequestSession, input: CreateSchoolAttendanceInput) {
    const student = await prisma.schoolStudent.findFirst({
      where: { id: input.studentId, tenantId: session.tenant.id }
    });
    if (!student) {
      throw new Error("School student not found.");
    }
    const created = await prisma.schoolAttendance.create({
      data: {
        tenantId: session.tenant.id,
        studentId: student.id,
        attendanceDate: input.attendanceDate ? new Date(input.attendanceDate) : new Date(),
        status: input.status,
        notes: input.notes,
        createdBy: session.user.id
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "school.attendance.create",
        entityType: "school_attendance",
        entityId: created.id
      }
    });
    return created;
  },
  async getClassById(session: RequestSession, classId: string) {
    const schoolClass = await prisma.schoolClass.findFirst({ where: { id: classId, tenantId: session.tenant.id }, include: { students: true } });
    if (!schoolClass) throw new Error("School class not found.");
    return schoolClass;
  },
  async getStudentById(session: RequestSession, studentId: string) {
    const student = await prisma.schoolStudent.findFirst({
      where: { id: studentId, tenantId: session.tenant.id },
      include: { schoolClass: true, attendance: { orderBy: { attendanceDate: "desc" }, take: 5 } }
    });
    if (!student) throw new Error("School student not found.");
    return student;
  },
  async updateClass(session: RequestSession, classId: string, input: UpdateSchoolClassInput) {
    const schoolClass = await prisma.schoolClass.findFirst({ where: { id: classId, tenantId: session.tenant.id } });
    if (!schoolClass) throw new Error("School class not found.");
    const updated = await prisma.schoolClass.update({
      where: { id: schoolClass.id },
      data: { ...input, updatedAt: new Date() }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "school.class.update", entityType: "school_class", entityId: updated.id, payload: JSON.stringify(input) } });
    return updated;
  },
  async updateStudent(session: RequestSession, studentId: string, input: UpdateSchoolStudentInput) {
    const student = await prisma.schoolStudent.findFirst({ where: { id: studentId, tenantId: session.tenant.id } });
    if (!student) throw new Error("School student not found.");
    const updated = await prisma.schoolStudent.update({
      where: { id: student.id },
      data: {
        fullName: input.fullName ?? student.fullName,
        admissionNo: input.admissionNo ?? student.admissionNo,
        parentName: input.parentName === null ? null : input.parentName ?? student.parentName,
        parentPhone: input.parentPhone === null ? null : input.parentPhone ?? student.parentPhone,
        classId: input.classId === null ? null : input.classId ?? student.classId,
        feeBalance: input.feeBalance ?? student.feeBalance,
        updatedAt: new Date()
      },
      include: { schoolClass: true, attendance: { orderBy: { attendanceDate: "desc" }, take: 5 } }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "school.student.update", entityType: "school_student", entityId: updated.id, payload: JSON.stringify(input) } });
    return updated;
  },
  async deleteClass(session: RequestSession, classId: string) {
    const schoolClass = await prisma.schoolClass.findFirst({ where: { id: classId, tenantId: session.tenant.id } });
    if (!schoolClass) throw new Error("School class not found.");
    await prisma.schoolClass.delete({ where: { id: schoolClass.id } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "school.class.delete", entityType: "school_class", entityId: classId } });
    return { id: classId, deleted: true };
  },
  async deleteStudent(session: RequestSession, studentId: string) {
    const student = await prisma.schoolStudent.findFirst({ where: { id: studentId, tenantId: session.tenant.id } });
    if (!student) throw new Error("School student not found.");
    await prisma.schoolStudent.delete({ where: { id: student.id } });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "school.student.delete", entityType: "school_student", entityId: studentId } });
    return { id: studentId, deleted: true };
  },
  async duplicateClass(session: RequestSession, classId: string) {
    const schoolClass = await prisma.schoolClass.findFirst({ where: { id: classId, tenantId: session.tenant.id } });
    if (!schoolClass) throw new Error("School class not found.");
    const created = await prisma.schoolClass.create({
      data: { tenantId: session.tenant.id, createdBy: session.user.id, name: `${schoolClass.name} (Copy)`, section: schoolClass.section, academicYear: schoolClass.academicYear, classTeacher: schoolClass.classTeacher }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "school.class.duplicate", entityType: "school_class", entityId: created.id } });
    return created;
  },
  async duplicateStudent(session: RequestSession, studentId: string) {
    const student = await prisma.schoolStudent.findFirst({ where: { id: studentId, tenantId: session.tenant.id } });
    if (!student) throw new Error("School student not found.");
    const created = await prisma.schoolStudent.create({
      data: { tenantId: session.tenant.id, createdBy: session.user.id, fullName: `${student.fullName} (Copy)`, admissionNo: `${student.admissionNo}-copy`, parentName: student.parentName, parentPhone: student.parentPhone, classId: student.classId, feeBalance: student.feeBalance, status: student.status }
    });
    await prisma.auditLog.create({ data: { tenantId: session.tenant.id, actorId: session.user.id, action: "school.student.duplicate", entityType: "school_student", entityId: created.id } });
    return created;
  },
  async exportData(session: RequestSession, format: "json" | "txt") {
    const [classes, students] = await Promise.all([
      prisma.schoolClass.findMany({ where: { tenantId: session.tenant.id }, include: { students: true }, orderBy: { updatedAt: "desc" } }),
      prisma.schoolStudent.findMany({ where: { tenantId: session.tenant.id }, include: { schoolClass: true, attendance: { orderBy: { attendanceDate: "desc" }, take: 5 } }, orderBy: { updatedAt: "desc" } })
    ]);
    const payload = { classes, students, exportedAt: new Date().toISOString() };
    if (format === "json") return { filename: "stepup-school-export.json", payload: JSON.stringify(payload, null, 2) };
    const lines: string[] = [`StepUp School Export — ${new Date().toISOString()}`, `Classes: ${classes.length}`, `Students: ${students.length}`, ""];
    lines.push("--- Classes ---");
    for (const c of classes) {
      lines.push(`${c.name}${c.section ? `-${c.section}` : ""} | Year: ${c.academicYear} | Students: ${c.students.length}`);
    }
    lines.push("", "--- Students ---");
    for (const s of students) {
      lines.push(`${s.fullName} | ${s.admissionNo} | Class: ${s.schoolClass?.name ?? "Unassigned"} | Fee: ₹${s.feeBalance}`);
    }
    return { filename: "stepup-school-export.txt", payload: lines.join("\n") };
  },
  async listInvoices(session: RequestSession) {
    return prisma.invoice.findMany({
      where: { tenantId: session.tenant.id, notes: { contains: "school" } },
      include: { items: true },
      orderBy: { issuedAt: "desc" }
    });
  },
  async createInvoice(session: RequestSession, input: CreateSchoolInvoiceInput) {
    const subtotal = input.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const created = await prisma.invoice.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        invoiceNumber: `SCH-${Date.now()}`,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        totalAmount: input.totalAmount || subtotal,
        subtotal: input.totalAmount || subtotal,
        notes: input.notes ? `${input.notes} | school` : "school",
        status: "DRAFT",
        items: {
          create: input.items.map((item) => ({
            tenantId: session.tenant.id,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: item.quantity * item.unitPrice
          }))
        }
      },
      include: { items: true }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "school.invoice.create",
        entityType: "invoice",
        entityId: created.id
      }
    });
    return created;
  },
  async listInventory(session: RequestSession) {
    return prisma.inventoryItem.findMany({
      where: { tenantId: session.tenant.id, category: { startsWith: "SCHOOL" } },
      orderBy: { updatedAt: "desc" }
    });
  },
  async createInventory(session: RequestSession, input: CreateSchoolInventoryInput) {
    const created = await prisma.inventoryItem.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        ...input
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "school.inventory.create",
        entityType: "inventory_item",
        entityId: created.id
      }
    });
    return created;
  },
  async listSchedule(session: RequestSession) {
    return prisma.calendarEvent.findMany({
      where: { tenantId: session.tenant.id, calendarName: "School Schedule" },
      orderBy: { startAt: "asc" }
    });
  },
  async createSchedule(session: RequestSession, input: CreateSchoolScheduleInput) {
    const created = await prisma.calendarEvent.create({
      data: {
        tenantId: session.tenant.id,
        createdBy: session.user.id,
        calendarName: "School Schedule",
        title: input.title,
        description: input.description,
        startAt: new Date(input.startAt),
        endAt: new Date(input.endAt),
        location: input.location,
        attendees: input.classIds ? JSON.stringify(input.classIds) : undefined
      }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "school.schedule.create",
        entityType: "calendar_event",
        entityId: created.id
      }
    });
    return created;
  }
};
