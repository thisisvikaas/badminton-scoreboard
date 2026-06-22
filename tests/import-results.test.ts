import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseImportMatchPayload, parseImportText } from "../lib/import-results";

describe("score import parser", () => {
  it("parses the chat-style repeated score example", () => {
    const matches = parseImportText(
      "Darsh and Hrithik vs Vikas and Lalit. Vikas and Lalit won 3 games 21-17. Darsh and Hrithik won 2 games 21-17.",
      "2026-06-22"
    );

    assert.equal(matches.length, 5);
    assert.equal(matches.filter((match) => match.winner === "B").length, 3);
    assert.equal(matches.filter((match) => match.winner === "A").length, 2);
    assert.deepEqual(matches[0], {
      playedOn: "2026-06-22",
      teamA: ["Darsh", "Hrithik"],
      teamB: ["Vikas", "Lalit"],
      winner: "B",
      teamAScore: 17,
      teamBScore: 21,
    });
  });

  it("parses passive repeated scores with reversed player order", () => {
    const matches = parseImportText(
      "Five matches were played between Darsh and Hrithik vs Vikas and Lalit. Three matches were won by Vikas and Lalit by 21-17 and two matches were won by Hrithik and Darsh by 21-17.",
      "2026-06-22"
    );

    assert.equal(matches.length, 5);
    assert.equal(matches.filter((match) => match.winner === "B").length, 3);
    assert.equal(matches.filter((match) => match.winner === "A").length, 2);
  });

  it("parses one-line winner and score results", () => {
    const [match] = parseImportText(
      "Match 1: Darsh and Hrithik vs Vikas and Lalit, Vikas and Lalit won 21-17",
      "2026-06-22"
    );

    assert.equal(match.winner, "B");
    assert.equal(match.teamAScore, 17);
    assert.equal(match.teamBScore, 21);
  });

  it("rejects tied imported scores", () => {
    assert.throws(
      () =>
        parseImportText(
          "Darsh and Hrithik vs Vikas and Lalit. Vikas and Lalit won 1 game 20-20.",
          "2026-06-22"
        ),
      /tied/
    );
  });

  it("rejects structured matches where the winner conflicts with scores", () => {
    assert.throws(
      () =>
        parseImportMatchPayload(
          {
            teamA: ["Darsh", "Hrithik"],
            teamB: ["Vikas", "Lalit"],
            winner: "A",
            teamAScore: 17,
            teamBScore: 21,
          },
          "2026-06-22"
        ),
      /Winner does not match/
    );
  });
});
