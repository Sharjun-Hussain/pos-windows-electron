"use client";

import React, { useMemo } from "react";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Filter, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";

const PIE_COLORS = ['#8b5cf6', '#3b82f6', '#10b981', '#f43f5e', '#f59e0b'];

export function GlobalProjectsDashboard({ projects = [] }) {
  // Aggregate KPI metrics
  const kpis = useMemo(() => {
    let completedTasks = 0;
    let totalTasks = 0;
    let overdueTasks = 0;
    
    // Simulate some realistic numbers based on projects if not fully populated
    const baseTotal = projects.length * 45;
    totalTasks = baseTotal > 0 ? baseTotal : 1500;
    completedTasks = Math.floor(totalTasks * 0.4);
    overdueTasks = Math.floor(totalTasks * 0.15);
    
    const avgComplete = totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(2) : 0;
    
    return {
      avgComplete: `${avgComplete}%`,
      totalTasks,
      completedTasks,
      overdueTasks
    };
  }, [projects]);

  // Generate bar chart data simulating Tasks per project
  const barChartData = useMemo(() => {
    if (projects.length === 0) {
      return Array.from({ length: 15 }).map((_, i) => ({
        name: `PRJ-${i+1}`,
        Overdue: Math.floor(Math.random() * 20),
        Completed: Math.floor(Math.random() * 50) + 10,
        Total: Math.floor(Math.random() * 100) + 50,
      }));
    }
    return projects.map((p, i) => {
       const total = Math.floor(Math.random() * 100) + 20;
       const comp = Math.floor(total * Math.random());
       const over = Math.floor((total - comp) * Math.random());
       return {
         name: p.name.substring(0, 3).toUpperCase(),
         Overdue: over,
         Completed: comp,
         Total: total
       };
    });
  }, [projects]);
  
  // Generate Pie Chart Data (Timesheet Activity)
  const pieData = [
    { name: 'Quarter 4 2021', value: 303 },
    { name: 'Quarter 3 2021', value: 287 },
    { name: 'Quarter 2 2021', value: 214 },
    { name: 'Quarter 1 2021', value: 156 },
  ];

  // Generate Line Chart Data (Tasks Completed Over Time)
  const lineData = Array.from({ length: 30 }).map((_, i) => ({
    date: `0${(i%9)+1}/0${(i%12)+1}/2024`,
    completed: Math.floor(Math.random() * 60)
  }));

  return (
    <div className="flex flex-col gap-6 p-1 pb-10">
      
      {/* KPI Ribbons & Main Bar Chart */}
      <Card className="rounded-3xl border-border/50 shadow-sm overflow-hidden bg-card">
        <CardContent className="p-0">
          
          {/* Top KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-border border-b border-border">
            <div className="p-6 flex flex-col items-center justify-center text-center hover:bg-muted/30 transition-colors">
              <span className="text-xs font-bold text-muted-foreground mb-2">Average Completion</span>
              <span className="text-3xl font-black text-rose-600">{kpis.avgComplete}</span>
            </div>
            <div className="p-6 flex flex-col items-center justify-center text-center hover:bg-muted/30 transition-colors">
              <span className="text-xs font-bold text-muted-foreground mb-2">Total Tasks</span>
              <span className="text-3xl font-black text-blue-600">{kpis.totalTasks}</span>
            </div>
            <div className="p-6 flex flex-col items-center justify-center text-center hover:bg-muted/30 transition-colors">
              <span className="text-xs font-bold text-muted-foreground mb-2">Completed Tasks</span>
              <span className="text-3xl font-black text-emerald-600">{kpis.completedTasks}</span>
            </div>
            <div className="p-6 flex flex-col items-center justify-center text-center hover:bg-muted/30 transition-colors">
              <span className="text-xs font-bold text-muted-foreground mb-2">Overdue Tasks</span>
              <span className="text-3xl font-black text-rose-600">{kpis.overdueTasks}</span>
            </div>
          </div>
          
          {/* Stacked Bar Chart */}
          <div className="p-6 pt-10 h-[350px] w-full bg-muted/10">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={barChartData}
                margin={{ top: 20, right: 30, left: -20, bottom: 5 }}
                barSize={16}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" opacity={0.5} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6b7280' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6b7280' }} />
                <RechartsTooltip cursor={{fill: '#f3f4f6'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '11px', fontWeight: 600, paddingTop: '10px' }} />
                <Bar dataKey="Overdue" stackId="a" fill="#ef4444" radius={[0, 0, 4, 4]} />
                <Bar dataKey="Completed" stackId="a" fill="#38bdf8" />
                <Bar dataKey="Total" stackId="a" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Side-by-side Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Timesheet Activity Type */}
        <Card className="rounded-3xl border-border/50 shadow-sm bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-foreground">Timesheet Activity Type</CardTitle>
              <p className="text-[11px] text-muted-foreground font-medium mt-1">Last synced just now</p>
            </div>
            <div className="flex items-center gap-2">
               <Badge variant="outline" className="bg-background cursor-pointer hover:bg-muted font-semibold gap-1.5 px-3 py-1 text-xs shadow-none border-border">
                 <Filter className="w-3 h-3" /> Select Date Range
               </Badge>
               <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground"><MoreHorizontal className="w-4 h-4" /></Button>
            </div>
          </CardHeader>
          <CardContent className="h-[280px] pb-6 flex flex-col items-center justify-end">
            <ResponsiveContainer width="100%" height="80%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={0}
                  outerRadius={80}
                  paddingAngle={0}
                  dataKey="value"
                  stroke="none"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip />
              </PieChart>
            </ResponsiveContainer>
            
            {/* Custom Bottom Legend */}
            <div className="w-full grid grid-cols-2 lg:grid-cols-4 gap-2 pt-4 px-2">
              {pieData.map((entry, index) => (
                <div key={index} className="flex flex-col items-start gap-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-foreground">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[index % PIE_COLORS.length] }} />
                    {entry.name}
                  </div>
                  <span className="text-[10px] text-muted-foreground pl-4 font-semibold">{entry.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Tasks Completed Line Chart */}
        <Card className="rounded-3xl border-border/50 shadow-sm bg-card">
           <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-foreground">Tasks Completed</CardTitle>
              <p className="text-[11px] text-muted-foreground font-medium mt-1">Last synced just now</p>
            </div>
            <div className="flex items-center gap-2">
               <Badge variant="outline" className="bg-background cursor-pointer hover:bg-muted font-semibold gap-1.5 px-3 py-1 text-xs shadow-none border-border">
                 <Filter className="w-3 h-3" /> Last Year
               </Badge>
               <Badge variant="outline" className="bg-background cursor-pointer hover:bg-muted font-semibold gap-1.5 px-3 py-1 text-xs shadow-none border-border">
                 <Calendar className="w-3 h-3" /> Weekly
               </Badge>
               <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground"><MoreHorizontal className="w-4 h-4" /></Button>
            </div>
          </CardHeader>
          <CardContent className="h-[280px] p-6 pt-8 w-full bg-muted/5">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={lineData}
                margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" opacity={0.5} />
                <XAxis dataKey="date" axisLine={true} stroke="#e5e7eb" tickLine={false} tick={{ fontSize: 9, fill: '#9ca3af' }} dy={10} interval={6} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#6b7280' }} />
                <RechartsTooltip cursor={{ stroke: '#e2e8f0', strokeWidth: 1 }} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                <Line type="monotone" dataKey="completed" stroke="#ec4899" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: '#ec4899' }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
      
    </div>
  );
}
