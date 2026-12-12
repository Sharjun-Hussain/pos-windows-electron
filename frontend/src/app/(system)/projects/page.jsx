import { pageTitle } from "@/config/brand";
import { ProjectsManagement } from "@/components/projects/projects-management";
import React, { Suspense } from "react";
import { Loader2 } from "lucide-react";

const ProjectsPage = () => {
  return (
    <Suspense fallback={
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-emerald-600" />
          <p className="text-sm font-medium text-muted-foreground animate-pulse">Loading Projects...</p>
        </div>
      </div>
    }>
      <ProjectsManagement />
    </Suspense>
  );
};

export default ProjectsPage;

export const metadata = {
  title: pageTitle("Project Management"),
  description: "Manage construction projects, BOQs, timelines, and site reports.",
};
