import { prisma } from "../../lib/prisma";
import { atmaIngestService } from "../atma/atma-ingest.service";
import type { RequestSession } from "../../types/fastify";
import type {
  CreateCourseInput,
  CreateEnrollmentInput,
  ExportCourseQueryInput,
  UpdateCourseInput,
  UpdateCourseStatusInput,
  UpdateEnrollmentInput
} from "./learning.schema";

const db = prisma;

type QuizQuestion = {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
};

function normalizeStringList(value: unknown) {
  if (Array.isArray(value)) {
    return value
      .map((item) => (typeof item === "string" ? item.trim() : ""))
      .filter(Boolean);
  }

  if (typeof value === "string") {
    return value
      .split(/[\n,]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  return [] as string[];
}

export function normalizeQuizQuestions(value: unknown) {
  if (!Array.isArray(value)) {
    return [] as QuizQuestion[];
  }

  return value
    .map((item) => {
      if (!item || typeof item !== "object") {
        return null;
      }
      const question = item as Record<string, unknown>;
      const prompt = String(question.prompt ?? "").trim();
      const options = normalizeStringList(question.options);
      const correctIndex = Number(question.correctIndex ?? 0);
      const explanation = typeof question.explanation === "string" ? question.explanation.trim() : "";
      if (!prompt || options.length < 2 || correctIndex < 0 || correctIndex >= options.length) {
        return null;
      }
      return {
        prompt,
        options,
        correctIndex,
        ...(explanation ? { explanation } : {})
      } satisfies QuizQuestion;
    })
    .filter((item): item is QuizQuestion => Boolean(item));
}

function buildEnrollmentWorkflow(enrollment: any) {
  return {
    canComplete: enrollment.status === "IN_PROGRESS" && enrollment.progress >= 100,
    needsFollowUp: enrollment.status === "IN_PROGRESS" && enrollment.progress < 50,
    blocker:
      enrollment.status === "IN_PROGRESS" && enrollment.progress < 100
        ? "Learner progress must reach 100% before completion."
        : null
  };
}

function buildLessonWorkflow(lesson: any) {
  const hasContent = Boolean(lesson.content?.trim()) || Boolean(lesson.summary?.trim());
  return {
    hasContent,
    isPublishReady: lesson.status === "DRAFT" && hasContent,
    blocker:
      lesson.status === "DRAFT" && !hasContent
        ? "Add lesson content or a summary before publishing."
        : null
  };
}

function buildQuizWorkflow(quiz: any) {
  const questions = normalizeQuizQuestions(quiz.questions);
  return {
    hasQuestions: questions.length > 0,
    isPublishReady: quiz.status === "DRAFT" && questions.length > 0,
    blocker:
      quiz.status === "DRAFT" && !questions.length
        ? "Add quiz questions before publishing."
        : null
  };
}

function buildAssignmentWorkflow(assignment: any) {
  const dueAt = assignment.dueAt ? new Date(assignment.dueAt) : null;
  const isOverdue = Boolean(dueAt && dueAt.getTime() < Date.now() && assignment.status !== "GRADED");
  return {
    isOverdue,
    needsGrading: assignment.status === "SUBMITTED",
    canComplete: assignment.status === "GRADED",
    blocker:
      assignment.status === "ASSIGNED"
        ? "Assignment still needs to be submitted."
        : assignment.status === "SUBMITTED"
          ? "Grade this assignment before marking it complete."
          : null
  };
}

function buildCertificateWorkflow(certificate: any) {
  return {
    isRevoked: certificate.status === "REVOKED",
    isActive: certificate.status === "ISSUED",
    blocker: certificate.status === "REVOKED" ? "Certificate has been revoked." : null
  };
}

function serializeEnrollment(enrollment: any) {
  return {
    ...enrollment,
    workflow: buildEnrollmentWorkflow(enrollment)
  };
}

function serializeLesson(lesson: any) {
  return {
    ...lesson,
    workflow: buildLessonWorkflow(lesson)
  };
}

function serializeQuiz(quiz: any) {
  return {
    ...quiz,
    questions: normalizeQuizQuestions(quiz.questions),
    workflow: buildQuizWorkflow(quiz)
  };
}

function serializeAssignment(assignment: any) {
  return {
    ...assignment,
    workflow: buildAssignmentWorkflow(assignment)
  };
}

function serializeCertificate(certificate: any) {
  return {
    ...certificate,
    workflow: buildCertificateWorkflow(certificate)
  };
}

export function buildLearningAnalytics(course: any) {
  const lessons = course.lessons ?? [];
  const quizzes = course.quizzes ?? [];
  const assignments = course.assignments ?? [];
  const certificates = course.certificates ?? [];
  const quizAttempts = quizzes.flatMap((quiz: any) => quiz.attempts ?? []);

  const avgQuizScore = quizAttempts.length
    ? Number((quizAttempts.reduce((sum: number, attempt: any) => sum + Number(attempt.score ?? 0), 0) / quizAttempts.length).toFixed(1))
    : 0;
  const passRate = quizAttempts.length
    ? Number(
        ((quizAttempts.filter((attempt: any) => attempt.passed).length / quizAttempts.length) * 100).toFixed(1)
      )
    : 0;

  return {
    lessons: {
      total: lessons.length,
      published: lessons.filter((lesson: any) => lesson.status === "ACTIVE").length,
      draft: lessons.filter((lesson: any) => lesson.status === "DRAFT").length
    },
    quizzes: {
      total: quizzes.length,
      published: quizzes.filter((quiz: any) => quiz.status === "ACTIVE").length,
      attempts: quizAttempts.length,
      averageScore: avgQuizScore,
      passRate
    },
    assignments: {
      total: assignments.length,
      submitted: assignments.filter((assignment: any) => assignment.status === "SUBMITTED").length,
      graded: assignments.filter((assignment: any) => assignment.status === "GRADED").length,
      overdue: assignments.filter((assignment: any) => buildAssignmentWorkflow(assignment).isOverdue).length
    },
    certificates: {
      total: certificates.length,
      issued: certificates.filter((certificate: any) => certificate.status === "ISSUED").length,
      revoked: certificates.filter((certificate: any) => certificate.status === "REVOKED").length
    },
    completionRate: course.enrollments.length
      ? Number(
          (
            (course.enrollments.filter((enrollment: any) => enrollment.status === "COMPLETED").length /
              course.enrollments.length) *
            100
          ).toFixed(1)
        )
      : 0,
    averageProgress: course.enrollments.length
      ? Math.round(
          course.enrollments.reduce((sum: number, enrollment: any) => sum + Number(enrollment.progress ?? 0), 0) /
            course.enrollments.length
        )
      : 0
  };
}

function csvEscape(value: unknown) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

function buildCourseExport(course: any, report: any, format: ExportCourseQueryInput["format"]) {
  const payload = {
    course: {
      id: course.id,
      title: course.title,
      category: course.category,
      level: course.level,
      status: course.status,
      durationMins: course.durationMins,
      description: course.description
    },
    report
  };

  if (format === "json") {
    return JSON.stringify(payload, null, 2);
  }

  if (format === "csv") {
    const rows = [
      ["type", "title", "category", "level", "status", "enrollments", "completed", "averageProgress"],
      [
        "course",
        course.title,
        course.category,
        course.level,
        course.status,
        report.totals.enrollments,
        report.totals.completedEnrollments,
        report.totals.averageProgress
      ],
      ["type", "learnerName", "learnerEmail", "status", "progress", "completedAt"],
      ...report.enrollments.map((enrollment: any) => [
        "enrollment",
        enrollment.learnerName,
        enrollment.learnerEmail ?? "",
        enrollment.status,
        enrollment.progress,
        enrollment.completedAt ? new Date(enrollment.completedAt).toISOString() : ""
      ])
    ];

    return rows.map((row) => row.map(csvEscape).join(",")).join("\n");
  }

  return [
    `Course: ${course.title}`,
    `Category: ${course.category}`,
    `Level: ${course.level}`,
    `Status: ${course.status}`,
    `Duration: ${course.durationMins} minutes`,
    `Enrollments: ${report.totals.enrollments}`,
    `Completed enrollments: ${report.totals.completedEnrollments}`,
    `Average progress: ${report.totals.averageProgress}%`,
    `Lessons: ${report.totals.lessons}`,
    `Quizzes: ${report.totals.quizzes}`,
    `Assignments: ${report.totals.assignments}`,
    `Certificates: ${report.totals.certificates}`,
    "",
    ...report.enrollments.map(
      (enrollment: any) =>
        `${enrollment.learnerName} | ${enrollment.learnerEmail ?? "No email"} | ${enrollment.status} | ${enrollment.progress}%`
    )
  ].join("\n");
}

function buildCertificateNumber(course: any, enrollment: any) {
  const courseFragment = course.id.slice(-6).toUpperCase();
  const enrollmentFragment = enrollment.id.slice(-6).toUpperCase();
  return `CERT-${courseFragment}-${enrollmentFragment}`;
}

export const learningService = {
  async listOverview(session: RequestSession, filters: { status?: string; level?: string }) {
    const courses = await db.learningCourse.findMany({
      where: {
        tenantId: session.tenant.id,
        status: filters.status || undefined,
        level: filters.level || undefined
      },
      include: {
        enrollments: { orderBy: { updatedAt: "desc" } },
        lessons: { orderBy: [{ orderIndex: "asc" }, { updatedAt: "desc" }] },
        quizzes: {
          orderBy: [{ updatedAt: "desc" }],
          include: { attempts: { orderBy: [{ attemptedAt: "desc" }] } }
        },
        assignments: { orderBy: [{ updatedAt: "desc" }] },
        certificates: { orderBy: [{ issuedAt: "desc" }] }
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const items = courses.map((course: any) => ({
      ...course,
      enrollments: course.enrollments.map(serializeEnrollment),
      lessons: course.lessons.map(serializeLesson),
      quizzes: course.quizzes.map(serializeQuiz),
      assignments: course.assignments.map(serializeAssignment),
      certificates: course.certificates.map(serializeCertificate),
      analytics: buildLearningAnalytics(course)
    }));

    const allEnrollments = items.flatMap((course: any) => course.enrollments);

    return {
      items,
      meta: {
        courses: items.length,
        enrollments: allEnrollments.length,
        activeCourses: items.filter((course: any) => course.status === "ACTIVE").length,
        completedEnrollments: allEnrollments.filter((enrollment: any) => enrollment.status === "COMPLETED").length,
        lessons: items.reduce((sum: number, course: any) => sum + course.analytics.lessons.total, 0),
        quizzes: items.reduce((sum: number, course: any) => sum + course.analytics.quizzes.total, 0),
        assignments: items.reduce((sum: number, course: any) => sum + course.analytics.assignments.total, 0),
        certificates: items.reduce((sum: number, course: any) => sum + course.analytics.certificates.total, 0)
      }
    };
  },

  async getCourseReport(session: RequestSession, courseId: string) {
    const course = await db.learningCourse.findFirst({
      where: { id: courseId, tenantId: session.tenant.id },
      include: {
        enrollments: {
          orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }]
        },
        lessons: {
          orderBy: [{ orderIndex: "asc" }, { updatedAt: "desc" }]
        },
        quizzes: {
          orderBy: [{ updatedAt: "desc" }],
          include: {
            attempts: {
              orderBy: [{ attemptedAt: "desc" }]
            }
          }
        },
        assignments: {
          orderBy: [{ updatedAt: "desc" }]
        },
        certificates: {
          orderBy: [{ issuedAt: "desc" }]
        }
      }
    });

    if (!course) {
      throw new Error("Course not found.");
    }

    const lessons = course.lessons.map(serializeLesson);
    const quizzes = course.quizzes.map(serializeQuiz);
    const assignments = course.assignments.map(serializeAssignment);
    const certificates = course.certificates.map(serializeCertificate);
    const enrollments = course.enrollments.map(serializeEnrollment);
    const analytics = buildLearningAnalytics(course);
    const quizAttempts = quizzes.flatMap((quiz: any) => quiz.attempts ?? []);

    return {
      course: {
        id: course.id,
        title: course.title,
        category: course.category,
        level: course.level,
        status: course.status,
        durationMins: course.durationMins,
        description: course.description
      },
      totals: {
        enrollments: enrollments.length,
        activeEnrollments: enrollments.filter((enrollment: any) => enrollment.status === "IN_PROGRESS").length,
        completedEnrollments: enrollments.filter((enrollment: any) => enrollment.status === "COMPLETED").length,
        droppedEnrollments: enrollments.filter((enrollment: any) => enrollment.status === "DROPPED").length,
        averageProgress: analytics.averageProgress,
        lessons: lessons.length,
        publishedLessons: lessons.filter((lesson: any) => lesson.status === "ACTIVE").length,
        quizzes: quizzes.length,
        publishedQuizzes: quizzes.filter((quiz: any) => quiz.status === "ACTIVE").length,
        assignments: assignments.length,
        overdueAssignments: assignments.filter((assignment: any) => assignment.workflow.isOverdue).length,
        certificates: certificates.length,
        issuedCertificates: certificates.filter((certificate: any) => certificate.status === "ISSUED").length,
        quizAttempts: quizAttempts.length,
        averageQuizScore: analytics.quizzes.averageScore,
        quizPassRate: analytics.quizzes.passRate,
        completionRate: analytics.completionRate
      },
      statusMix: {
        enrolled: enrollments.filter((enrollment: any) => enrollment.status === "ENROLLED").length,
        inProgress: enrollments.filter((enrollment: any) => enrollment.status === "IN_PROGRESS").length,
        completed: enrollments.filter((enrollment: any) => enrollment.status === "COMPLETED").length,
        dropped: enrollments.filter((enrollment: any) => enrollment.status === "DROPPED").length
      },
      lessonMix: {
        draft: lessons.filter((lesson: any) => lesson.status === "DRAFT").length,
        active: lessons.filter((lesson: any) => lesson.status === "ACTIVE").length,
        archived: lessons.filter((lesson: any) => lesson.status === "ARCHIVED").length
      },
      quizMix: {
        draft: quizzes.filter((quiz: any) => quiz.status === "DRAFT").length,
        active: quizzes.filter((quiz: any) => quiz.status === "ACTIVE").length,
        archived: quizzes.filter((quiz: any) => quiz.status === "ARCHIVED").length
      },
      assignmentMix: {
        assigned: assignments.filter((assignment: any) => assignment.status === "ASSIGNED").length,
        submitted: assignments.filter((assignment: any) => assignment.status === "SUBMITTED").length,
        graded: assignments.filter((assignment: any) => assignment.status === "GRADED").length,
        overdue: assignments.filter((assignment: any) => assignment.workflow.isOverdue).length
      },
      certificateMix: {
        issued: certificates.filter((certificate: any) => certificate.status === "ISSUED").length,
        revoked: certificates.filter((certificate: any) => certificate.status === "REVOKED").length
      },
      enrollments: enrollments.slice(0, 12),
      lessons: lessons.slice(0, 12),
      quizzes: quizzes.slice(0, 12),
      assignments: assignments.slice(0, 12),
      certificates: certificates.slice(0, 12),
      quizAttempts: quizAttempts.slice(0, 12)
    };
  },

  async exportCourse(session: RequestSession, courseId: string, format: ExportCourseQueryInput["format"]) {
    const report = await this.getCourseReport(session, courseId);
    return buildCourseExport(report.course, report, format);
  },

  async createCourse(session: RequestSession, input: CreateCourseInput) {
    const created = await db.learningCourse.create({
      data: { tenantId: session.tenant.id, ...input, createdBy: session.user.id }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "learning.course.create",
        entityType: "learning_course",
        entityId: created.id
      }
    });
    return created;
  },

  async updateCourse(session: RequestSession, courseId: string, input: UpdateCourseInput) {
    const existing = await db.learningCourse.findFirst({
      where: { id: courseId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Course not found.");
    }

    const updated = await db.learningCourse.update({
      where: { id: existing.id },
      data: {
        title: input.title ?? existing.title,
        category: input.category ?? existing.category,
        level: input.level ?? existing.level,
        description: input.description === undefined ? existing.description : input.description,
        durationMins: input.durationMins ?? existing.durationMins
      }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "learning.course.update",
        entityType: "learning_course",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async updateCourseStatus(session: RequestSession, courseId: string, input: UpdateCourseStatusInput) {
    const existing = await db.learningCourse.findFirst({
      where: { id: courseId, tenantId: session.tenant.id },
      include: {
        enrollments: true
      }
    });
    if (!existing) {
      throw new Error("Course not found.");
    }

    if (input.status === "ARCHIVED") {
      const activeEnrollments = existing.enrollments.filter((enrollment: any) =>
        ["ENROLLED", "IN_PROGRESS"].includes(enrollment.status)
      );
      if (activeEnrollments.length > 0) {
        throw new Error("Complete or drop active enrollments before archiving this course.");
      }
    }

    const updated = await db.learningCourse.update({
      where: { id: existing.id },
      data: { status: input.status }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "learning.course.status",
        entityType: "learning_course",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async duplicateCourse(session: RequestSession, courseId: string) {
    const existing = await db.learningCourse.findFirst({
      where: { id: courseId, tenantId: session.tenant.id },
      include: {
        lessons: true,
        quizzes: true,
        assignments: true
      }
    });
    if (!existing) {
      throw new Error("Course not found.");
    }

    const created = await db.learningCourse.create({
      data: {
        tenantId: session.tenant.id,
        title: `${existing.title} Copy`,
        category: existing.category,
        level: existing.level,
        description: existing.description,
        durationMins: existing.durationMins,
        status: "ACTIVE",
        createdBy: session.user.id
      }
    });

    await db.learningLesson.createMany({
      data: existing.lessons.map((lesson) => ({
        tenantId: session.tenant.id,
        courseId: created.id,
        title: lesson.title,
        summary: lesson.summary,
        content: lesson.content,
        orderIndex: lesson.orderIndex,
        durationMins: lesson.durationMins,
        status: lesson.status,
        createdBy: session.user.id
      }))
    });
    await db.learningQuiz.createMany({
      data: existing.quizzes.map((quiz) => ({
        tenantId: session.tenant.id,
        courseId: created.id,
        title: quiz.title,
        description: quiz.description,
        questions: quiz.questions as any,
        passScore: quiz.passScore,
        status: quiz.status,
        createdBy: session.user.id
      }))
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "learning.course.duplicate",
        entityType: "learning_course",
        entityId: created.id,
        payload: JSON.stringify({ sourceCourseId: existing.id })
      }
    });

    return created;
  },

  async deleteCourse(session: RequestSession, courseId: string) {
    const existing = await db.learningCourse.findFirst({
      where: { id: courseId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Course not found.");
    }

    await db.learningCourse.delete({
      where: { id: existing.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "learning.course.delete",
        entityType: "learning_course",
        entityId: existing.id
      }
    });
  },

  async createEnrollment(session: RequestSession, input: CreateEnrollmentInput) {
    const course = await db.learningCourse.findFirst({ where: { id: input.courseId, tenantId: session.tenant.id } });
    if (!course) {
      throw new Error("Course not found.");
    }
    const created = await db.learningEnrollment.create({
      data: { tenantId: session.tenant.id, ...input, courseId: course.id }
    });
    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "learning.enrollment.create",
        entityType: "learning_enrollment",
        entityId: created.id
      }
    });
    await atmaIngestService.addPersonalMemory(session, {
      source: "LEARNING",
      title: `Enrolled in ${course.title}`,
      content: `${created.learnerName} enrolled in ${course.title}.`,
      tags: ["learning", course.category.toLowerCase()]
    });
    return created;
  },

  async deleteEnrollment(session: RequestSession, enrollmentId: string) {
    const existing = await db.learningEnrollment.findFirst({
      where: { id: enrollmentId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Enrollment not found.");
    }

    await db.learningEnrollment.delete({
      where: { id: existing.id }
    });

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "learning.enrollment.delete",
        entityType: "learning_enrollment",
        entityId: existing.id
      }
    });
  },

  async updateEnrollment(session: RequestSession, enrollmentId: string, input: UpdateEnrollmentInput) {
    const existing = await db.learningEnrollment.findFirst({
      where: { id: enrollmentId, tenantId: session.tenant.id },
      include: {
        course: true
      }
    });
    if (!existing) {
      throw new Error("Enrollment not found.");
    }

    if (input.status === "COMPLETED" && input.progress < 100) {
      throw new Error("Progress must reach 100 before marking this enrollment completed.");
    }

    const updated = await db.learningEnrollment.update({
      where: { id: existing.id },
      data: {
        progress: input.progress,
        status: input.status,
        learnerEmail: input.learnerEmail ?? existing.learnerEmail,
        completedAt: input.status === "COMPLETED" ? new Date() : input.status === "ENROLLED" ? null : existing.completedAt
      }
    });

    if (input.status === "COMPLETED") {
      await db.learningCertificate.upsert({
        where: { enrollmentId: existing.id },
        create: {
          tenantId: session.tenant.id,
          courseId: existing.courseId,
          enrollmentId: existing.id,
          learnerName: existing.learnerName,
          learnerEmail: input.learnerEmail ?? existing.learnerEmail,
          certificateNumber: buildCertificateNumber(existing.course, existing),
          templateName: "STANDARD",
          status: "ISSUED",
          issuedAt: new Date(),
          createdBy: session.user.id
        },
        update: {
          learnerName: existing.learnerName,
          learnerEmail: input.learnerEmail ?? existing.learnerEmail,
          status: "ISSUED",
          revokedAt: null,
          issuedAt: new Date(),
          templateName: "STANDARD"
        }
      });
    }

    await prisma.auditLog.create({
      data: {
        tenantId: session.tenant.id,
        actorId: session.user.id,
        action: "learning.enrollment.update",
        entityType: "learning_enrollment",
        entityId: updated.id,
        payload: JSON.stringify(input)
      }
    });

    return updated;
  },

  async createLesson(session: RequestSession, courseId: string, input: CreateCourseInput extends never ? never : any) {
    const course = await db.learningCourse.findFirst({ where: { id: courseId, tenantId: session.tenant.id } });
    if (!course) {
      throw new Error("Course not found.");
    }
    return db.learningLesson.create({
      data: {
        tenantId: session.tenant.id,
        courseId,
        title: input.title,
        summary: input.summary,
        content: input.content,
        orderIndex: input.orderIndex,
        durationMins: input.durationMins,
        status: input.status,
        createdBy: session.user.id
      }
    });
  },

  async updateLesson(session: RequestSession, lessonId: string, input: any) {
    const existing = await db.learningLesson.findFirst({
      where: { id: lessonId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Lesson not found.");
    }
    return db.learningLesson.update({
      where: { id: existing.id },
      data: {
        title: input.title ?? existing.title,
        summary: input.summary === undefined ? existing.summary : input.summary,
        content: input.content === undefined ? existing.content : input.content,
        orderIndex: input.orderIndex ?? existing.orderIndex,
        durationMins: input.durationMins ?? existing.durationMins,
        status: input.status ?? existing.status
      }
    });
  },

  async deleteLesson(session: RequestSession, lessonId: string) {
    const existing = await db.learningLesson.findFirst({
      where: { id: lessonId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Lesson not found.");
    }
    await db.learningLesson.delete({ where: { id: existing.id } });
  },

  async createQuiz(session: RequestSession, courseId: string, input: any) {
    const course = await db.learningCourse.findFirst({ where: { id: courseId, tenantId: session.tenant.id } });
    if (!course) {
      throw new Error("Course not found.");
    }
    return db.learningQuiz.create({
      data: {
        tenantId: session.tenant.id,
        courseId,
        title: input.title,
        description: input.description,
        questions: input.questions,
        passScore: input.passScore,
        status: input.status,
        createdBy: session.user.id
      }
    });
  },

  async updateQuiz(session: RequestSession, quizId: string, input: any) {
    const existing = await db.learningQuiz.findFirst({
      where: { id: quizId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Quiz not found.");
    }
    return db.learningQuiz.update({
      where: { id: existing.id },
      data: {
        title: input.title ?? existing.title,
        description: input.description === undefined ? existing.description : input.description,
        questions: input.questions ?? existing.questions,
        passScore: input.passScore ?? existing.passScore,
        status: input.status ?? existing.status
      }
    });
  },

  async deleteQuiz(session: RequestSession, quizId: string) {
    const existing = await db.learningQuiz.findFirst({
      where: { id: quizId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Quiz not found.");
    }
    await db.learningQuiz.delete({ where: { id: existing.id } });
  },

  async recordQuizAttempt(session: RequestSession, quizId: string, input: any) {
    const quiz = await db.learningQuiz.findFirst({
      where: { id: quizId, tenantId: session.tenant.id }
    });
    if (!quiz) {
      throw new Error("Quiz not found.");
    }
    const enrollment = await db.learningEnrollment.findFirst({
      where: { id: input.enrollmentId, tenantId: session.tenant.id, courseId: quiz.courseId }
    });
    if (!enrollment) {
      throw new Error("Enrollment not found.");
    }
    return db.learningQuizAttempt.create({
      data: {
        tenantId: session.tenant.id,
        quizId,
        enrollmentId: enrollment.id,
        learnerName: input.learnerName,
        learnerEmail: input.learnerEmail ?? enrollment.learnerEmail,
        score: input.score,
        passed: input.score >= quiz.passScore,
        notes: input.notes
      }
    });
  },

  async createAssignment(session: RequestSession, courseId: string, input: any) {
    const course = await db.learningCourse.findFirst({ where: { id: courseId, tenantId: session.tenant.id } });
    if (!course) {
      throw new Error("Course not found.");
    }
    const enrollment = await db.learningEnrollment.findFirst({
      where: { id: input.enrollmentId, tenantId: session.tenant.id, courseId }
    });
    if (!enrollment) {
      throw new Error("Enrollment not found.");
    }
    return db.learningAssignment.create({
      data: {
        tenantId: session.tenant.id,
        courseId,
        enrollmentId: enrollment.id,
        title: input.title,
        instructions: input.instructions,
        dueAt: input.dueAt ? new Date(input.dueAt) : null,
        maxScore: input.maxScore,
        status: input.status,
        createdBy: session.user.id
      }
    });
  },

  async updateAssignment(session: RequestSession, assignmentId: string, input: any) {
    const existing = await db.learningAssignment.findFirst({
      where: { id: assignmentId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Assignment not found.");
    }

    return db.learningAssignment.update({
      where: { id: existing.id },
      data: {
        title: input.title ?? existing.title,
        instructions: input.instructions === undefined ? existing.instructions : input.instructions,
        dueAt: input.dueAt ? new Date(input.dueAt) : existing.dueAt,
        maxScore: input.maxScore ?? existing.maxScore,
        score: input.score ?? existing.score,
        status: input.status ?? existing.status,
        submittedAt:
          input.status === "SUBMITTED"
            ? new Date()
            : input.status === "ASSIGNED"
              ? null
              : existing.submittedAt,
        gradedAt:
          input.status === "GRADED"
            ? new Date()
            : input.status === "ASSIGNED"
              ? null
              : existing.gradedAt
      }
    });
  },

  async deleteAssignment(session: RequestSession, assignmentId: string) {
    const existing = await db.learningAssignment.findFirst({
      where: { id: assignmentId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Assignment not found.");
    }
    await db.learningAssignment.delete({ where: { id: existing.id } });
  },

  async issueCertificate(session: RequestSession, courseId: string, input: any) {
    const course = await db.learningCourse.findFirst({ where: { id: courseId, tenantId: session.tenant.id } });
    if (!course) {
      throw new Error("Course not found.");
    }
    const enrollment = await db.learningEnrollment.findFirst({
      where: { id: input.enrollmentId, tenantId: session.tenant.id, courseId }
    });
    if (!enrollment) {
      throw new Error("Enrollment not found.");
    }
    const certificateNumber = input.certificateNumber ?? buildCertificateNumber(course, enrollment);
    return db.learningCertificate.upsert({
      where: { enrollmentId: enrollment.id },
      create: {
        tenantId: session.tenant.id,
        courseId,
        enrollmentId: enrollment.id,
        learnerName: input.learnerName,
        learnerEmail: input.learnerEmail ?? enrollment.learnerEmail,
        certificateNumber,
        templateName: input.templateName,
        status: "ISSUED",
        issuedAt: new Date(),
        createdBy: session.user.id
      },
      update: {
        learnerName: input.learnerName,
        learnerEmail: input.learnerEmail ?? enrollment.learnerEmail,
        certificateNumber,
        templateName: input.templateName,
        status: "ISSUED",
        revokedAt: null,
        issuedAt: new Date()
      }
    });
  },

  async revokeCertificate(session: RequestSession, certificateId: string) {
    const existing = await db.learningCertificate.findFirst({
      where: { id: certificateId, tenantId: session.tenant.id }
    });
    if (!existing) {
      throw new Error("Certificate not found.");
    }
    return db.learningCertificate.update({
      where: { id: existing.id },
      data: {
        status: "REVOKED",
        revokedAt: new Date()
      }
    });
  },

  async getFollowUpQueue(session: RequestSession) {
    const enrollments = await db.learningEnrollment.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { in: ["ENROLLED", "IN_PROGRESS"] }
      },
      include: {
        course: true
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const assignments = await db.learningAssignment.findMany({
      where: {
        tenantId: session.tenant.id,
        status: { in: ["ASSIGNED", "SUBMITTED"] }
      },
      include: { course: true, enrollment: true },
      orderBy: [{ dueAt: "asc" }, { updatedAt: "desc" }]
    });

    const quizzes = await db.learningQuiz.findMany({
      where: {
        tenantId: session.tenant.id,
        status: "ACTIVE"
      },
      include: {
        course: true,
        attempts: {
          orderBy: [{ attemptedAt: "desc" }]
        }
      },
      orderBy: [{ updatedAt: "desc" }]
    });

    const quizFollowUps = quizzes.flatMap((quiz: any) => {
      const latestByEnrollment = new Map<string, any>();
      for (const attempt of quiz.attempts ?? []) {
        if (!latestByEnrollment.has(attempt.enrollmentId)) {
          latestByEnrollment.set(attempt.enrollmentId, attempt);
        }
      }
      return Array.from(latestByEnrollment.values())
        .filter((attempt: any) => !attempt.passed)
        .map((attempt: any) => ({
          ...attempt,
          course: quiz.course,
          quizTitle: quiz.title,
          type: "QUIZ" as const
        }));
    });

    const items = [
      ...enrollments
        .map((enrollment: any) => ({ ...serializeEnrollment(enrollment), course: enrollment.course, type: "ENROLLMENT" as const }))
        .filter((enrollment: any) => enrollment.workflow.needsFollowUp || enrollment.status === "ENROLLED"),
      ...assignments
        .map((assignment: any) => ({ ...serializeAssignment(assignment), course: assignment.course, enrollment: assignment.enrollment, type: "ASSIGNMENT" as const }))
        .filter((assignment: any) => assignment.workflow.isOverdue || assignment.status === "ASSIGNED"),
      ...quizFollowUps
    ];

    return {
      items,
      meta: {
        total: items.length,
        enrolled: items.filter((item: any) => item.type === "ENROLLMENT").length,
        needsFollowUp: items.filter((item: any) => item.type === "ENROLLMENT" && item.workflow.needsFollowUp).length,
        overdueAssignments: items.filter((item: any) => item.type === "ASSIGNMENT" && item.workflow.isOverdue).length,
        quizRemediations: items.filter((item: any) => item.type === "QUIZ").length
      }
    };
  }
};
