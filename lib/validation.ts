// Shared input rules (server enforces; client mirrors for UX)

export const USERNAME_RE = /^[a-zA-Z0-9_.-]{3,32}$/;
export const PASSWORD_MIN = 6;
export const PASSWORD_MAX = 72; // bcrypt limit
export const NAME_MAX = 100;

export type UserInput = {
  username?: string;
  password?: string;
  fullName?: string;
  farmName?: string | null;
  role?: "USER" | "ADMIN";
};

/** Returns [cleanData, errorCode]. `partial` = PATCH semantics (only validate provided fields). */
export function parseUserInput(
  body: Record<string, unknown>,
  { partial = false, allowRole = false } = {},
): [UserInput, null] | [null, string] {
  const out: UserInput = {};
  const { username, password, fullName, farmName, role } = body;

  if (username !== undefined || !partial) {
    if (typeof username !== "string" || !USERNAME_RE.test(username.trim())) return [null, "user.username"];
    out.username = username.trim().toLowerCase();
  }
  if ((password !== undefined && password !== "") || !partial) {
    if (typeof password !== "string" || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX)
      return [null, "user.password"];
    out.password = password;
  }
  if (fullName !== undefined || !partial) {
    if (typeof fullName !== "string" || !fullName.trim() || fullName.trim().length > NAME_MAX)
      return [null, "user.fullName"];
    out.fullName = fullName.trim();
  }
  if (farmName !== undefined) {
    if (farmName !== null && (typeof farmName !== "string" || farmName.trim().length > NAME_MAX))
      return [null, "user.farmName"];
    out.farmName = typeof farmName === "string" && farmName.trim() ? farmName.trim() : null;
  }
  if (role !== undefined) {
    if (!allowRole) return [null, "forbidden"];
    if (role !== "USER" && role !== "ADMIN") return [null, "user.role"];
    out.role = role;
  }
  return [out, null];
}
