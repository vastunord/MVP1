export const approvedSender = (sender?: string) =>
  /^(?:no-reply@vastu\.no|[^<>\r\n]+<no-reply@vastu\.no>)$/i.test(sender?.trim() || "");

export function notificationInbox(env: Record<string,string|undefined>) {
  const value = env.SUPPORT_NOTIFICATION_EMAIL?.trim().toLowerCase() ||
    (env.APP_ENV === "production" && env.VERCEL_ENV === "production" ? "contact@vastu.no" : "");
  return value && value.length <= 254 && /^[\w.!#$%&'*+/=?^`{|}~-]+@[\w-]+(?:\.[\w-]+)+$/.test(value) ? value : null;
}
