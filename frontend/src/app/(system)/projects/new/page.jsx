"use client";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { 
  FolderPlus, Building, DollarSign, Calendar, FileText, User
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";

export default function NewProjectPage() {
  const { data: session } = useSession();
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [formData, setFormData] = useState({
    name: "",
    customer_id: "",
    manager_id: "",
    start_date: "",
    end_date: "",
    contract_value: "",
    status: "Not Started",
    description: "",
  });

  useEffect(() => {
    async function fetchFormOptions() {
      if (!session?.accessToken) return;
      try {
        const [custRes, empRes] = await Promise.all([
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/customers`, { headers: { Authorization: `Bearer ${session.accessToken}` } }),
          fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/hrm/employees`, { headers: { Authorization: `Bearer ${session.accessToken}` } })
        ]);
        
        const custData = await custRes.json();
        const empData = await empRes.json();
        
        if (custData.status === 'success' || Array.isArray(custData.data)) {
           setCustomers(Array.isArray(custData.data) ? custData.data : (custData.data?.data || []));
        }
        
        if (empData.status === 'success' || Array.isArray(empData.data)) {
           setEmployees(Array.isArray(empData.data) ? empData.data : (empData.data?.data || []));
        }
      } catch (err) {
        console.error("Failed to load options");
      }
    }
    fetchFormOptions();
  }, [session]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (name, value) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name) return toast.error("Project name is required");
    
    setLoading(true);
    try {
      const payload = {
         ...formData,
         contract_value: formData.contract_value ? parseFloat(formData.contract_value) : 0,
         customer_id: formData.customer_id === "none" ? null : formData.customer_id,
         manager_id: formData.manager_id === "none" ? null : formData.manager_id,
      };

      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects`, {
        method: "POST",
        headers: { 
          Authorization: `Bearer ${session.accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      
      const result = await res.json();
      if (res.ok && (result.status === 'success' || result.id)) {
        toast.success("Project created successfully");
        router.push(`/projects/${result.id || result.data?.id}`);
      } else {
        toast.error(result.message || "Failed to create project");
      }
    } catch (err) {
      toast.error("An error occurred while creating project");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 md:p-6 lg:p-8 w-full max-w-4xl mx-auto space-y-6">
      
      <div className="flex items-center gap-4">
        <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
          <FolderPlus className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-black text-foreground tracking-tight">Create New Project</h1>
          <p className="text-sm font-medium text-muted-foreground mt-1">Setup your construction site, client details, and budgets.</p>
        </div>
      </div>

      <Card className="rounded-3xl border border-border shadow-sm overflow-hidden">
        <CardContent className="p-6 md:p-8">
           <form onSubmit={handleSubmit} className="space-y-6">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 {/* Project Name */}
                 <div className="space-y-2 md:col-span-2">
                    <Label className="text-muted-foreground font-bold">Project / Site Name <span className="text-rose-500">*</span></Label>
                    <div className="relative">
                       <Building className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-600" />
                       <Input 
                         name="name"
                         placeholder="e.g. Skyline Residency Phase 1" 
                         value={formData.name} onChange={handleChange}
                         className="pl-9 h-12 rounded-xl text-lg font-bold" 
                         required
                       />
                    </div>
                 </div>

                 {/* Client / Customer */}
                 <div className="space-y-2">
                    <Label className="text-muted-foreground font-bold">Client (Customer)</Label>
                    <Select value={formData.customer_id} onValueChange={(val) => handleSelectChange('customer_id', val)}>
                      <SelectTrigger className="h-11 rounded-xl">
                         <div className="flex items-center gap-2">
                            <User className="w-4 h-4 text-muted-foreground" />
                            <SelectValue placeholder="Select Client (Optional)" />
                         </div>
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="none">Internal / No Client</SelectItem>
                        {customers.map(c => (
                          <SelectItem key={c.id} value={c.id}>{c.name} ({c.phone})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                 </div>

                 {/* Manager */}
                 <div className="space-y-2">
                    <Label className="text-muted-foreground font-bold">Project Manager</Label>
                    <Select value={formData.manager_id} onValueChange={(val) => handleSelectChange('manager_id', val)}>
                      <SelectTrigger className="h-11 rounded-xl">
                         <div className="flex items-center gap-2">
                            <User className="w-4 h-4 text-muted-foreground" />
                            <SelectValue placeholder="Select Manager (Optional)" />
                         </div>
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="none">Unassigned</SelectItem>
                        {employees.map(e => (
                          <SelectItem key={e.id} value={e.id}>{e.name} ({e.designation})</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                 </div>

                 {/* Dates */}
                 <div className="space-y-2">
                    <Label className="text-muted-foreground font-bold">Expected Start Date</Label>
                    <div className="relative">
                       <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                       <Input 
                         type="date" name="start_date"
                         value={formData.start_date} onChange={handleChange}
                         className="pl-9 h-11 rounded-xl" 
                       />
                    </div>
                 </div>
                 
                 <div className="space-y-2">
                    <Label className="text-muted-foreground font-bold">Expected End Date</Label>
                    <div className="relative">
                       <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                       <Input 
                         type="date" name="end_date"
                         value={formData.end_date} onChange={handleChange}
                         className="pl-9 h-11 rounded-xl" 
                       />
                    </div>
                 </div>

                 {/* Budget */}
                 <div className="space-y-2 md:col-span-2 max-w-sm">
                    <Label className="text-muted-foreground font-bold">Total Contract Value (Budget)</Label>
                    <div className="relative">
                       <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-600" />
                       <Input 
                         type="number" min="0" step="0.01" name="contract_value"
                         placeholder="0.00"
                         value={formData.contract_value} onChange={handleChange}
                         className="pl-9 h-11 rounded-xl font-bold bg-emerald-50/50 focus:bg-background" 
                       />
                    </div>
                 </div>

                 {/* Description */}
                 <div className="space-y-2 md:col-span-2">
                    <Label className="text-muted-foreground font-bold">Project Scope & Description</Label>
                    <div className="relative">
                       <FileText className="absolute left-3 top-4 w-4 h-4 text-muted-foreground" />
                       <Textarea 
                         name="description"
                         placeholder="Enter brief details about the project requirements..."
                         value={formData.description} onChange={handleChange}
                         className="pl-9 min-h-[100px] rounded-xl pt-4" 
                       />
                    </div>
                 </div>
              </div>

              <div className="pt-6 border-t border-border flex justify-end gap-3">
                 <Button type="button" variant="ghost" className="rounded-xl font-bold" onClick={() => router.back()}>Cancel</Button>
                 <Button type="submit" disabled={loading} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-11 px-8 font-bold shadow-sm shadow-emerald-500/20">
                    {loading ? "Creating..." : "Create Project"}
                 </Button>
              </div>

           </form>
        </CardContent>
      </Card>

    </div>
  );
}
