import { PlanProvider } from "@/components/subscription/PlanContext";

export default function Layout({ children }) {
  return <PlanProvider>{children}</PlanProvider>;
}
