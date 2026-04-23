import { redirect } from "next/navigation";

export default function StoreWorkspaceRedirect() {
  redirect("/workspace/store/dashboard");
}
