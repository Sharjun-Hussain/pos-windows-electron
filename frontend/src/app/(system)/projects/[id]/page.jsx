import { pageTitle } from "@/config/brand";
import { ProjectDashboard } from "@/components/projects/project-dashboard";
import React, { Suspense } from "react";
import { Loader2 } from "lucide-react";

export default function ProjectDetailsPage({ params }) {
  return (
    <Suspense fallback={
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-emerald-600" />
          <p className="text-sm font-medium text-muted-foreground animate-pulse">Loading Project Details...</p>
        </div>
      </div>
    }>
      <ProjectDashboard projectId={params.id} />
    </Suspense>
  );
}

export const metadata = {
  title: pageTitle("Project Dashboard"),
  description: "View and manage complete project timeline, resources, and reporting.",
};
