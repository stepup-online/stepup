import { describe, expect, it } from "vitest";
import {
  buildCandidateWorkflow,
  buildRecruitScorecard,
  parseCandidateResumeText
} from "./recruit.service";

describe("recruit helper workflows", () => {
  it("extracts visible hiring signals from resume text", () => {
    const parsed = parseCandidateResumeText(
      "Senior React and TypeScript engineer with 6 years experience. Built on AWS and Docker."
    );

    expect(parsed.skills).toEqual(["REACT", "TYPESCRIPT", "AWS", "DOCKER"]);
    expect(parsed.summary).toContain("6+ years experience");
  });

  it("builds a rounded average scorecard", () => {
    const scorecard = buildRecruitScorecard({
      communication: 4,
      technical: 5,
      ownership: 4,
      culture: 3,
      recommendation: "YES",
      notes: "Strong execution."
    });

    expect(scorecard.average).toBe(4);
    expect(scorecard.scorecard.recommendation).toBe("YES");
  });

  it("blocks screening progression when resume signals are missing", () => {
    expect(
      buildCandidateWorkflow({
        stage: "SCREENING",
        interviewAt: null,
        parsedResumeSkills: [],
        scorecard: null,
        scorecardAverage: null,
        offerStatus: null
      }).blocker
    ).toBe("Parse the resume before moving deeper into evaluation.");
  });

  it("blocks hiring until the offer is accepted", () => {
    const workflow = buildCandidateWorkflow({
      stage: "OFFER",
      interviewAt: new Date().toISOString(),
      parsedResumeSkills: ["REACT"],
      scorecard: { technical: 4 },
      scorecardAverage: 4,
      offerStatus: "SENT"
    });

    expect(workflow.canHire).toBe(false);
    expect(workflow.blocker).toBe("Record an accepted offer before marking this candidate hired.");
  });

  it("marks offer-stage candidate hire-ready after acceptance", () => {
    const workflow = buildCandidateWorkflow({
      stage: "OFFER",
      interviewAt: new Date().toISOString(),
      parsedResumeSkills: ["REACT"],
      scorecard: { technical: 4 },
      scorecardAverage: 4,
      offerStatus: "ACCEPTED"
    });

    expect(workflow.canHire).toBe(true);
    expect(workflow.blocker).toBeNull();
  });
});
