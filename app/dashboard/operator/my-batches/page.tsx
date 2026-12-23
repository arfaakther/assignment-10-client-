import { redirect } from "next/navigation"

// The operator's batch list lives at /dashboard/operator/batches; this
// alias keeps the /my-batches URL (used by the edit route below) working.
export default function OperatorMyBatchesAliasPage() {
  redirect("/dashboard/operator/batches")
}
