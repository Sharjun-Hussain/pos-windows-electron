"use client";
import { useState, useEffect } from "react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import api from "@/lib/axios";
import { useSession } from "next-auth/react";

export function MaintenanceConfigCard() {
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
                if(c) setConfig(c);
            })
            .finally(() => setIsLoading(false));
    }, [session]);

    const handleSave = async () => {
        try {
            await api.post('/maintenance/config', config, {
                headers: { Authorization: `Bearer ${session.accessToken}` }
            });
            toast.success("Maintenance settings updated successfully.");
        } catch (error) {
            toast.error("Failed to update maintenance settings.");
        }
    };

    if (isLoading) return null;

    return (
        <Card className="border-emerald-100 bg-emerald-50/20 mb-6">
            <CardHeader>
                <CardTitle className="text-emerald-700">Maintenance Mode Management</CardTitle>
                <CardDescription>Configure system alerts and maintenance blocks for customers.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="flex items-center space-x-2">
                    <Switch 
                        checked={config.enabled} 
                        onCheckedChange={(v) => setConfig({...config, enabled: v})} 
                    />
                    <Label className="font-bold">Enable Maintenance Features</Label>
                </div>

                {config.enabled && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4 bg-white p-4 rounded border">
                        <div className="flex flex-col gap-2">
                            <Label>Upcoming Maintenance Alert (Dismissible)</Label>
                            <Switch 
                                checked={config.enable_before_alert} 
                                onCheckedChange={(v) => setConfig({...config, enable_before_alert: v})} 
                            />
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label>Active Maintenance Mode (Blocks Users)</Label>
                            <Switch 
                                checked={config.is_maintenance_time} 
                                onCheckedChange={(v) => setConfig({...config, is_maintenance_time: v})} 
                            />
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label>Start Time (UTC)</Label>
                            <Input type="datetime-local" value={config.start_time || ""} onChange={(e) => setConfig({...config, start_time: e.target.value})} />
                        </div>
                        <div className="flex flex-col gap-2">
                            <Label>End Time (UTC)</Label>
                            <Input type="datetime-local" value={config.end_time || ""} onChange={(e) => setConfig({...config, end_time: e.target.value})} />
                        </div>
                        <div className="col-span-full space-y-2 mt-2 border-t pt-4">
                            <Label>English Message</Label>
                            <Input value={config.messages?.en || ""} onChange={(e) => setConfig({...config, messages: {...config.messages, en: e.target.value}})} />
                            <Label>Tamil Message</Label>
                            <Input value={config.messages?.ta || ""} onChange={(e) => setConfig({...config, messages: {...config.messages, ta: e.target.value}})} />
                            <Label>Sinhala Message</Label>
                            <Input value={config.messages?.si || ""} onChange={(e) => setConfig({...config, messages: {...config.messages, si: e.target.value}})} />
                        </div>
                    </div>
                )}

                <Button onClick={handleSave} className="mt-4 bg-emerald-600 hover:bg-emerald-700">Save Maintenance Config</Button>
            </CardContent>
        </Card>
    );
}
