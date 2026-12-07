import os from "node:os";
import path from "node:path";
import "server-only";

/**
 * The platform lives in `platform/` and reads everything else from the repo
 * root one level up: agent prompts, client projects, shared libraries.
 * Moving `platform/` elsewhere breaks that wiring — set SSI_REPO_ROOT then.
 */
export function repoRoot(): string {
  const override = process.env.SSI_REPO_ROOT;
  if (override) return path.resolve(override);
  return path.resolve(process.cwd(), "..");
}

/**
 * The workstation's Documents folder, where Revit add-ins write their exports.
 * The platform runs on the same workstation as Revit; set SSI_DOCUMENTS_DIR
 * when Documents is redirected (OneDrive, roaming profile).
 */
export function workstationDocumentsDir(): string {
  const override = process.env.SSI_DOCUMENTS_DIR;
  if (override) return path.resolve(override);
  return path.join(os.homedir(), "Documents");
}

export function agentsDir(): string {
  return path.join(repoRoot(), ".claude", "agents");
}

export function clientsDir(): string {
  return path.join(repoRoot(), "clients");
}

export function sharedLibrariesDir(): string {
  return path.join(repoRoot(), "shared-libraries");
}

export function clientDir(clientId: string): string {
  return path.join(clientsDir(), clientId);
}

export function projectDir(clientId: string, projectId: string): string {
  return path.join(clientsDir(), clientId, "projects", projectId);
}

/**
 * Projects taken out of scope. A sibling of `projects/`, so `listProjects` skips
 * it with no filtering of its own — validation journals and contractual
 * documents stay on disk.
 */
export function archivedDir(clientId: string): string {
  return path.join(clientsDir(), clientId, "archived");
}

export function archivedProjectDir(clientId: string, archivedId: string): string {
  return path.join(archivedDir(clientId), archivedId);
}

export function outputsDir(clientId: string, projectId: string): string {
  return path.join(projectDir(clientId, projectId), "outputs");
}

/** Absolute path of an agent's output folder, from its `produces` metadata. */
export function agentOutputDir(
  clientId: string,
  projectId: string,
  produces: string,
): string {
  const relative = produces.replace(/^outputs\//, "").replace(/\/$/, "");
  return path.join(outputsDir(clientId, projectId), relative);
}

/**
 * Guard against path traversal: identifiers come from the URL and from
 * directory listings, and are only ever used to build filesystem paths.
 */
const SAFE_ID = /^[A-Za-z0-9._-]+$/;

export function isSafeId(id: string): boolean {
  return SAFE_ID.test(id) && id !== "." && id !== "..";
}

export function assertSafeId(id: string, label: string): void {
  if (!isSafeId(id)) throw new Error(`Identifiant ${label} invalide : ${id}`);
}
