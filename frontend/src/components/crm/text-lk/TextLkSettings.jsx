"use client";
import { BRAND } from "@/config/brand";

import React, { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { 
  ShieldCheck, 
  Save, 
  ExternalLink, 
  CheckCircle2, 
  XCircle,
  Smartphone,
  Eye,
  EyeOff,
  Zap,
  FileText,
  Cloud,
  MessageSquare
} from "lucide-react";
import { useSearchParams, useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export function TextLkSettings() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [connectingDrive, setConnectingDrive] = useState(false);
  const [driveConnected, setDriveConnected] = useState(false);
  
  const [config, setConfig] = useState({
    apiKey: "",
    senderId: "",
    enabled: false,
    enableOrderSms: false,
    orderSmsTemplate: "Hi {customer_name}, your order {invoice_number} is successful. Total: {total_amount}",
    distributorSmsTemplate: "Hi {customer_name}, your wholesale order {invoice_number} is successful. Total: {total_amount}",
    enableInvoiceAttachment: false
  });

  useEffect(() => {
    fetchConfig();
    
    // Handle Google Drive Callback
    const code = searchParams.get("code");
    if (code) {
        handleDriveCallback(code);
    }
  }, [searchParams]);

  const handleDriveCallback = async (code) => {
    setConnectingDrive(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/crm/text-lk/drive/callback`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({ code })
      });
      const data = await response.json();
      if (response.ok) {
        toast.success("Google Drive connected successfully!");
        setDriveConnected(true);
        router.replace('/apps/text-lk', undefined, { shallow: true });
      } else {
        toast.error(data.message || "Failed to connect Google Drive");
      }
    } catch (error) {
      toast.error("Error connecting to Google Drive");
    } finally {
      setConnectingDrive(false);
    }
  };

  const fetchConfig = async () => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/crm/text-lk/config`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      if (response.ok) {
        const data = await response.json();
        setConfig({
          apiKey: data.data.config.apiKey || "",
          senderId: data.data.config.senderId || "",
          enabled: data.data.enabled || false,
          enableOrderSms: data.data.config.enableOrderSms || false,
          orderSmsTemplate: data.data.config.orderSmsTemplate || "Hi {customer_name}, your order {invoice_number} is successful. Total: {total_amount}",
          distributorSmsTemplate: data.data.config.distributorSmsTemplate || "Hi {customer_name}, your wholesale order {invoice_number} is successful. Total: {total_amount}",
          enableInvoiceAttachment: data.data.config.enableInvoiceAttachment || false
        });
        setDriveConnected(data.data.googleDriveConnected || false);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/crm/text-lk/config`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify(config)
      });

      if (!response.ok) throw new Error("Failed to save settings");
      toast.success("Settings saved successfully");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/crm/text-lk/test`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.accessToken}`
        },
        body: JSON.stringify({ apiKey: config.apiKey })
      });

      const data = await response.json();
      if (response.ok) {
        toast.success(data.message || "Connection verified");
      } else {
        toast.error(data.message || "Connection failed");
      }
    } catch (error) {
      toast.error("Handshake failed");
    } finally {
      setTesting(false);
    }
  };

  const handleConnectDrive = async () => {
    setConnectingDrive(true);
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/crm/text-lk/drive/auth-url`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      const data = await response.json();
      if (response.ok && data.data.url) {
        window.location.href = data.data.url;
      } else {
        toast.error("Failed to generate Google Drive Auth URL");
        setConnectingDrive(false);
      }
    } catch (error) {
      toast.error("Error initiating Google Drive connection");
      setConnectingDrive(false);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* API Credentials */}
        <Card className="lg:col-span-2 border-border bg-card shadow-xs rounded-xl">
          <CardHeader className="border-b border-border bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <CardTitle className="text-base font-bold text-foreground">API Integration</CardTitle>
                <CardDescription className="text-xs text-muted-foreground">Configure your Text.lk v3 credentials</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div className="flex items-center justify-between p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5">
              <div className="space-y-1">
                <Label className="text-sm font-bold flex items-center gap-2 text-foreground">
                  Enable Text.lk Integration
                  <Badge className="bg-emerald-600 dark:bg-emerald-500 h-4 text-[9px]">REST.V3</Badge>
                </Label>
                <p className="text-xs text-muted-foreground font-medium">Activate the SMS engine and digital receipts</p>
              </div>
              <Switch 
                checked={config.enabled} 
                onCheckedChange={(val) => setConfig(prev => ({ ...prev, enabled: val }))}
                className="data-[state=checked]:bg-emerald-600 dark:data-[state=checked]:bg-emerald-500 cursor-pointer"
              />
            </div>

            <div className="grid gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">API Key</Label>
                <div className="relative group">
                  <Input 
                    type={showKey ? "text" : "password"} 
                    placeholder="Enter your Text.lk API v3 Token" 
                    className="pr-10 h-11 font-mono text-sm bg-muted/40 border-border focus-visible:ring-emerald-500 text-foreground"
                    value={config.apiKey}
                    onChange={(e) => setConfig(prev => ({ ...prev, apiKey: e.target.value }))}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute right-1 top-1 h-9 w-9 p-0 hover:bg-background rounded-md text-muted-foreground active:scale-90 transition-transform"
                    onClick={() => setShowKey(!showKey)}
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Sender ID</Label>
                <Input 
                  placeholder={`e.g. ${BRAND.name.toUpperCase()}`} 
                  className="h-11 font-bold text-sm bg-muted/40 border-border focus-visible:ring-emerald-500 text-foreground"
                  value={config.senderId}
                  onChange={(e) => setConfig(prev => ({ ...prev, senderId: e.target.value }))}
                />
                <p className="text-[10px] text-muted-foreground font-medium">Must be approved on your Text.lk portal</p>
              </div>
            </div>

            <div className="pt-4 flex items-center gap-3">
              <Button 
                className="bg-emerald-600 hover:bg-emerald-700 h-10 px-6 font-bold shadow-md shadow-emerald-500/20 dark:shadow-emerald-500/5 active:scale-95 transition-transform"
                onClick={handleSave}
                disabled={loading}
              >
                <Save className="mr-2 h-4 w-4" />
                Save Configuration
              </Button>
              <Button 
                variant="outline" 
                className="h-10 px-6 font-bold border-border text-foreground hover:bg-muted/40 active:scale-95 transition-transform"
                onClick={handleTest}
                disabled={testing || !config.apiKey}
              >
                <Zap className={`mr-2 h-4 w-4 ${testing ? 'animate-pulse text-amber-500' : ''}`} />
                Test Connection
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Order Notifications */}
        <Card className="lg:col-span-2 border-border bg-card shadow-xs rounded-xl">
          <CardHeader className="border-b border-border bg-muted/30">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <MessageSquare className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <CardTitle className="text-base font-bold text-foreground">Automated Order Notifications</CardTitle>
                <CardDescription className="text-xs text-muted-foreground">Send SMS receipts and invoices automatically</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-6">
            <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-muted/30">
              <div className="space-y-1">
                <Label className="text-sm font-bold flex items-center gap-2 text-foreground">
                  Send SMS on Successful Sale
                </Label>
                <p className="text-xs text-muted-foreground font-medium">Trigger an SMS instantly when a sale is completed.</p>
              </div>
              <Switch 
                checked={config.enableOrderSms} 
                onCheckedChange={(val) => setConfig(prev => ({ ...prev, enableOrderSms: val }))}
                className="data-[state=checked]:bg-emerald-600 dark:data-[state=checked]:bg-emerald-500 cursor-pointer"
              />
            </div>

            {config.enableOrderSms && (
              <div className="grid gap-6 animate-in fade-in duration-300">
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Retail SMS Template</Label>
                  <textarea 
                    className="flex min-h-[100px] w-full rounded-md border border-border bg-muted/40 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                    placeholder="Enter your message template"
                    value={config.orderSmsTemplate}
                    onChange={(e) => setConfig(prev => ({ ...prev, orderSmsTemplate: e.target.value }))}
                  />
                  <p className="text-[10px] text-muted-foreground font-medium">
                    Available variables: <code className="bg-muted px-1 rounded">{'{customer_name}'}</code>, <code className="bg-muted px-1 rounded">{'{invoice_number}'}</code>, <code className="bg-muted px-1 rounded">{'{total_amount}'}</code>, <code className="bg-muted px-1 rounded">{'{invoice_link}'}</code>
                  </p>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Distributor SMS Template</Label>
                  <textarea 
                    className="flex min-h-[100px] w-full rounded-md border border-border bg-muted/40 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                    placeholder="Enter your wholesale message template"
                    value={config.distributorSmsTemplate}
                    onChange={(e) => setConfig(prev => ({ ...prev, distributorSmsTemplate: e.target.value }))}
                  />
                  <p className="text-[10px] text-muted-foreground font-medium">
                    Available variables: <code className="bg-muted px-1 rounded">{'{customer_name}'}</code>, <code className="bg-muted px-1 rounded">{'{invoice_number}'}</code>, <code className="bg-muted px-1 rounded">{'{total_amount}'}</code>, <code className="bg-muted px-1 rounded">{'{invoice_link}'}</code>
                  </p>
                </div>

                <div className="flex items-start justify-between p-4 rounded-xl border border-blue-500/20 bg-blue-500/5">
                  <div className="space-y-3 w-full">
                    <div className="flex items-center justify-between">
                        <div className="space-y-1">
                            <Label className="text-sm font-bold flex items-center gap-2 text-foreground">
                                Attach Google Drive Invoice Link
                            </Label>
                            <p className="text-xs text-muted-foreground font-medium">Generate PDF invoice and auto-upload to your Google Drive.</p>
                        </div>
                        <Switch 
                            checked={config.enableInvoiceAttachment} 
                            onCheckedChange={(val) => setConfig(prev => ({ ...prev, enableInvoiceAttachment: val }))}
                            className="data-[state=checked]:bg-blue-600 dark:data-[state=checked]:bg-blue-500 cursor-pointer"
                        />
                    </div>

                    {config.enableInvoiceAttachment && (
                        <div className="pt-3 border-t border-blue-500/10 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <Cloud className="w-4 h-4 text-blue-500" />
                                <span className="text-xs font-semibold">{driveConnected ? "Google Drive Connected" : "Google Drive Not Connected"}</span>
                                {driveConnected && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                            </div>
                            <Button
                                size="sm"
                                variant={driveConnected ? "outline" : "default"}
                                onClick={handleConnectDrive}
                                disabled={connectingDrive}
                                className={driveConnected ? "h-8" : "bg-blue-600 hover:bg-blue-700 h-8 text-white"}
                            >
                                {connectingDrive ? "Connecting..." : (driveConnected ? "Reconnect Drive" : "Connect Google Drive")}
                            </Button>
                        </div>
                    )}
                  </div>
                </div>
              </div>
            )}
            <div className="pt-4 flex items-center gap-3">
              <Button 
                className="bg-emerald-600 hover:bg-emerald-700 h-10 px-6 font-bold shadow-md active:scale-95 transition-transform"
                onClick={handleSave}
                disabled={loading}
              >
                <Save className="mr-2 h-4 w-4" />
                Save Preferences
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Support Card */}
        <Card className="border-border bg-card shadow-xs rounded-xl">
          <CardHeader>
            <CardTitle className="text-sm font-bold text-foreground">Need Help?</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 rounded-lg bg-muted/40 border border-border space-y-3">
              <div className="flex items-center gap-3 text-foreground">
                <Smartphone className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-bold">Text.lk Dashboard</span>
              </div>
              <p className="text-[11px] text-muted-foreground leading-relaxed font-medium">
                Log in to your Text.lk portal to acquire your API Token and register your Sender ID for Sri Lanka.
              </p>
              <Button 
                variant="link" 
                className="h-auto p-0 text-emerald-600 dark:text-emerald-400 text-[11px] font-bold hover:underline"
                onClick={() => window.open('https://app.text.lk/', '_blank')}
              >
                Open Dashboard <ExternalLink className="ml-1 h-3 w-3" />
              </Button>
            </div>

            <div className="space-y-2">
              <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-80">Requirements</h4>
              <ul className="space-y-2">
                {[
                  "Account Balance (Prepaid/Postpaid)",
                  "Verified Business Profile",
                  "Approved Header (Sender ID)",
                  "DLT Approved Templates"
                ].map((item, i) => (
                  <li key={i} className="flex items-center gap-2 text-[11px] font-bold text-muted-foreground">
                    <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
