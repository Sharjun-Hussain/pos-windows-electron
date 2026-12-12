"use client";

import {
  AlertTriangle,
  BarChart3,
  Barcode,
  Box,
  ChefHat,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  LayoutDashboard,
  LayoutTemplate,
  Loader2,
  Map as MapIcon,
  Package,
  PieChart,
  Receipt,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useSettings } from "@/app/hooks/swr/useSettings";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  hintCls,
  iconTileCls,
  SaveBar,
  SectionHeader,
  SectionHeading,
  SettingsCard,
  switchCls,
} from "./settings-primitives";

const ToggleCard = ({ icon: Icon, label, desc, checked, onCheckedChange }) => (
  <Card
    className={cn(
      "relative overflow-hidden rounded-lg border cursor-pointer group shadow-none transition-all duration-300",
      checked
        ? "border-emerald-500/50 bg-emerald-50/50 dark:bg-emerald-500/5 hover:border-emerald-500"
        : "border-gray-200/80 dark:border-white/[0.07] bg-white dark:bg-[#1a1b1e]/50 hover:border-emerald-500/30 hover:shadow-lg hover:shadow-gray-200/50 dark:hover:shadow-none",
    )}
    onClick={() => onCheckedChange(!checked)}
  >
    <CardContent className="p-4 sm:p-5 h-full flex flex-col">
      <div className="flex items-start justify-between mb-4">
        <div
          className={cn(
            iconTileCls,
            "transition-all duration-300 shadow-sm",
            checked
              ? "bg-emerald-500 text-white shadow-emerald-500/20"
              : "bg-gray-100 dark:bg-white/[0.06] text-gray-500 group-hover:bg-emerald-100 group-hover:text-emerald-600 dark:group-hover:bg-emerald-500/20",
          )}
        >
          <Icon className="w-5 h-5" />
        </div>
        <Switch
          checked={checked}
          onCheckedChange={onCheckedChange}
          onClick={(e) => e.stopPropagation()}
          className={switchCls}
        />
      </div>
      <div className="mt-auto">
        <h4
          className={cn(
            "text-sm font-semibold mb-1.5 transition-colors duration-300",
            checked
              ? "text-gray-900 dark:text-gray-100"
              : "text-gray-700 dark:text-gray-300 group-hover:text-gray-900 dark:group-hover:text-gray-100",
          )}
        >
          {label}
        </h4>
        <p
          className={cn(
            hintCls,
            "leading-relaxed group-hover:text-gray-600 dark:group-hover:text-gray-400 transition-colors",
          )}
        >
          {desc}
        </p>
      </div>
    </CardContent>
  </Card>
);

export function DashboardSettings() {
  const { data: session } = useSession();
  const { useModularSettings, updateModularSettings } = useSettings();
  const { data: posSettings, isLoading, mutate } = useModularSettings("pos");
  const { business } = useAppSettings();

  const [formData, setFormData] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (posSettings?.data) {
      setFormData(posSettings.data);
    }
  }, [posSettings]);

  const updateField = (field, value) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  const handleSave = async () => {
    if (!session?.accessToken) return;
    setIsSaving(true);
    try {
      await updateModularSettings("pos", formData);
      toast.success("Dashboard settings updated successfully");
      mutate();
    } catch (error) {
      console.error(error);
      toast.error("Failed to save dashboard settings");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
      </div>
    );
  }

  const isRestaurant = business?.business_type?.toLowerCase() === "restaurant";

  return (
    <div className="w-full space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <SettingsCard bodyClassName="p-4 sm:p-5 sm:p-8">
        <SectionHeader
          icon={LayoutDashboard}
          title="Dashboard Modules & Widgets"
          description="Choose which sections and KPIs appear on your main dashboard."
        />

        <div className="space-y-4">
          {isRestaurant && (
            <div>
              <SectionHeading className="mb-4 px-1">Restaurant</SectionHeading>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 lg:grid-cols-4 gap-4">
                <ToggleCard
                  icon={LayoutTemplate}
                  label="Dining Floor Setup"
                  desc="Show the floor plan and table status on the dashboard."
                  checked={formData.showTableMonitor ?? true}
                  onCheckedChange={(c) => updateField("showTableMonitor", c)}
                />
              </div>
            </div>
          )}

          <div>
            <SectionHeading className="mb-4 px-1">
              Layout & Sections
            </SectionHeading>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-8">
              <ToggleCard
                icon={Zap}
                label="Quick Access"
                desc="Show shortcut buttons for daily tasks and POS features."
                checked={formData.showQuickActions ?? true}
                onCheckedChange={(c) => updateField("showQuickActions", c)}
              />
              <ToggleCard
                icon={BarChart3}
                label="Performance Charts"
                desc="Show interactive trends and performance charts."
                checked={formData.showCharts ?? true}
                onCheckedChange={(c) => updateField("showCharts", c)}
              />
              <ToggleCard
                icon={LayoutDashboard}
                label="Integrations"
                desc="Show status and quick links for Shopify, WhatsApp, and other integrations."
                checked={formData.showIntegrations ?? true}
                onCheckedChange={(c) => updateField("showIntegrations", c)}
              />
            </div>

            <SectionHeading className="mb-4 px-1 mt-8">
              Quick Actions
            </SectionHeading>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 mb-8">
              <ToggleCard
                icon={ShoppingCart}
                label="Point of Sale"
                desc="Quick link to the POS terminal."
                checked={formData.showAction_pos !== false}
                onCheckedChange={(c) => updateField("showAction_pos", c)}
              />
              <ToggleCard
                icon={TrendingUp}
                label="Sales History"
                desc="Quick link to view recent sales."
                checked={formData.showAction_sales !== false}
                onCheckedChange={(c) => updateField("showAction_sales", c)}
              />
              <ToggleCard
                icon={Package}
                label="Item Management"
                desc="Quick link to manage products."
                checked={formData.showAction_inventory !== false}
                onCheckedChange={(c) => updateField("showAction_inventory", c)}
              />
              <ToggleCard
                icon={Box}
                label="Inventory Insights"
                desc="Quick link to stock analytics."
                checked={formData.showAction_inventory_insights !== false}
                onCheckedChange={(c) =>
                  updateField("showAction_inventory_insights", c)
                }
              />
              <ToggleCard
                icon={BarChart3}
                label="Reports"
                desc="Quick link to generic reporting."
                checked={formData.showAction_reports !== false}
                onCheckedChange={(c) => updateField("showAction_reports", c)}
              />
              <ToggleCard
                icon={FileText}
                label="Invoice Builder"
                desc="Quick link to the generic invoice generator."
                checked={formData.showAction_invoice_builder !== false}
                onCheckedChange={(c) =>
                  updateField("showAction_invoice_builder", c)
                }
              />
              <ToggleCard
                icon={PieChart}
                label="Financial / Expenses"
                desc="Quick link to accounting and expenses."
                checked={formData.showAction_financial_reports !== false}
                onCheckedChange={(c) =>
                  updateField("showAction_financial_reports", c)
                }
              />
              <ToggleCard
                icon={CreditCard}
                label="Purchase Orders"
                desc="Quick link to create POs."
                checked={formData.showAction_purchase !== false}
                onCheckedChange={(c) => updateField("showAction_purchase", c)}
              />
              <ToggleCard
                icon={FileText}
                label="Direct GRN"
                desc="Quick link to receive stock."
                checked={formData.showAction_grn !== false}
                onCheckedChange={(c) => updateField("showAction_grn", c)}
              />
              <ToggleCard
                icon={SlidersHorizontal}
                label="Stock Adjustment"
                desc="Quick link to manual inventory adjustments."
                checked={formData.showAction_stock !== false}
                onCheckedChange={(c) => updateField("showAction_stock", c)}
              />
              <ToggleCard
                icon={Barcode}
                label="Barcodes"
                desc="Quick link to print barcode labels."
                checked={formData.showAction_barcodes !== false}
                onCheckedChange={(c) => updateField("showAction_barcodes", c)}
              />
              <ToggleCard
                icon={Settings}
                label="Settings"
                desc="Quick link to application settings."
                checked={formData.showAction_settings !== false}
                onCheckedChange={(c) => updateField("showAction_settings", c)}
              />
              {isRestaurant && (
                <>
                  <ToggleCard
                    icon={MapIcon}
                    label="Floor Plan"
                    desc="Quick link to manage tables."
                    checked={formData.showAction_dining !== false}
                    onCheckedChange={(c) => updateField("showAction_dining", c)}
                  />
                  <ToggleCard
                    icon={Smartphone}
                    label="Mobile Waiter"
                    desc="Quick link to the mobile waiter interface."
                    checked={formData.showAction_waiter !== false}
                    onCheckedChange={(c) => updateField("showAction_waiter", c)}
                  />
                  <ToggleCard
                    icon={ChefHat}
                    label="Kitchen KOT"
                    desc="Quick link to the live kitchen display."
                    checked={formData.showAction_kitchen !== false}
                    onCheckedChange={(c) =>
                      updateField("showAction_kitchen", c)
                    }
                  />
                </>
              )}
            </div>

            <SectionHeading className="mb-4 px-1">
              Key Performance Indicators
            </SectionHeading>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              <ToggleCard
                icon={DollarSign}
                label="Daily Revenue"
                desc="Display daily revenue metrics and performance vs the daily average."
                checked={formData.showWidgetRevenue ?? true}
                onCheckedChange={(c) => updateField("showWidgetRevenue", c)}
              />
              <ToggleCard
                icon={Receipt}
                label="Daily Transactions"
                desc="Display the total number of checkout transactions processed today."
                checked={formData.showWidgetTodaySales ?? true}
                onCheckedChange={(c) => updateField("showWidgetTodaySales", c)}
              />
              <ToggleCard
                icon={Clock}
                label="Active Shifts"
                desc="Display the total number of cash drawer shifts opened today."
                checked={formData.showWidgetTodayShifts ?? true}
                onCheckedChange={(c) => updateField("showWidgetTodayShifts", c)}
              />
              <ToggleCard
                icon={FileText}
                label="Pending Invoices"
                desc="Display a summary of active unpaid or partially paid credit invoices."
                checked={formData.showWidgetInvoices ?? true}
                onCheckedChange={(c) => updateField("showWidgetInvoices", c)}
              />
              <ToggleCard
                icon={TrendingDown}
                label="Low Stock Alerts"
                desc="Display critical warnings for inventory items nearing depletion limits."
                checked={formData.showWidgetLowStock ?? true}
                onCheckedChange={(c) => updateField("showWidgetLowStock", c)}
              />
              <ToggleCard
                icon={AlertTriangle}
                label="Expiring Batches"
                desc="Display timely alerts for product batches approaching their expiration dates."
                checked={formData.showWidgetExpiring ?? true}
                onCheckedChange={(c) => updateField("showWidgetExpiring", c)}
              />
              <ToggleCard
                icon={Users}
                label="Customer Growth"
                desc="Display customer acquisition metrics and engagement growth."
                checked={formData.showWidgetNewCustomers ?? true}
                onCheckedChange={(c) =>
                  updateField("showWidgetNewCustomers", c)
                }
              />
            </div>
          </div>
        </div>
      </SettingsCard>

      <SaveBar onSave={handleSave} isSaving={isSaving} />
    </div>
  );
}
