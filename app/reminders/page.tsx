import { redirect } from "next/navigation";

export default function RemindersIndex() {
  redirect("/reminders/approval");
}
