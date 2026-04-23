import { UserRole } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { requireRole, requireSession } from "../../plugins/auth";
import {
  createCourseSchema,
  createLessonSchema,
  createEnrollmentSchema,
  createQuizSchema,
  createAssignmentSchema,
  createCertificateSchema,
  recordQuizAttemptSchema,
  exportCourseQuerySchema,
  revokeCertificateSchema,
  updateCourseSchema,
  updateCourseStatusSchema,
  updateLessonSchema,
  updateQuizSchema,
  updateAssignmentSchema,
  updateEnrollmentSchema
} from "./learning.schema";
import { learningService } from "./learning.service";

export async function learningRouter(server: FastifyInstance) {
  server.get("/api/v1/learning", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const query = request.query as { status?: string; level?: string };
    return reply.send(await learningService.listOverview(request.session!, query));
  });

  server.get("/api/v1/learning/follow-up-queue", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    return reply.send(await learningService.getFollowUpQueue(request.session!));
  });

  server.get("/api/v1/learning/courses/:id/report", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    try {
      return reply.send(await learningService.getCourseReport(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to load course report.";
      return reply.code(message === "Course not found." ? 404 : 409).send({ message });
    }
  });

  server.get("/api/v1/learning/courses/:id/export", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = exportCourseQuerySchema.safeParse(request.query ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid course export query.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      const content = await learningService.exportCourse(
        request.session!,
        String((request.params as { id: string }).id),
        parsed.data.format
      );
      const extension = parsed.data.format === "json" ? "json" : parsed.data.format === "csv" ? "csv" : "txt";
      const contentType =
        parsed.data.format === "json"
          ? "application/json; charset=utf-8"
          : parsed.data.format === "csv"
            ? "text/csv; charset=utf-8"
            : "text/plain; charset=utf-8";
      return reply
        .header("content-type", contentType)
        .header("content-disposition", `attachment; filename="learning-course.${extension}"`)
        .send(content);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to export course.";
      return reply.code(message === "Course not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/learning/courses", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createCourseSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid course payload.", errors: parsed.error.flatten().fieldErrors });
    }
    return reply.code(201).send(await learningService.createCourse(request.session!, parsed.data));
  });

  server.put("/api/v1/learning/courses/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = updateCourseSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid course update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await learningService.updateCourse(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update course.";
      return reply.code(message === "Course not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/learning/courses/:id/status", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = updateCourseStatusSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid course status payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await learningService.updateCourseStatus(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update course status.";
      return reply.code(message === "Course not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/learning/courses/:id/duplicate", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      return reply.code(201).send(await learningService.duplicateCourse(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to duplicate course.";
      return reply.code(message === "Course not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/learning/courses/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      await learningService.deleteCourse(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete course.";
      return reply.code(message === "Course not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/learning/enrollments", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = createEnrollmentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid enrollment payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await learningService.createEnrollment(request.session!, parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create enrollment.";
      return reply.code(message === "Course not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/learning/enrollments/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      await learningService.deleteEnrollment(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete enrollment.";
      return reply.code(message === "Enrollment not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/learning/enrollments/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = updateEnrollmentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid enrollment update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await learningService.updateEnrollment(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update enrollment.";
      return reply.code(message === "Enrollment not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/learning/courses/:id/lessons", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createLessonSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid lesson payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await learningService.createLesson(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create lesson.";
      return reply.code(message === "Course not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/learning/lessons/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = updateLessonSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid lesson update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await learningService.updateLesson(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update lesson.";
      return reply.code(message === "Lesson not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/learning/lessons/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      await learningService.deleteLesson(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete lesson.";
      return reply.code(message === "Lesson not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/learning/courses/:id/quizzes", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createQuizSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid quiz payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await learningService.createQuiz(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create quiz.";
      return reply.code(message === "Course not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/learning/quizzes/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = updateQuizSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid quiz update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await learningService.updateQuiz(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update quiz.";
      return reply.code(message === "Quiz not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/learning/quizzes/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      await learningService.deleteQuiz(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete quiz.";
      return reply.code(message === "Quiz not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/learning/quizzes/:id/attempts", async (request, reply) => {
    if (!requireSession(request, reply)) return;
    const parsed = recordQuizAttemptSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid quiz attempt payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await learningService.recordQuizAttempt(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to record quiz attempt.";
      return reply.code(message === "Quiz not found." || message === "Enrollment not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/learning/courses/:id/assignments", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createAssignmentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid assignment payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await learningService.createAssignment(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to create assignment.";
      return reply.code(message === "Course not found." || message === "Enrollment not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/learning/assignments/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = updateAssignmentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid assignment update payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await learningService.updateAssignment(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update assignment.";
      return reply.code(message === "Assignment not found." ? 404 : 409).send({ message });
    }
  });

  server.delete("/api/v1/learning/assignments/:id", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    try {
      await learningService.deleteAssignment(request.session!, String((request.params as { id: string }).id));
      return reply.code(204).send();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to delete assignment.";
      return reply.code(message === "Assignment not found." ? 404 : 409).send({ message });
    }
  });

  server.post("/api/v1/learning/courses/:id/certificates", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = createCertificateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid certificate payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.code(201).send(await learningService.issueCertificate(request.session!, String((request.params as { id: string }).id), parsed.data));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to issue certificate.";
      return reply.code(message === "Course not found." || message === "Enrollment not found." ? 404 : 409).send({ message });
    }
  });

  server.put("/api/v1/learning/certificates/:id/revoke", async (request, reply) => {
    if (!requireRole(request, reply, [UserRole.OWNER, UserRole.ADMIN])) return;
    const parsed = revokeCertificateSchema.safeParse(request.body ?? {});
    if (!parsed.success) {
      return reply.code(400).send({ message: "Invalid certificate revoke payload.", errors: parsed.error.flatten().fieldErrors });
    }
    try {
      return reply.send(await learningService.revokeCertificate(request.session!, String((request.params as { id: string }).id)));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to revoke certificate.";
      return reply.code(message === "Certificate not found." ? 404 : 409).send({ message });
    }
  });
}
