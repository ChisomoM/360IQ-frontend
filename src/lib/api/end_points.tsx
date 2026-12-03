export const API = {
  // ADMIN END-POINT
  ADMIN_LOGIN: "auth/login",
  // MERCHANT END-POINTS
  LOGIN: "auth/login",
  REGISTER: "auth/register",
  REFRESH_TOKEN: "auth/refresh-token",
  ME: "auth/me",
  MY_PERMISSIONS: "me/permissions",
  TENANT_CONFIG: "tenant/config",

  // Roles & Permissions
  ROLES: "admin/roles",
  LIST_PERMISSIONS: "admin/permissions",
  ADMIN_ROLES: "admin/roles",
  ADMIN_PERMISSIONS: "admin/permissions",
  ADMIN_ROLE_PERMISSIONS: "admin/roles/:slug/permissions",
  ADMIN_ROLE_PERMISSION_GRANT: "admin/roles/:slug/permissions/:permissionId",
  ADMIN_ROLE_PERMISSION_REVOKE: "admin/roles/:slug/permissions/:permissionId",

  // RBAC — Roles, Maker Checker & User Management
  MAKER_CHECKER_RULES: "admin/maker-checker/rules",
  MAKER_CHECKER_RULE_DETAIL: "admin/maker-checker/rules/:ruleId",
  MAKER_CHECKER_RULE_TOGGLE: "admin/maker-checker/rules/:ruleId/toggle",
  MAKER_CHECKER_ACTION_CODES: "admin/maker-checker/action-codes",
  MAKER_CHECKER_REQUESTS: "maker-checker/requests",
  MAKER_CHECKER_APPROVE: "maker-checker/requests/:id/approve",
  MAKER_CHECKER_REJECT: "maker-checker/requests/:id/reject",
  USER_DETAIL: "users/:id",
  USER_PERMISSIONS: "admin/users/:userId/overrides",
  USER_PERMISSIONS_RESOLVED: "admin/users/:userId/permissions/resolved",
  USER_ROLE: "users/:id/role",
  USER_SET_ACTIVE: "users/:id/toggle-active",

  // DMS — Departments
  DEPARTMENTS: "departments",
  DEPARTMENT_DETAIL: "departments/:id",
  DEPARTMENT_UPDATE: "departments/:id",
  DEPARTMENT_DELETE: "departments/:id",
  DEPARTMENT_USERS: "departments/:id/users",
  DEPARTMENT_STATISTICS: "departments/:id/statistics",
  DEPARTMENT_DOCUMENTS: "departments/:id/documents",
  DEPARTMENT_USER_HEAD: "departments/:id/users/:userId/head",
  DEPARTMENT_USER_PERMISSIONS: "departments/:id/users/:userId/permissions",
  DEPARTMENT_USER_REMOVE: "departments/:id/users/:userId",
  DEPARTMENT_USERS_SEARCH: "departments/users/search",
  DOCUMENTS: "documents",
  DOCUMENT_DETAIL: "documents/:id",
  DOCUMENT_UPDATE: "documents/:id",
  DOCUMENT_DELETE: "documents/:id",
  DOCUMENT_VERSIONS: "documents/:id/versions",
  DOCUMENT_DOWNLOAD: "documents/:id/download",
  DOCUMENT_ACCESS_LOGS: "documents/:id/access-logs",
  DOCUMENT_SUMMARIZE: "documents/:id/summarize",
  DOCUMENT_ANALYZE: "documents/:id/analyze",
  DOCUMENT_CHART_DATA: "documents/:id/chart-data",
  DOCUMENT_COMPARE: "documents/compare",
  DOCUMENT_SEARCH: "chat/search",
  CHAT_DOCUMENT_DETAILS: "chat/details",
  CHAT_CALENDAR_STATUS: "chat/calendar-status",
  CHAT_ADD_TO_CALENDAR: "chat/add-to-calendar",
  GOOGLE_CALENDAR_LOGIN: "auth/google-calendar/login",
  DOCUMENT_PREDICTIVE_ANALYSIS: "ai/predictive-analysis",
  AI_CHAT: "ai/chat",
  WORKFLOWS: "workflows",
  WORKFLOW_DETAIL: "workflows/:id",
  WORKFLOW_STEP_APPROVE: "workflows/steps/:id/approve",
  WORKFLOW_STEP_REJECT: "workflows/steps/:id/reject",
  WORKFLOW_STEP_REQUEST_CHANGES: "workflows/steps/:id/request-changes",
  PENDING_APPROVALS: "workflows/pending",
  DOCUMENT_WORKFLOWS: "documents/:id/workflows",
  USERS: "users",

  // HR Module
  HR_STAFF: "hr/staff",
  HR_STAFF_DETAIL: "hr/staff/:id",
  HR_ME: "hr/me",
  HR_LEAVE: "hr/leave",
  HR_LEAVE_DETAIL: "hr/leave/:id",
  HR_LEAVE_APPROVE: "hr/leave/:id/approve",
  HR_LEAVE_REJECT: "hr/leave/:id/reject",
  HR_LEAVE_CANCEL: "hr/leave/:id/cancel",
  HR_ANALYTICS: "hr/analytics",
  // Staff Applications
  HR_APPLICATIONS: "hr/applications",
  HR_APPLICATION_DETAIL: "hr/applications/:id",
  HR_APPLICATION_APPROVE: "hr/applications/:id/approve",
  HR_APPLICATION_REJECT: "hr/applications/:id/reject",
  HR_APPLICATION_SUBMIT: "hr/applications",
  HR_USERS_SEARCH: "hr/users/search",

  // Audit
  AUDIT_LOGS: "audit",

  // Signatures
  SIGNATURE_REQUEST: "signatures/request",
  SIGNATURE_MY: "signatures/my",
  SIGNATURE_SIGN: "signatures/:id/sign",
  SIGNATURE_DECLINE: "signatures/:id/decline",
  SIGNATURE_DOCUMENT: "signatures/document/:docId",
  USER_SIGNATURE_LIST: "me/signatures",
  USER_SIGNATURE_SAVE: "me/signatures",
  USER_SIGNATURE_SET_DEFAULT: "me/signatures/:id/default",
  USER_SIGNATURE_DELETE: "me/signatures/:id",

  // E-signature (envelopes; internal and external signers)
  ESIGN_PEOPLE: "esign/people",
  ESIGN_CONTRACT_SIGNERS: "esign/contract-signers",
  ESIGN_INBOX: "esign/inbox",
  ESIGN_NOTIFICATIONS: "esign/notifications",
  ESIGN_NOTIFICATIONS_READ: "esign/notifications/read",
  ESIGN_ENVELOPES: "esign/envelopes",
  ESIGN_ENVELOPE: "esign/envelopes/:id",
  ESIGN_SEND: "esign/envelopes/:id/send",
  ESIGN_REMIND: "esign/envelopes/:id/remind",
  ESIGN_CANCEL: "esign/envelopes/:id/cancel",
  ESIGN_RESTART: "esign/envelopes/:id/restart",
  ESIGN_RESEND: "esign/envelopes/:id/recipients/:rid/resend",
  ESIGN_REPLACE: "esign/envelopes/:id/recipients/:rid/replace",
  ESIGN_APP_SESSION: "esign/envelopes/:id/recipients/:rid/session",
  ESIGN_AUDIT: "esign/envelopes/:id/audit",
  ESIGN_FILE: "esign/envelopes/:id/file",

  // Dashboard
  DASHBOARD_CARDS: "dashboard/cards",
  DASHBOARD_CARDS_GROUPED: "dashboard/cards/grouped",
  DASHBOARD_ESCALATIONS: "dashboard/escalations",
  DASHBOARD_CARD_CONFIG: "dashboard/config",
  DASHBOARD_UPDATE_CONFIG: "dashboard/cards/config",
  DASHBOARD_CARD_DEFINITIONS: "dashboard/cards/definitions",


  // Onboarding
  ONBOARDING_STATUS: "onboarding/status",
  ONBOARDING_UPDATE: "onboarding/details",
  ONBOARDING_SUBMIT: "onboarding/submit",
  ONBOARDING_DOCUMENTS: "onboarding/documents",
  ONBOARDING_TIMELINE: "onboarding/timeline",
  ONBOARDING_DOWNLOAD: "onboarding/documents/download",
  ONBOARDING_PREVIEW: "onboarding/invitations/preview",
  ONBOARDING_CLAIM: "onboarding/invitations/claim",

  // ControlHub Admin Onboarding
  CH_ONBOARDING: "controlhub/admin/onboarding",
  CH_ONBOARDING_INITIATE: "controlhub/admin/onboarding/initiate",
  CH_ONBOARDING_EXPORT: "controlhub/admin/onboarding/export",
  CH_ONBOARDING_DOWNLOAD: "controlhub/admin/onboarding/documents/download",
  CH_ONBOARDING_DETAIL: "controlhub/admin/onboarding/:id",
  CH_ONBOARDING_TIMELINE: "controlhub/admin/onboarding/:id/timeline",
  CH_ONBOARDING_TRANSITION: "controlhub/admin/onboarding/:id/transition",
  CH_ONBOARDING_VERIFY_DOC: "controlhub/admin/onboarding/documents/:id/verify",
  CH_ONBOARDING_RESEND: "controlhub/admin/onboarding/:id/resend-invitation",

  // ControlHub — Platform admin endpoints (meta-DB, no tenant scoping)
  CH_LOGIN: "controlhub/auth/login",
  CH_CLIENTS: "controlhub/clients",
  CH_CLIENT_DETAIL: "controlhub/clients/:id",
  CH_CLIENT_ADMINS: "controlhub/clients/:id/admins",
  CH_CLIENT_ONBOARD: "controlhub/clients/onboard",
  CH_CLIENT_BRANDING: "controlhub/clients/:id/branding",
  CH_CLIENT_BRANDING_LOGO: "controlhub/clients/:id/branding/logo",
  CH_CLIENT_SETTINGS: "controlhub/clients/:id/settings",

  // CRM Accounts, Contacts, and Business Units
  ACCOUNTS: "accounts",
  ACCOUNT_DETAIL: "accounts/:id",
  ACCOUNT_CONTACTS: "accounts/:id/contacts",
  CONTACT_DETAIL: "contacts/:id",
  ACCOUNT_BUSINESS_UNITS: "accounts/:id/business-units",
  BUSINESS_UNIT_DETAIL: "business-units/:id",

  // ProfileIQ: people and company profiles
  PROFILES_META: "profiles/meta",
  PROFILES_PEOPLE: "profiles/people",
  PROFILES_PEOPLE_CHECK: "profiles/people/check-duplicates",
  PROFILES_PERSON: "profiles/people/:id",
  PROFILES_PERSON_TIMELINE: "profiles/people/:id/timeline",
  PROFILES_PERSON_LINKS: "profiles/people/:id/links",
  PROFILES_PERSON_JOB_CHANGE: "profiles/people/:id/job-change",
  PROFILES_LINK: "profiles/links/:id",
  PROFILES_FIELD_CONFIRM: "profiles/fields/:id/confirm",
  PROFILES_COMPANIES: "profiles/companies",
  PROFILES_COMPANIES_CHECK: "profiles/companies/check-duplicates",
  PROFILES_COMPANY: "profiles/companies/:id",
  PROFILES_COMPANY_PEOPLE: "profiles/companies/:id/people",
  PROFILES_COMPANY_TIMELINE: "profiles/companies/:id/timeline",
  PROFILES_COMPANY_DEALS: "profiles/companies/:id/deals",
  PROFILES_COMPANY_CONTRACTS: "profiles/companies/:id/contracts",
  PROFILES_COMPANY_DOCUMENTS: "profiles/companies/:id/documents",
  // ContractIQ
  // Deals (see backend/docs/DEALS_API.md)
  DEALS_META: "deals/meta",
  DEALS_SETTINGS: "deals/settings",
  DEALS: "deals",
  DEALS_SUMMARY: "deals/summary",
  DEAL: "deals/:id",
  DEAL_MOVE: "deals/:id/move",
  DEAL_CONTACTS: "deals/:id/contacts",
  DEAL_CONTACT: "deals/:id/contacts/:contactId",
  DEAL_TIMELINE: "deals/:id/timeline",
  DEAL_NOTES: "deals/:id/notes",
  DEAL_STAGES: "deals/stages",
  DEAL_STAGES_ORDER: "deals/stages/order",
  DEAL_STAGE: "deals/stages/:stageId",
  DEAL_LOSS_REASONS: "deals/loss-reasons",
  DEAL_LOSS_REASON: "deals/loss-reasons/:reasonId",
  DEAL_RATES: "deals/rates",
  DEAL_RATE: "deals/rates/:rateId",
  CONTRACTS_META: "contracts/meta",
  CONTRACTS: "contracts",
  CONTRACT: "contracts/:id",
  CONTRACT_REREAD: "contracts/:id/reread",
  CONTRACT_TERMS: "contracts/:id/terms",
  CONTRACT_TERM: "contracts/:id/terms/:termId",
  CONTRACT_TERM_CONFIRM: "contracts/:id/terms/:termId/confirm",
  CONTRACT_TERM_REJECT: "contracts/:id/terms/:termId/reject",
  CONTRACT_ALERTS: "contracts/alerts",
  CONTRACT_ALERT_READ: "contracts/alerts/:alertId/read",
  PROFILES_COMPANY_DOCUMENT: "profiles/companies/:id/documents/:doc_id",
  PROFILES_MERGES: "profiles/merges",
  PROFILES_DUPLICATES: "profiles/duplicates",
  PROFILES_DUPLICATE_RESOLVE: "profiles/duplicates/:id/resolve",
  PROFILES_MERGE_UNDO: "profiles/merges/:id/undo",

  // CaptureIQ: getting leads into 360IQ
  CAPTURES_META: "captures/meta",
  CAPTURES: "captures",
  CAPTURES_COUNT: "captures/count",
  CAPTURES_LEAD: "captures/lead",
  CAPTURES_CARD: "captures/card",
  CAPTURES_VOICE: "captures/voice",
  CAPTURES_NOTE: "captures/note",
  CAPTURES_SIGNALS: "captures/signals",
  CAPTURE: "captures/:id",
  CAPTURE_IMAGE: "captures/:id/image",
  CAPTURE_AUDIO: "captures/:id/audio",
  CAPTURE_TRANSCRIPT: "captures/:id/transcript",
  CAPTURE_RETRY: "captures/:id/retry",
  CAPTURE_CONFIRM: "captures/:id/confirm",
  CAPTURE_REJECT: "captures/:id/reject",

  // Review inbox for AI proposals
  PROPOSALS: "proposals",
  PROPOSAL: "proposals/:id",
  PROPOSAL_APPROVE: "proposals/:id/approve",
  PROPOSAL_DENY: "proposals/:id/deny",

  // ResearchIQ: research on a company
  RESEARCH_COMPANY: "research/companies/:id",
  RESEARCH_COMPANY_RUNS: "research/companies/:id/runs",
  RESEARCH_RUN: "research/runs/:id",
  RESEARCH_REPORT: "research/reports/:id",
  RESEARCH_REPORT_CANCEL: "research/reports/:id/cancel",
  RESEARCH_SETTINGS: "research/settings",
} as const satisfies Record<string, string>;

export const getRoute = (val: string): string => {
  const uri: string | undefined = (API as Record<string, string>)[val];
  if (uri === null || uri === undefined) {
    throw new Error("key doesn't exist");
  }
  return uri;
};

export const pipe = (pattern: string, map: Record<string, string | number>) => {
  // A value with no :placeholder in the route is silently dropped, so the call
  // goes to the wrong URL (for example PATCH /documents instead of /documents/:id).
  if (import.meta.env.DEV) {
    const used = new Set(Array.from(pattern.matchAll(/:([^/]+)/g), (m) => m[1]));
    const unused = Object.keys(map).filter((k) => !used.has(k));
    if (unused.length > 0) {
      console.warn(`API route "${pattern}" has no placeholder for ${unused.join(", ")}; use the route that takes it`);
    }
  }
  return pattern.replace(/:([^/]+)/g, (_, key: string): string => {
    if (key in map) {
      return String(map[key]);
    }
    throw new Error(`Key "${key}" not found in the map`);
  });
};
