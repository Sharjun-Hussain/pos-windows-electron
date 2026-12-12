"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { 
  Building, FolderKanban, Users, Search, Activity
} from "lucide-react";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

export default function ClientProjectsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const { formatCurrency } = useAppSettings();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    async function fetchProjects() {
      if (!session?.accessToken) return;
      setLoading(true);
      try {
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects`, {
          headers: { Authorization: `Bearer ${session.accessToken}` },
        });
        const result = await res.json();
        if (result.status === 'success' || Array.isArray(result.data)) {
           const rawData = Array.isArray(result.data) ? result.data : (result.data?.data || []);
           setProjects(rawData);
        }
      } catch (error) {
        toast.error("Failed to fetch projects");
      } finally {
        setLoading(false);
      }
    }
    fetchProjects();
  }, [session]);

  const clientsMap = useMemo(() => {
    const map = new Map();
    projects.forEach(project => {
      const clientId = project.customer_id || project.client?.id || 'internal';
      const clientName = project.client?.name || 'Internal Operations';
      
      if (!map.has(clientId)) {
        map.set(clientId, {
           id: clientId,
           name: clientName,
           email: project.client?.email || 'N/A',
           phone: project.client?.phone || 'N/A',
           projects: [],
           totalBudget: 0,
           activeProjects: 0
        });
      }
      
      const client = map.get(clientId);
      client.projects.push(project);
      client.totalBudget += parseFloat(project.budget || project.contract_value || 0);
      if (project.status === 'In Progress' || project.status === 'Not Started') {
        client.activeProjects += 1;
      }
    });
    return Array.from(map.values());
  }, [projects]);

  const filteredClients = useMemo(() => {
    if (!search) return clientsMap;
    const lower = search.toLowerCase();
    return clientsMap.filter(c => c.name.toLowerCase().includes(lower) || c.email.toLowerCase().includes(lower));
  }, [search, clientsMap]);

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Activity className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6">
       
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
           <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
              <Users className="w-6 h-6" />
           </div>
           <div>
              <h1 className="text-2xl font-black text-foreground tracking-tight">Client Portfolios</h1>
              <p className="text-sm font-medium text-muted-foreground mt-1">Manage ongoing construction projects grouped by clients.</p>
           </div>
        </div>
        
        <div className="relative w-full md:w-72">
           <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
           <Input 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search clients..." 
              className="pl-9 rounded-xl border-border bg-card shadow-sm h-11"
           />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
        {filteredClients.map(client => (
           <Card key={client.id} className="rounded-3xl border border-border shadow-sm overflow-hidden hover:shadow-md transition-shadow group">
              <CardHeader className="bg-muted/30 pb-4 border-b border-border/50">
                 <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                       <Avatar className="h-12 w-12 border-2 border-background shadow-sm">
                          <AvatarFallback className="bg-emerald-600 text-white font-bold">
                             {client.name.substring(0, 2).toUpperCase()}
                          </AvatarFallback>
                       </Avatar>
                       <div>
                          <CardTitle className="text-base font-bold text-foreground line-clamp-1">{client.name}</CardTitle>
                          <CardDescription className="text-xs font-semibold mt-0.5">{client.activeProjects} Active Projects</CardDescription>
                       </div>
                    </div>
                 </div>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                 
                 <div className="flex items-center justify-between text-sm py-2 border-b border-border/50">
                   <span className="text-muted-foreground font-semibold">Total Portfolio Value</span>
                   <span className="font-black text-emerald-600">{formatCurrency(client.totalBudget)}</span>
                 </div>

                 <div className="space-y-3 pt-2">
                   <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Active Sites</span>
                   {client.projects.slice(0, 3).map(p => (
                      <div key={p.id} className="flex items-center justify-between p-2 rounded-xl bg-card border border-border hover:bg-muted/50 cursor-pointer transition-colors" onClick={() => router.push(`/projects/${p.id}`)}>
                         <div className="flex items-center gap-2 overflow-hidden">
                            <FolderKanban className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                            <span className="text-xs font-bold text-foreground line-clamp-1">{p.name}</span>
                         </div>
                         <Badge variant="secondary" className="text-[10px] uppercase shadow-none">{p.status}</Badge>
                      </div>
                   ))}
                   {client.projects.length > 3 && (
                      <div className="text-center pt-1">
                         <span className="text-[11px] font-bold text-emerald-600">+ {client.projects.length - 3} more projects</span>
                      </div>
                   )}
                 </div>

                 <div className="pt-2">
                   <Button variant="outline" className="w-full h-9 rounded-xl border-emerald-500/30 text-emerald-600 hover:bg-emerald-50 font-bold shadow-none group-hover:bg-emerald-600 group-hover:text-white transition-colors" onClick={() => router.push(`/customers?search=${client.name}`)}>
                      View Client Profile
                   </Button>
                 </div>
              </CardContent>
           </Card>
        ))}
        {filteredClients.length === 0 && (
           <div className="col-span-full py-20 text-center flex flex-col items-center">
              <Building className="w-12 h-12 text-muted-foreground opacity-20 mb-4" />
              <p className="text-muted-foreground font-medium">No clients found matching your search.</p>
           </div>
        )}
      </div>

    </div>
  );
}
