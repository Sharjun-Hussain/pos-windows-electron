import React from "react";
import { Boxes } from "lucide-react";

export default function GlobalBOQPage() {
  return (
    <div className="flex h-[80vh] w-full flex-col items-center justify-center bg-background rounded-3xl border border-border shadow-sm p-8 m-4">
      <div className="flex flex-col items-center gap-4 text-center max-w-md">
        <div className="p-4 rounded-full bg-emerald-500/10 text-emerald-600">
          <Boxes className="h-12 w-12" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Global Resource BOQ</h1>
        <p className="text-sm font-medium text-muted-foreground">
          This module tracks bill of quantities globally across all your projects. 
          Please navigate into a specific project from the "All Projects" board to manage its unique BOQ!
        </p>
      </div>
    </div>
  );
}
