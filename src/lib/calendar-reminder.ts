/**
 * Generates and downloads an RFC 5545 (.ics) calendar reminder event
 * 2 days before the customer's subscription expires — works natively
 * on iOS Apple Calendar and Android/Google Calendar without needing a phone number.
 */
export function downloadRenewalCalendarReminder(params: {
  brandName: string;
  planName: string;
  durationMonths: number;
  remainingDays?: number;
  renewUrl: string;
}) {
  const daysUntilReminder =
    typeof params.remainingDays === "number"
      ? Math.max(1, params.remainingDays - 2)
      : Math.max(1, params.durationMonths * 30 - 2);

  const start = new Date(Date.now() + daysUntilReminder * 24 * 60 * 60 * 1000);
  start.setHours(11, 0, 0, 0);
  const end = new Date(start.getTime() + 30 * 60 * 1000);

  const fmt = (d: Date) =>
    d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const uid = `renew-${Date.now()}@anotherthing`;
  const summary = `تمدید اشتراک ${params.brandName} (${params.planName})`;
  const description = `اشتراک ${params.planName} شما تا ۲ روز دیگر به پایان می‌رسد. برای تمدید با ۱ کلیک وارد لینک زیر شوید:\\n${params.renewUrl}`;

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//anotherthing//Subscription Reminder//FA",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    `URL:${params.renewUrl}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT0M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${summary}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `renewal-reminder.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
