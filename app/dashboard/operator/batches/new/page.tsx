import { BatchForm } from "@/components/dashboard/BatchForm"

// Create Harvest Batch — the form itself lives in the shared BatchForm
// component (also used, prefilled, by the Edit Batch page).
export default function CreateHarvestBatchPage() {
  return <BatchForm mode="create" />
}
