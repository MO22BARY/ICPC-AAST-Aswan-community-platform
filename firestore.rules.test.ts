// firestore.rules.test.ts
// Static verification of firestore.rules. CI has no Firebase emulator, so this
// parses the rules file and asserts its structural security guarantees directly.
// The previous version of this file asserted hardcoded booleans and never
// looked at the rules at all — which is how a public read/write on every
// collection stayed green in CI.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it, expect } from "vitest";

const rules = readFileSync(resolve(__dirname, "firestore.rules"), "utf8");

const allowStatements = [...rules.matchAll(/allow\s+[^:]+:\s*if\s+([^;]+);/g)].map(
  (m) => m[1].trim()
);

describe("Firestore Security Rules - static verification", () => {
  it("declares at least one allow statement (file is not empty/corrupt)", () => {
    expect(allowStatements.length).toBeGreaterThan(0);
  });

  it("denies every operation — no allow statement has a non-false condition", () => {
    const permissive = allowStatements.filter((cond) => cond !== "false");
    expect(permissive).toEqual([]);
  });

  it("has a catch-all deny for every path under the database root", () => {
    expect(rules).toMatch(/match\s+\/\{document=\*\*\}/);
    expect(rules).toMatch(/allow\s+read,\s*write,\s*create,\s*update,\s*delete:\s*if\s+false;/);
  });

  it("grants no access based on document IDs alone (old isValidId loophole)", () => {
    expect(rules).not.toMatch(/if\s+isValidId/);
  });

  it("never allows unauthenticated access implicitly (no bare 'allow read' without deny-all match)", () => {
    // Every match block other than the catch-all must not appear without the
    // catch-all also being present (which it is, asserted above).
    const nonCatchAllMatches = (rules.match(/match\s+\/(?!.*\{document=\*\*\})/g) ?? []).length;
    if (nonCatchAllMatches > 0) {
      // If per-collection blocks are reintroduced later, they must reference request.auth.
      expect(rules).toMatch(/request\.auth/);
    }
  });
});
