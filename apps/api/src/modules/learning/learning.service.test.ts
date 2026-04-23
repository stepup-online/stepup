import { describe, expect, it } from "vitest";
import { buildLearningAnalytics, normalizeQuizQuestions } from "./learning.service";

describe("learning helpers", () => {
  it("normalizes only valid quiz questions", () => {
    const questions = normalizeQuizQuestions([
      {
        prompt: "What is StepUp?",
        options: ["ERP", "Browser"],
        correctIndex: 0,
        explanation: "It is the ERP suite."
      },
      {
        prompt: "",
        options: ["A", "B"],
        correctIndex: 0
      }
    ]);

    expect(questions).toHaveLength(1);
    expect(questions[0].prompt).toBe("What is StepUp?");
    expect(questions[0].correctIndex).toBe(0);
  });

  it("builds analytics across enrollments, quizzes, assignments, and certificates", () => {
    const analytics = buildLearningAnalytics({
      enrollments: [
        { status: "COMPLETED", progress: 100 },
        { status: "IN_PROGRESS", progress: 40 }
      ],
      lessons: [{ status: "ACTIVE" }, { status: "DRAFT" }],
      quizzes: [
        {
          status: "ACTIVE",
          attempts: [
            { score: 80, passed: true },
            { score: 50, passed: false }
          ]
        }
      ],
      assignments: [
        { status: "SUBMITTED", dueAt: "2099-01-01T00:00:00.000Z" },
        { status: "GRADED", dueAt: "2099-01-01T00:00:00.000Z" }
      ],
      certificates: [{ status: "ISSUED" }]
    });

    expect(analytics.lessons.total).toBe(2);
    expect(analytics.quizzes.attempts).toBe(2);
    expect(analytics.quizzes.averageScore).toBe(65);
    expect(analytics.quizzes.passRate).toBe(50);
    expect(analytics.assignments.submitted).toBe(1);
    expect(analytics.certificates.issued).toBe(1);
    expect(analytics.completionRate).toBe(50);
    expect(analytics.averageProgress).toBe(70);
  });
});
