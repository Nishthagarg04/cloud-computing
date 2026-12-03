export type DemoReport = {
  id: string;
  itemName: string;
  category: string;
  description: string;
  color: string;
  location: string;
  reportedOn: string;
  reporter: string;
};

export const demoLostReports: DemoReport[] = [
  {
    id: "lost-wallet-1",
    itemName: "Black leather wallet",
    category: "Wallet",
    description: "Black leather wallet with a small silver initials tag.",
    color: "Black",
    location: "Central Library, Reading Hall",
    reportedOn: "2026-11-30",
    reporter: "Nishtha Garg",
  },
];

export const demoFoundReports: DemoReport[] = [
  {
    id: "found-wallet-1",
    itemName: "Black leather wallet",
    category: "Wallet",
    description: "A black leather wallet with a silver tag was found near the library entrance.",
    color: "Black",
    location: "Central Library Entrance",
    reportedOn: "2026-12-01",
    reporter: "Arjun Mehta",
  },
];

export const demoMatches = [
  {
    id: "match-wallet-1",
    lostReportId: demoLostReports[0].id,
    foundReportId: demoFoundReports[0].id,
    score: 92,
    status: "Potential match",
  },
];

export const demoClaims = [
  {
    id: "claim-wallet-1",
    matchId: demoMatches[0].id,
    claimant: "Nishtha Garg",
    status: "Pending review",
    submittedOn: "2026-12-02",
  },
];

export const demoMessages = [
  {
    id: "conversation-wallet-1",
    matchId: demoMatches[0].id,
    participants: "Nishtha Garg and Arjun Mehta",
    lastMessage: "I found a black wallet near the library. Can you describe the silver tag?",
    updatedOn: "2026-12-02",
    unread: true,
  },
];

export const demoNotifications = [
  {
    id: "notification-wallet-1",
    title: "Potential match found",
    message: "A found wallet may match your lost report.",
    createdOn: "2026-12-02",
    unread: true,
  },
];

export const demoCounts = {
  lostReports: demoLostReports.length,
  foundReports: demoFoundReports.length,
  totalReports: demoLostReports.length + demoFoundReports.length,
  matches: demoMatches.length,
  activeClaims: demoClaims.filter((claim) => claim.status === "Pending review").length,
  conversations: demoMessages.length,
  unreadNotifications: demoNotifications.filter((notification) => notification.unread).length,
};
