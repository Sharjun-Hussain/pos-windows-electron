"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/general/data-table";
import { 
  Plus, Trash2, Hammer, Activity
} from "lucide-react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";

export function ProjectLabour({ projectId }) {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();
  
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [employees, setEmployees] = useState([]);
  
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newItem, setNewItem] = useState({
    employee_id: '',
    date: new Date().toISOString().split('T')[0],
    hours_worked: 8,
    wage_rate: 0,
    notes: ''
  });

  const fetchData = React.useCallback(async () => {
    if (!session?.accessToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects/${projectId}/labour`, {
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });
      const result = await res.json();
      if (Array.isArray(result)) setData(result);
      else if (result.data) setData(result.data);
    } catch (err) {
      toast.error("Failed to load Labour Logs");
    } finally {
      setLoading(false);
    }
  }, [projectId, session]);

  const fetchEmployees = React.useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/hrm/employees`, {
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });
      const result = await res.json();
      if (result.status === 'success' || Array.isArray(result.data)) {
        setEmployees(Array.isArray(result.data) ? result.data : (result.data?.data || []));
      }
    } catch (err) {
      console.error(err);
    }
  }, [session]);

  useEffect(() => {
    fetchData();
    fetchEmployees();
  }, [fetchData, fetchEmployees]);

  const handleCreate = async () => {
    if (!newItem.employee_id || !newItem.date) {
      return toast.error("Please select an employee and date");
    }
    
    try {
       const hours = parseFloat(newItem.hours_worked);
       const wage = parseFloat(newItem.wage_rate);
       
       const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects/${projectId}/labour`, {
         method: 'POST',
         headers: { 
           Authorization: `Bearer ${session.accessToken}`,
           'Content-Type': 'application/json'
         },
         body: JSON.stringify({
           employee_id: newItem.employee_id,
           date: newItem.date,
           hours_worked: hours,
           wage_rate: wage,
           total_wage: hours * wage,
           notes: newItem.notes
         })
       });
       
       if (res.ok) {
         toast.success("Timesheet logged successfully");
         setIsAddOpen(false);
         setNewItem({ 
            employee_id: '', 
            date: new Date().toISOString().split('T')[0], 
            hours_worked: 8, wage_rate: 0, notes: '' 
         });
         fetchData();
       } else {
         const result = await res.json();
         toast.error(result.message || "Failed to log timesheet");
       }
    } catch (err) {
       toast.error("Error creating log");
    }
  };

  const columns = useMemo(() => [
    {
      accessorKey: "date",
      header: "Date",
      cell: ({ row }) => (
         <span className="font-semibold text-foreground">
            {format(new Date(row.getValue("date")), "MMM dd, yyyy")}
         </span>
      )
    },
    {
      accessorKey: "employee",
      header: "Worker",
      cell: ({ row }) => (
        <div className="flex flex-col py-1">
          <span className="font-semibold text-foreground">{row.original.employee?.name || "Unknown Worker"}</span>
          <span className="text-[10px] text-muted-foreground">{row.original.employee?.designation || "Labour"}</span>
        </div>
      )
    },
    {
      accessorKey: "hours_worked",
      header: "Hours",
      cell: ({ row }) => <span className="font-medium text-amber-600">{parseFloat(row.getValue("hours_worked") || 0)} hrs</span>
    },
    {
      accessorKey: "wage_rate",
      header: "Hourly Rate",
      cell: ({ row }) => <span className="text-muted-foreground">{formatCurrency(row.getValue("wage_rate") || 0)}</span>
    },
    {
      accessorKey: "total_wage",
      header: "Total Pay",
      cell: ({ row }) => <span className="font-bold text-emerald-600">{formatCurrency(row.getValue("total_wage") || 0)}</span>
    },
    {
       accessorKey: "notes",
       header: "Notes",
       cell: ({ row }) => <span className="text-muted-foreground text-xs">{row.getValue("notes") || '-'}</span>
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <div className="flex justify-end pr-4">
          <Button variant="ghost" size="icon" onClick={() => toast.error("Delete endpoint not configured.")} className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )
    }
  ], [formatCurrency]);

  const totalHours = useMemo(() => data.reduce((sum, item) => sum + parseFloat(item.hours_worked || 0), 0), [data]);
  const totalCost = useMemo(() => data.reduce((sum, item) => sum + parseFloat(item.total_wage || 0), 0), [data]);

  return (
    <div className="space-y-6">
      
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Hammer className="w-5 h-5 text-amber-600" /> Labour & Equipment Tracker
          </h3>
          <p className="text-xs font-medium text-muted-foreground mt-0.5">Track daily worker hours and site equipment utilization.</p>
        </div>
        
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="bg-amber-600 hover:bg-amber-700 text-white shadow-sm rounded-xl px-4 py-2">
              <Plus className="w-4 h-4 mr-2" /> Log Timesheet
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px] rounded-2xl">
            <DialogHeader>
              <DialogTitle>Log Daily Labour</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Worker</Label>
                <Select value={newItem.employee_id} onValueChange={(val) => {
                   const emp = employees.find(e => e.id === val);
                   // Give a simple default wage rate if none is available just for ease.
                   setNewItem({ ...newItem, employee_id: val, wage_rate: parseFloat(emp?.basic_salary || 500) / 160 }); // assuming 160 hrs/mo
                }}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select Employee" /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {employees.map(e => (
                      <SelectItem key={e.id} value={e.id}>{e.name} ({e.employee_id || e.designation || 'Labour'})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>Date of Work</Label>
                <Input type="date" className="rounded-xl" value={newItem.date} onChange={e => setNewItem({...newItem, date: e.target.value})} />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Hours Logged</Label>
                  <Input type="number" min="0.5" step="0.5" className="rounded-xl" value={newItem.hours_worked} onChange={e => setNewItem({...newItem, hours_worked: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label>Hourly Rate</Label>
                  <Input type="number" min="0" step="0.01" className="rounded-xl" value={newItem.wage_rate} onChange={e => setNewItem({...newItem, wage_rate: e.target.value})} />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Work Log / Notes</Label>
                <Input placeholder="What did they do today?" className="rounded-xl" value={newItem.notes} onChange={e => setNewItem({...newItem, notes: e.target.value})} />
              </div>
              
              <div className="bg-amber-500/10 p-3 rounded-xl flex items-center justify-between border border-amber-500/20 mt-2">
                 <span className="text-sm font-semibold text-amber-700 dark:text-amber-500">Day Wage</span>
                 <span className="text-lg font-black text-amber-700 dark:text-amber-500">
                    {formatCurrency((parseFloat(newItem.hours_worked || 0) * parseFloat(newItem.wage_rate || 0)).toFixed(2))}
                 </span>
              </div>
              
              <Button onClick={handleCreate} className="w-full bg-amber-600 hover:bg-amber-700 text-white rounded-xl h-11">
                Save Timesheet
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-2">
         <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col justify-center items-center">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Total Hours</span>
            <span className="text-2xl font-black text-amber-600">{totalHours} hrs</span>
         </div>
         <div className="bg-card border border-border rounded-2xl p-4 shadow-sm flex flex-col justify-center items-center">
            <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Labour Cost</span>
            <span className="text-2xl font-black text-emerald-600">{formatCurrency(totalCost)}</span>
         </div>
      </div>

      <div className="bg-card border border-border rounded-3xl shadow-xs overflow-hidden">
        <DataTable
           columns={columns}
           data={data}
           isLoading={loading}
           searchKey="employee.name"
           pagination={true}
        />
      </div>

    </div>
  );
}
