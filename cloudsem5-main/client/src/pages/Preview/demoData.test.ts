import assert from "node:assert/strict";
import test from "node:test";
import {
  demoClaims,
  demoCounts,
  demoFoundReports,
  demoLostReports,
  demoMatches,
  demoMessages,
  demoNotifications,
} from "./demoData.js";

test("demo page counts stay consistent with the shared sample records", () => {
  assert.equal(demoLostReports.length, 1);
  assert.equal(demoFoundReports.length, 1);
  assert.equal(demoCounts.totalReports, 2);
  assert.equal(demoCounts.lostReports, demoLostReports.length);
  assert.equal(demoCounts.foundReports, demoFoundReports.length);
  assert.equal(demoCounts.matches, demoMatches.length);
  assert.equal(
    demoCounts.activeClaims,
    demoClaims.filter((claim) => claim.status === "Pending review").length,
  );
  assert.equal(demoCounts.conversations, demoMessages.length);
  assert.equal(
    demoCounts.unreadNotifications,
    demoNotifications.filter((notification) => notification.unread).length,
  );

  assert.equal(demoMatches[0].lostReportId, demoLostReports[0].id);
  assert.equal(demoMatches[0].foundReportId, demoFoundReports[0].id);
  assert.equal(demoClaims[0].matchId, demoMatches[0].id);
  assert.equal(demoMessages[0].matchId, demoMatches[0].id);
});
