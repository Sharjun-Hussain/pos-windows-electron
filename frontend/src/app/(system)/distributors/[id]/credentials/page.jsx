"use client";

import { useParams } from "next/navigation";
import { DistributorCredentials } from "@/components/distributors/DistributorCredentials";

export default function DistributorCredentialsPage() {
  const params = useParams();
  return <DistributorCredentials distributorId={params.id} />;
}
