export const followUpPopulate = [
    { path: "leadId", select: "name" },
    { path: "createdBy", select: "username" }
];