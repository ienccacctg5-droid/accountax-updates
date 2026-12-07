import { getStore } from "@netlify/blobs";
import { runReminders } from "./_lib/run.mjs";

// Runs every day at 00:00 UTC = 8:00 AM in Manila.
export default async () => {
  const result = await runReminders({ store: getStore("subscribers") });
  console.log("AccounTAX reminders:", JSON.stringify(result));
};
export const config = { schedule: "0 0 * * *" };
