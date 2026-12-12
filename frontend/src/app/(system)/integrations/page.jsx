"use client";
import { BRAND, pageTitle } from "@/config/brand";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  Globe, 
  Store, 
  Monitor, 
  ShoppingBag, 
  Zap, 
  ShieldCheck, 
  CheckCircle2, 
  ArrowRight, 
  Search, 
  Sparkles, 
  UserPlus, 
  MessageCircle, 
  Package, 
  Truck, 
  ExternalLink,
  Layers
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { useTranslation } from "@/hooks/useTranslation";

export default function IntegrationsPage() {
  const { business } = useAppSettings();
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("all");

  useEffect(() => {
    document.title = pageTitle("Integrations & Add-ons Marketplace");
  }, []);

  const integrations = [
    {
      id: "shopify",
      title: "Shopify E-Commerce",
      category: "ecommerce",
      desc: "Bi-directional real-time sync for Shopify products, inventory levels, prices, and automated order fulfillment webhooks.",
      icon: Monitor,
      color: "emerald",
      enabled: business?.shopify_enabled,
      url: "/integrations/shopify",
      badge: "Popular"
    },
    {
      id: "daraz",
      title: "Daraz Marketplace",
      category: "ecommerce",
      desc: "Connect your store to Daraz marketplace for synchronized product listings, order routing, and inventory updates.",
      icon: Store,
      color: "orange",
      enabled: business?.daraz_enabled,
      url: "/integrations/daraz"
    },
    {
      id: "custom_ecommerce",
      title: "Custom E-Commerce API",
      category: "ecommerce",
      desc: "RESTful integration endpoints and webhooks for custom web storefronts, WooCommerce, or Magento systems.",
      icon: Globe,
      color: "blue",
      enabled: business?.custom_ecommerce_enabled,
      url: "/integrations/custom-ecommerce"
    },
    {
      id: "post_office",
      title: "Postal & Courier Dispatch",
      category: "logistics",
      desc: "Streamlined shipping manifest generation, barcode tracking, and postal dispatch management.",
      icon: Truck,
      color: "indigo",
      enabled: business?.post_office_enabled,
      url: "/post-office"
    },
    {
      id: "hrm_sso",
      title: "HRM & Payroll Nexus",
      category: "hr",
      desc: "Integrated HR management, employee attendance, leaves, and automated payroll sync.",
      icon: UserPlus,
      color: "purple",
      enabled: business?.hrm_enabled,
      url: "/hrm-sso"
    },
    {
      id: "chatwoot",
      title: "Chatwoot Omnichannel CRM",
      category: "communication",
      desc: "Unified customer support inbox for live chat, email inquiries, and social media tickets.",
      icon: MessageCircle,
      color: "cyan",
      enabled: business?.chatwoot_enabled,
      url: "/crm-sso"
    },
    {
      id: "whatsapp",
      title: "WhatsApp Business CRM",
      category: "communication",
      desc: "Automated WhatsApp receipt dispatch, message templates, and order status updates.",
      icon: MessageCircle,
      color: "emerald",
      enabled: business?.whatsapp_enabled,
      url: "/crm/whatsapp/settings"
    }
  ];

  const filteredIntegrations = integrations.filter(item => {
    const matchesSearch = item.title.toLowerCase().includes(search.toLowerCase()) || 
                          item.desc.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = filterCategory === "all" || item.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="p-6 md:p-10 max-w-7xl mx-auto space-y-8 min-h-screen">
      
      {/* ─── STYLED HERO HEADER ─── */}
      <div className="relative overflow-hidden bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-xl text-white">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Zap className="w-3.5 h-3.5" />
              Connected Ecosystem & Channels
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">Integrations & Add-ons Hub</h1>
            <p className="text-slate-400 text-sm max-w-2xl font-medium">
              Seamlessly link your {BRAND.name} with e-commerce platforms, logistics providers, communication tools, and external services.
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="p-4 bg-slate-800/80 rounded-xl border border-slate-700/60 text-center min-w-28">
              <p className="text-xl font-bold text-emerald-400">{integrations.filter(i => i.enabled).length}</p>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active Apps</p>
            </div>
            <div className="p-4 bg-slate-800/80 rounded-xl border border-slate-700/60 text-center min-w-28">
              <p className="text-xl font-bold text-slate-200">{integrations.length}</p>
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Total Available</p>
            </div>
          </div>
        </div>
      </div>

      {/* ─── SEARCH & CATEGORY FILTERS ─── */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input 
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search integrations & apps..."
            className="pl-9 h-10 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-xs rounded-xl"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 thin-scrollbar">
          {[
            { id: "all", label: "All Integrations" },
            { id: "ecommerce", label: "E-Commerce" },
            { id: "logistics", label: "Logistics" },
            { id: "communication", label: "Communication" },
            { id: "hr", label: "HR & Operations" },
          ].map(cat => (
            <button
              key={cat.id}
              onClick={() => setFilterCategory(cat.id)}
              className={cn(
                "px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap",
                filterCategory === cat.id
                  ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
              )}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* ─── INTEGRATIONS GRID ─── */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredIntegrations.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.id} className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all rounded-xl overflow-hidden flex flex-col group">
              <CardContent className="p-6 flex flex-col flex-1 justify-between space-y-5">
                <div className="space-y-4">
                  <div className="flex items-start justify-between">
                    <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 text-slate-800 dark:text-slate-200 group-hover:scale-105 transition-transform">
                      <Icon className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div className="flex items-center gap-2">
                      {item.badge && (
                        <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-[10px] font-bold">
                          {item.badge}
                        </Badge>
                      )}
                      <span className={cn(
                        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border",
                        item.enabled 
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" 
                          : "bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700"
                      )}>
                        {item.enabled ? <CheckCircle2 className="w-3 h-3" /> : null}
                        {item.enabled ? "Active" : "Available"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-3 leading-relaxed font-medium">
                      {item.desc}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80">
                  <Link href={item.url} className="w-full">
                    <Button 
                      variant={item.enabled ? "default" : "outline"}
                      className={cn(
                        "w-full h-9 text-xs font-semibold justify-between rounded-lg transition-all",
                        item.enabled 
                          ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm" 
                          : "border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                      )}
                    >
                      <span>{item.enabled ? "Manage Integration" : "Configure Connection"}</span>
                      <ArrowRight className="w-3.5 h-3.5 ml-2" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
