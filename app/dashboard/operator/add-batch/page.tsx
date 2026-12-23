import CreateHarvestBatchPage from "../batches/new/page"

// Required alias route for creating a harvest batch. Renders the exact
// same page/component as /dashboard/operator/batches/new (inside the
// operator layout's auth/role guard) — one form implementation only.
export default function AddBatchPage() {
  return <CreateHarvestBatchPage />
}
