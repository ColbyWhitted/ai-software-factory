/**
 * Safety class definitions for factory actions.
 * Determines which actions require human approval.
 */

export enum SafetyClass {
  /** Read-only operations, local file reads */
  READ = 1,
  /** Local file writes, branch creation */
  LOCAL_WRITE = 2,
  /** External writes: PR creation, deployments */
  EXTERNAL_WRITE = 3,
  /** Architecture, auth, data model changes */
  ARCHITECTURE = 4,
  /** Cost-affecting changes (new services, API usage) */
  COST = 5,
}

export interface ActionClassification {
  safetyClass: SafetyClass;
  humanApprovalRequired: boolean;
  description: string;
}

/**
 * Classify a factory action to determine if human approval is needed.
 */
export function classifyAction(action: string): ActionClassification {
  const lowerAction = action.toLowerCase();

  // Architecture changes always need human approval
  if (
    lowerAction.includes("schema") ||
    lowerAction.includes("migration") ||
    lowerAction.includes("auth") ||
    lowerAction.includes("security")
  ) {
    return {
      safetyClass: SafetyClass.ARCHITECTURE,
      humanApprovalRequired: true,
      description: "Architecture/security change — requires human approval",
    };
  }

  // Cost changes need human approval
  if (
    lowerAction.includes("dependency") ||
    lowerAction.includes("service") ||
    lowerAction.includes("api key")
  ) {
    return {
      safetyClass: SafetyClass.COST,
      humanApprovalRequired: true,
      description: "Potential cost change — requires human approval",
    };
  }

  // PR creation and deployments
  if (lowerAction.includes("deploy") || lowerAction.includes("merge")) {
    return {
      safetyClass: SafetyClass.EXTERNAL_WRITE,
      humanApprovalRequired: false,
      description: "External write — auto-approved if CI passes",
    };
  }

  // Local writes (code changes, branch creation)
  if (lowerAction.includes("write") || lowerAction.includes("create")) {
    return {
      safetyClass: SafetyClass.LOCAL_WRITE,
      humanApprovalRequired: false,
      description: "Local write — no approval needed",
    };
  }

  // Default: read-only
  return {
    safetyClass: SafetyClass.READ,
    humanApprovalRequired: false,
    description: "Read-only operation",
  };
}
