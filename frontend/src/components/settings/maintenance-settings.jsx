"use client";
import { useState, useEffect } from "react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import api from "@/lib/axios";
import { useSession } from "next-auth/react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Calendar as CalendarIcon, Clock, HardDrive, Bell, Settings2, Globe, FileText, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function MaintenanceSettings() {
    const [config, setConfig] = useState({
        enabled: false,
        is_maintenance_time: false,
        enable_before_alert: false,
        start_time: "",
        end_time: "",
        messages: { en: "", ta: "", si: "" }
    });
    const [isLoading, setIsLoading] = useState(true);
    const { data: session } = useSession();

    useEffect(() => {
        if (!session?.accessToken) return;
        api.get('/system-maintenance/status', {
            headers: { Authorization: `Bearer ${session.accessToken}` }
        })
            .then(res => {
                const c = res.data?.data || res.data;
                if(c) {
                    setConfig(c);
                }
            })
            .finally(() => setIsLoading(false));
    }, [session]);

    const handleSave = async () => {
        try {
            await api.post('/maintenance/config', config, {
                headers: { Authorization: `Bearer ${session.accessToken}` }
            });
            toast.success("System maintenance schedule updated remotely.");
        } catch (error) {
            toast.error("Failed to update maintenance settings.");
        }
    };

    if (isLoading) return <div className="h-40 w-full animate-pulse bg-slate-100 rounded-xl"></div>;

    // Time picker helpers
    const handleDateUpdate = (field, newDate) => {
        if(!newDate) return;
        const current = config[field] ? new Date(config[field]) : new Date();
        newDate.setHours(current.getHours());
        newDate.setMinutes(current.getMinutes());
        
        // Output in format recognized by the API/local string (ISO fallback)
        setConfig({ ...config, [field]: newDate.toISOString() });
    };

    const handleTimeUpdate = (field, timeStr) => {
        if(!timeStr) return;
        const [hours, minutes] = timeStr.split(':');
        const current = config[field] ? new Date(config[field]) : new Date();
        current.setHours(Number(hours), Number(minutes));
        setConfig({ ...config, [field]: current.toISOString() });
    };

    const getTimeStr = (field) => {
        if (!config[field]) return "00:00";
        const d = new Date(config[field]);
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };

    const getDateObj = (field) => {
        return config[field] ? new Date(config[field]) : undefined;
    };

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header Area */}
            <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
                    <Settings2 className="w-6 h-6 text-emerald-500" />
                    System Maintenance
                </h1>
                <p className="text-slate-500 mt-2">Manage infrastructure lockouts, automate scheduled downtimes, and control maintenance broadcasts.</p>
            </div>

            {/* Main Controller Block */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                
                {/* Left Side: Scheduling Config */}
                <div className="lg:col-span-8 space-y-6">
                    
                    <div className="bg-white dark:bg-[#1a1b1e] border border-slate-200 dark:border-[#2a2b2e] rounded-3xl p-6 sm:p-8 shadow-sm">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-[#2a2b2e] pb-6 mb-6">
                            <div>
                                <h3 className="text-lg font-bold text-slate-800 dark:text-slate-200">Maintenance Engine Status</h3>
                                <p className="text-sm text-slate-500 mt-1">Master switch to enable or disable the entire maintenance infrastructure.</p>
                            </div>
                            <Switch 
                                checked={config.enabled} 
                                onCheckedChange={(v) => setConfig({...config, enabled: v})}
                                className="data-[state=checked]:bg-emerald-500"
                            />
                        </div>

                        {/* Config Panels */}
                        <div className={cn("space-y-8 transition-all duration-300", !config.enabled && "opacity-50 pointer-events-none")}>
                            
                            {/* Triggers */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="border border-slate-200 dark:border-[#2a2b2e] rounded-2xl p-5 hover:border-emerald-200 transition-colors">
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="bg-blue-50 dark:bg-blue-500/10 p-2.5 rounded-xl">
                                            <Bell className="w-5 h-5 text-blue-500" />
                                        </div>
                                        <Switch 
                                            checked={config.enable_before_alert} 
                                            onCheckedChange={(v) => setConfig({
                                                ...config, 
                                                enable_before_alert: v,
                                                ...(v ? { is_maintenance_time: false } : {})
                                            })} 
                                        />
                                    </div>
                                    <h4 className="font-semibold text-slate-800 dark:text-slate-200 text-sm">Pre-Maintenance Alert</h4>
                                    <p className="text-[12px] text-slate-500 mt-2 leading-relaxed">Show a dismissible floating header alert to notify online users about the upcoming maintenance.</p>
                                </div>
                                <div className="border border-slate-200 dark:border-[#2a2b2e] rounded-2xl p-5 hover:border-red-200 transition-colors">
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="bg-red-50 dark:bg-red-500/10 p-2.5 rounded-xl">
                                            <HardDrive className="w-5 h-5 text-red-500" />
                                        </div>
                                        <Switch 
                                            checked={config.is_maintenance_time} 
                                            onCheckedChange={(v) => setConfig({
                                                ...config, 
                                                is_maintenance_time: v,
                                                ...(v ? { enable_before_alert: false } : {})
                                            })} 
                                        />
                                    </div>
                                    <h4 className="font-semibold text-slate-800 dark:text-slate-200 text-sm">Active Enforced Lockout</h4>
                                    <p className="text-[12px] text-slate-500 mt-2 leading-relaxed">Instantly force all non-super-admin users into the lockout screen regardless of the schedule.</p>
                                </div>
                            </div>

                            {/* Shadcn Calendars */}
                            <div className="space-y-4 pt-4">
                                <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                    <CalendarIcon className="w-4 h-4 text-emerald-500" />
                                    Execution Schedule Window
                                </h4>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 dark:bg-slate-800/30 p-5 rounded-2xl border border-slate-100 dark:border-[#2a2b2e]">
                                    
                                    {/* Start Time Config */}
                                    <div className="space-y-3 min-w-0">
                                        <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Start Execution (UTC)</Label>
                                        <div className="flex flex-col gap-3">
                                            <Popover>
                                                <PopoverTrigger asChild>
                                                    <Button
                                                        variant={"outline"}
                                                        className={cn("w-full justify-start text-left font-normal bg-white dark:bg-[#1a1b1e] h-11 rounded-xl shadow-sm overflow-hidden", !config.start_time && "text-muted-foreground")}
                                                    >
                                                        <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
                                                        <span className="truncate">{getDateObj('start_time') ? format(getDateObj('start_time'), "MMM d, yyyy") : <span>Pick a date</span>}</span>
                                                    </Button>
                                                </PopoverTrigger>
                                                <PopoverContent className="w-auto p-0" align="start">
                                                    <Calendar
                                                        mode="single"
                                                        selected={getDateObj('start_time')}
                                                        onSelect={(d) => handleDateUpdate('start_time', d)}
                                                        initialFocus
                                                    />
                                                </PopoverContent>
                                            </Popover>
                                            <div className="relative shrink-0">
                                                <Input 
                                                    type="time" 
                                                    className="w-full h-11 rounded-xl bg-white dark:bg-[#1a1b1e] shadow-sm"
                                                    value={getTimeStr('start_time')}
                                                    onChange={(e) => handleTimeUpdate('start_time', e.target.value)}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* End Time Config */}
                                    <div className="space-y-3 min-w-0">
                                        <Label className="text-sm font-semibold text-slate-700 dark:text-slate-200">Service Restoration (UTC)</Label>
                                        <div className="flex flex-col gap-3">
                                            <Popover>
                                                <PopoverTrigger asChild>
                                                    <Button
                                                        variant={"outline"}
                                                        className={cn("w-full justify-start text-left font-normal bg-white dark:bg-[#1a1b1e] h-11 rounded-xl shadow-sm overflow-hidden", !config.end_time && "text-muted-foreground")}
                                                    >
                                                        <CalendarIcon className="mr-2 h-4 w-4 shrink-0" />
                                                        <span className="truncate">{getDateObj('end_time') ? format(getDateObj('end_time'), "MMM d, yyyy") : <span>Pick a date</span>}</span>
                                                    </Button>
                                                </PopoverTrigger>
                                                <PopoverContent className="w-auto p-0" align="start">
                                                    <Calendar
                                                        mode="single"
                                                        selected={getDateObj('end_time')}
                                                        onSelect={(d) => handleDateUpdate('end_time', d)}
                                                        initialFocus
                                                    />
                                                </PopoverContent>
                                            </Popover>
                                            <div className="relative shrink-0">
                                                <Input 
                                                    type="time" 
                                                    className="w-full h-11 rounded-xl bg-white dark:bg-[#1a1b1e] shadow-sm"
                                                    value={getTimeStr('end_time')}
                                                    onChange={(e) => handleTimeUpdate('end_time', e.target.value)}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                </div>
                            </div>
                            
                            {/* Multilingual Communications */}
                            <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-[#2a2b2e]">
                                <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2">
                                    <Globe className="w-4 h-4 text-emerald-500" />
                                    Multilingual Display Messages
                                </h4>
                                
                                <div className="space-y-4">
                                    <div className="grid gap-2">
                                        <Label className="text-xs font-semibold text-slate-500 flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div> English Communication</Label>
                                        <Input 
                                            value={config.messages?.en || ""} 
                                            onChange={(e) => setConfig({...config, messages: {...config.messages, en: e.target.value}})} 
                                            placeholder="We are preparing for a scheduled infrastructure upgrade..."
                                            className="h-11 rounded-xl bg-slate-50/50"
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label className="text-xs font-semibold text-slate-500 flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-amber-500"></div> Tamil Translation</Label>
                                        <Input 
                                            value={config.messages?.ta || ""} 
                                            onChange={(e) => setConfig({...config, messages: {...config.messages, ta: e.target.value}})} 
                                            className="h-11 rounded-xl bg-slate-50/50"
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label className="text-xs font-semibold text-slate-500 flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-rose-500"></div> Sinhala Translation</Label>
                                        <Input 
                                            value={config.messages?.si || ""} 
                                            onChange={(e) => setConfig({...config, messages: {...config.messages, si: e.target.value}})} 
                                            className="h-11 rounded-xl bg-slate-50/50"
                                        />
                                    </div>
                                </div>
                            </div>

                        </div>
                    </div>
                </div>

                {/* Right Side: Overview & Save */}
                <div className="lg:col-span-4 space-y-6">
                    <div className="bg-slate-50 dark:bg-[#1a1b1e]/50 border border-slate-200 dark:border-[#2a2b2e] rounded-3xl p-6 shadow-sm sticky top-24">
                        <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-500/10 rounded-2xl flex items-center justify-center mb-6">
                            <Settings2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                        </div>
                        
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">Deploy Schedule</h3>
                        <p className="text-sm text-slate-500 mb-8 leading-relaxed">
                            Updating the schedule immediately pushes the new state to all active client sessions. If "Active Lockout" is checked, users will be logged out instantly.
                        </p>

                        <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-100 dark:border-amber-500/20 p-4 rounded-xl mb-6">
                            <div className="flex gap-3">
                                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                                <div>
                                    <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-400">Super Admin Access</h4>
                                    <p className="text-[12px] text-amber-700/80 dark:text-amber-400/80 mt-1 leading-relaxed">Super Admins can bypass the lockout via the overlay button at any time.</p>
                                </div>
                            </div>
                        </div>

                        <Button 
                            size="lg" 
                            onClick={handleSave} 
                            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold h-12 shadow-sm"
                        >
                            Sync to Production
                        </Button>
                    </div>
                </div>

            </div>
        </div>
    );
}
