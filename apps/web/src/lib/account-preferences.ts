export type AccountChanges = {
  profilePhotoId?: string | null;
  profileCoverId?: string | null;
  updatesReadAt?: Date;
  name?: string;
  bio?: string | null;
  preferredLocale?: "en" | "nb-NO";
  preferredTheme?: "system" | "light" | "dark";
  showRenderUpdates?: boolean;
  showCreditUpdates?: boolean;
  guidanceDismissed?: boolean;
};

export function accountChanges(
  body: Record<string, unknown>,
): AccountChanges | null {
  const data: AccountChanges = {};
  for (const [key, value] of Object.entries(body)) {
    switch (key) {
      case "profilePhotoId":
      case "profileCoverId":
        if (
          typeof value !== "string" ||
          (value !== "" && !/^[A-Za-z0-9_-]{1,100}$/.test(value))
        )
          return null;
        data[key] = value || null;
        break;
      case "markRead":
        if (value !== true) return null;
        data.updatesReadAt = new Date();
        break;
      case "name":
        if (
          typeof value !== "string" ||
          value.trim().length < 2 ||
          value.trim().length > 100
        )
          return null;
        data.name = value.trim();
        break;
      case "bio":
        if (typeof value !== "string" || value.trim().length > 280) return null;
        data.bio = value.trim() || null;
        break;
      case "preferredLocale":
        if (value !== "en" && value !== "nb-NO") return null;
        data.preferredLocale = value;
        break;
      case "preferredTheme":
        if (value !== "system" && value !== "light" && value !== "dark")
          return null;
        data.preferredTheme = value;
        break;
      case "showRenderUpdates":
      case "showCreditUpdates":
      case "guidanceDismissed":
        if (typeof value !== "boolean") return null;
        data[key] = value;
        break;
      default:
        return null;
    }
  }
  return Object.keys(data).length ? data : null;
}
