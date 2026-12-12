import React from "react";
import { Users } from "lucide-react";

export default function GlobalLabourPage() {
  return (
    <div className="flex h-[80vh] w-full flex-col items-center justify-center bg-background rounded-3xl border border-border shadow-sm p-8 m-4">
      <div className="flex flex-col items-center gap-4 text-center max-w-md">
        <div className="p-4 rounded-full bg-emerald-500/10 text-emerald-600">
          <Users className="h-12 w-12" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Global Site Labour</h1>
        <p className="text-sm font-medium text-muted-foreground">
          This page will provide a top-level view of all active labor logs across construction sites. 
          To manage labor logs specifically, open a Project from the All Projects board.
        </p>
      </div>
    </div>
  );
}
