"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { 
  Building, Calendar, DollarSign, Activity, Users,
  ListTodo, TrendingUp, AlertTriangle, Hammer, Boxes, FileText, Pickaxe
} from "lucide-react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { toast } from "sonner";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { TaskKanban } from "./task-kanban";
import { ProjectBOQ } from "./boq/project-boq";
import { ProjectLabour } from "./labour/project-labour";
import { ProjectFinancials } from "./project-financials";

export function ProjectDashboard({ projectId }) {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();

  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProject = useCallback(async () => {
      if (!session?.accessToken) return;
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects/${projectId}`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        const result = await res.json();
        if (result.status === 'success' || result.id) {
          setProject(result.data || result);
        } else {
          toast.error("Failed to load project details");
        }
      } catch (error) {
        toast.error("Error fetching project");
      } finally {
        setLoading(false);
      }
    }, [projectId, session]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
           <Skeleton className="h-64 rounded-2xl" />
           <Skeleton className="h-64 rounded-2xl md:col-span-2" />
        </div>
      </div>
    )
  }

  if (!project) return <div className="p-10 text-center text-muted-foreground">Project Not Found</div>;

  const calculateProgress = () => {
    if (!project.phases || project.phases.length === 0) return 0;
    const completed = project.phases.filter(p => p.status === 'Completed').length;
    return Math.round((completed / project.phases.length) * 100);
  };

  const progress = calculateProgress();

  return (
    <div className="w-full max-w-[1600px] mx-auto p-4 md:p-6 lg:p-8 space-y-6">
        
      {/* 1. Dashboard Header (Bento Glassmorphism Style) */}
      <div className="relative overflow-hidden rounded-[32px] bg-card border border-border shadow-sm p-8">
        <div className="absolute top-0 right-0 p-8 opacity-10">
           <Building className="w-64 h-64 text-emerald-600" />
        </div>
        
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start gap-6">
          <div className="space-y-4">
             <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-[10px] font-black tracking-widest uppercase">
                <Pickaxe className="w-3 h-3" /> Construction Site
             </div>
             
             <h1 className="text-3xl md:text-5xl font-black text-foreground tracking-tight">
               {project.name}
             </h1>
             
             <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-muted-foreground">
               <div className="flex items-center gap-2">
                 <Building className="w-4 h-4" /> Client: {project.client?.name || 'Internal'}
               </div>
               <div className="w-1.5 h-1.5 rounded-full bg-border" />
               <div className="flex items-center gap-2">
                 <Calendar className="w-4 h-4" /> 
                 {project.start_date ? format(new Date(project.start_date), "MMM dd, yyyy") : 'TBD'} - 
                 {project.end_date ? format(new Date(project.end_date), "MMM dd, yyyy") : 'TBD'}
               </div>
             </div>
          </div>
          
          <div className="flex flex-col items-end gap-3 bg-background/50 backdrop-blur-md p-5 rounded-2xl border border-border">
             <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Project Budget</span>
<span className="text-3xl font-black text-emerald-600 tracking-tighter">
                 {formatCurrency(parseFloat(project.contract_value || 0))}
              </span>
             <Badge variant="outline" className="text-[10px] uppercase bg-background shadow-xs">
                {project.status}
             </Badge>
          </div>
        </div>
      </div>

      {/* 2. Top-Level KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { icon: TrendingUp, label: "Overall Progress", value: `${progress}%`, color: "text-blue-600", bg: "bg-blue-500/10 border-blue-500/20" },
          { icon: DollarSign, label: "Expenses Logged", value: formatCurrency(0), color: "text-rose-600", bg: "bg-rose-500/10 border-rose-500/20" },
          { icon: Users, label: "Labour Hours", value: "0 hrs", color: "text-amber-600", bg: "bg-amber-500/10 border-amber-500/20" },
          { icon: AlertTriangle, label: "Active Issues", value: "0", color: "text-red-600", bg: "bg-red-500/10 border-red-500/20" },
        ].map((kpi, idx) => (
          <div key={idx} className="bg-card border border-border rounded-2xl p-5 flex flex-col gap-3 shadow-xs hover:border-emerald-500/30 transition-colors">
             <div className={`p-2.5 rounded-xl w-fit ${kpi.bg}`}>
                <kpi.icon className={`w-5 h-5 ${kpi.color}`} />
             </div>
             <div>
                <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-widest">{kpi.label}</p>
                <h3 className="text-xl font-black text-foreground mt-1">{kpi.value}</h3>
             </div>
          </div>
        ))}
      </div>

      {/* 3. Detailed Tabs */}
      <Tabs defaultValue="overview" className="w-full">
         <TabsList className="bg-card border border-border p-1 w-full justify-start rounded-xl h-auto flex-wrap">
            <TabsTrigger value="overview" className="rounded-lg data-[state=active]:bg-emerald-600 data-[state=active]:text-white font-semibold flex items-center gap-2 px-4 py-2">
               <Activity className="w-4 h-4" /> Overview
            </TabsTrigger>
            <TabsTrigger value="phases" className="rounded-lg data-[state=active]:bg-emerald-600 data-[state=active]:text-white font-semibold flex items-center gap-2 px-4 py-2">
               <ListTodo className="w-4 h-4" /> Phases & Tasks
            </TabsTrigger>
            <TabsTrigger value="boq" className="rounded-lg data-[state=active]:bg-emerald-600 data-[state=active]:text-white font-semibold flex items-center gap-2 px-4 py-2">
               <Boxes className="w-4 h-4" /> Bill of Quantities
            </TabsTrigger>
            <TabsTrigger value="labour" className="rounded-lg data-[state=active]:bg-emerald-600 data-[state=active]:text-white font-semibold flex items-center gap-2 px-4 py-2">
               <Hammer className="w-4 h-4" /> Labour & Equipment
            </TabsTrigger>
            <TabsTrigger value="financials" className="rounded-lg data-[state=active]:bg-emerald-600 data-[state=active]:text-white font-semibold flex items-center gap-2 px-4 py-2">
               <DollarSign className="w-4 h-4" /> GRNs & Expenses
            </TabsTrigger>
         </TabsList>
         
         <TabsContent value="overview" className="mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
               <div className="lg:col-span-2 bg-card border border-border rounded-3xl p-6 shadow-xs">
                  <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
                     <ListTodo className="w-5 h-5 text-emerald-600" /> Milestone Tracking
                  </h3>
                  {project.phases && project.phases.length > 0 ? (
                     <div className="space-y-6">
                       {project.phases.map(phase => (
                         <div key={phase.id} className="flex flex-col gap-2">
                           <div className="flex justify-between items-center text-sm font-semibold">
                             <span>{phase.name}</span>
                             <span className="text-muted-foreground">{phase.status}</span>
                           </div>
                           <Progress value={phase.status === 'Completed' ? 100 : phase.status === 'In Progress' ? 50 : 0} className="h-2" />
                         </div>
                       ))}
                     </div>
                  ) : (
                     <div className="text-sm text-muted-foreground text-center py-10 bg-muted/30 rounded-xl">No phases defined yet</div>
                  )}
               </div>
               
               <div className="space-y-6">
                  <div className="bg-card border border-border rounded-3xl p-6 shadow-xs">
                     <h3 className="text-lg font-bold flex items-center gap-2 mb-4">
                        <FileText className="w-5 h-5 text-emerald-600" /> Daily Reports
                     </h3>
                     <div className="text-sm text-muted-foreground text-center py-10 bg-muted/30 rounded-xl">
                        Awaiting Field Reports
                     </div>
                  </div>
               </div>
            </div>
         </TabsContent>
         
         {/* Other tabs will hold specific components */}
<TabsContent value="phases" className="mt-6">
              <div className="bg-card border border-border rounded-3xl p-6 shadow-xs">
                  <TaskKanban projectId={projectId} phases={project.phases || []} onChanged={fetchProject} />
              </div>
          </TabsContent>
         <TabsContent value="boq" className="mt-6">
             <ProjectBOQ projectId={projectId} projectPhases={project.phases || []} />
         </TabsContent>
<TabsContent value="labour" className="mt-6">
              <ProjectLabour projectId={projectId} />
          </TabsContent>
          <TabsContent value="financials" className="mt-6">
              <ProjectFinancials projectId={projectId} contractValue={project.contract_value} />
          </TabsContent>
      </Tabs>
    </div>
  );
}
