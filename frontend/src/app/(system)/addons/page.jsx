import { Navigate } from "react-router-dom";

// Add-ons live on the subscription page now.
export default function AddonsPage() {
  return <Navigate to="/subscription" replace />;
}
