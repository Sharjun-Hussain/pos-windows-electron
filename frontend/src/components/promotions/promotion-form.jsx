"use client";

import {
  ArrowLeft,
  BadgePercent,
  CalendarClock,
  CheckCircle2,
  Clock,
  FlaskConical,
  Gift,
  Layers,
  Loader2,
  Lock,
  MapPin,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  Ticket,
  Zap,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/general/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { usePermission } from "@/hooks/use-permission";
import { PERMISSIONS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

import {
  CHANNELS,
  formatDateTime,
  formatMoney,
  getPromotionTypeLabel,
  getRewardSummary,
  getScopeSummary,
  makeRowKey,
  normalizeTime,
  REWARD_TYPES,
  toDatetimeLocal,
  toIsoOrNull,
} from "./promotion-constants";
import {
  CouponsEditor,
  DayPicker,
  Field,
  RewardEditor,
  RulesEditor,
  ScopeEditor,
  SectionCard,
} from "./promotion-sections";
import { PromotionSimulator } from "./promotion-simulator";

const MASTER_ENDPOINTS = [
  ["products", "/products/active/list"],
  ["categories", "/main-categories/active/list"],
  ["subCategories", "/sub-categories/active/list"],
  ["brands", "/brands/active/list"],
  ["branches", "/branches/active/list"],
];

const emptyMaster = {
  products: [],
  variants: [],
  simulatorItems: [],
  categories: [],
  subCategories: [],
  brands: [],
  branches: [],
};

function toObj(value) {
  if (!value) return {};
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }
  return value;
}

function numberOrEmpty(value) {
  if (value === null || value === undefined) return "";
  return value;
}

function emptyForm() {
  return {
    name: "",
    description: "",
    code: "",
    type: "percent",
    status: "draft",
    priority: 100,
    branch_id: "",
    channels: ["pos"],
    start_at: "",
    end_at: "",
    days_of_week: [],
    start_time: "",
    end_time: "",
    customer_scope: "all",
    min_cart_amount: 0,
    max_discount_amount: "",
    max_discount_pct: "",
    usage_limit_total: "",
    usage_limit_per_customer: "",
    allow_below_cost: false,
    is_active: true,
    is_stackable: false,
    stack_group: "",
    is_exclusive: false,
    requires_coupon: false,
    scopes: [
      {
        _key: makeRowKey("scope"),
        scope_type: "all",
        scope_id: null,
        mode: "include",
      },
    ],
    rules: [],
    rewards: [
      {
        _key: makeRowKey("reward"),
        reward_type: "percent_off",
        params: { value: 10 },
        target_scope: "scope",
      },
    ],
    coupons: [],
  };
}

function hydrateForm(promotion) {
  if (!promotion) return emptyForm();
  return {
    name: promotion.name || "",
    description: promotion.description || "",
    code: promotion.code || "",
    type: promotion.type || "percent",
    status:
      promotion.status === "archived"
        ? "paused"
        : ["active", "scheduled", "expired"].includes(promotion.status)
          ? "active"
          : promotion.status || "draft",
    priority: numberOrEmpty(promotion.priority ?? 100),
    branch_id: promotion.branch_id ? String(promotion.branch_id) : "",
    channels:
      Array.isArray(promotion.channels) && promotion.channels.length
        ? promotion.channels
        : ["pos"],
    start_at: toDatetimeLocal(promotion.start_at),
    end_at: toDatetimeLocal(promotion.end_at),
    days_of_week: Array.isArray(promotion.days_of_week)
      ? promotion.days_of_week.map(Number)
      : [],
    start_time: normalizeTime(promotion.start_time) || "",
    end_time: normalizeTime(promotion.end_time) || "",
    customer_scope: promotion.customer_scope || "all",
    min_cart_amount: numberOrEmpty(promotion.min_cart_amount ?? 0),
    max_discount_amount: numberOrEmpty(promotion.max_discount_amount),
    max_discount_pct: numberOrEmpty(promotion.max_discount_pct),
    usage_limit_total: numberOrEmpty(promotion.usage_limit_total),
    usage_limit_per_customer: numberOrEmpty(promotion.usage_limit_per_customer),
    allow_below_cost: Boolean(promotion.allow_below_cost),
    is_active: promotion.is_active !== false,
    is_stackable: Boolean(promotion.is_stackable),
    stack_group: promotion.stack_group || "",
    is_exclusive: Boolean(promotion.is_exclusive),
    requires_coupon: Boolean(promotion.requires_coupon),
    scopes:
      Array.isArray(promotion.scopes) && promotion.scopes.length
        ? promotion.scopes.map((scope) => ({
            _key: makeRowKey("scope"),
            scope_type: scope.scope_type,
            scope_id: scope.scope_id ? String(scope.scope_id) : null,
            mode: scope.mode || "include",
          }))
        : [
            {
              _key: makeRowKey("scope"),
              scope_type: "all",
              scope_id: null,
              mode: "include",
            },
          ],
    rules: (promotion.rules || []).map((rule) => ({
      _key: makeRowKey("rule"),
      rule_type: rule.rule_type,
      params: toObj(rule.params),
    })),
    rewards:
      Array.isArray(promotion.rewards) && promotion.rewards.length
        ? promotion.rewards.map((reward) => {
            const params = toObj(reward.params);
            return {
              _key: makeRowKey("reward"),
              reward_type: reward.reward_type,
              params: {
                ...params,
                ...(Array.isArray(params.tiers)
                  ? {
                      tiers: params.tiers.map((tier) => ({
                        ...tier,
                        _key: makeRowKey("tier"),
                      })),
                    }
                  : {}),
                ...(Array.isArray(params.items)
                  ? {
                      items: params.items.map((item) => ({
                        ...item,
                        _key: makeRowKey("bundle-item"),
                      })),
                    }
                  : {}),
              },
              target_scope: reward.target_scope || "scope",
            };
          })
        : [
            {
              _key: makeRowKey("reward"),
              reward_type: "percent_off",
              params: { value: 10 },
              target_scope: "scope",
            },
          ],
    coupons: (promotion.coupons || []).map((coupon) => ({
      _key: makeRowKey("coupon"),
      code: coupon.code || "",
      usage_limit_total: numberOrEmpty(coupon.usage_limit_total),
      usage_limit_per_customer: numberOrEmpty(coupon.usage_limit_per_customer),
      valid_from: toDatetimeLocal(coupon.valid_from),
      valid_to: toDatetimeLocal(coupon.valid_to),
      is_active: coupon.is_active !== false,
    })),
  };
}

function cleanRewardParams(reward) {
  const params = { ...(reward.params || {}) };

  if (params.value !== undefined) params.value = Number(params.value) || 0;
  if (params.price !== undefined) params.price = Number(params.price) || 0;
  if (params.pack_qty !== undefined)
    params.pack_qty = Math.max(2, Math.floor(Number(params.pack_qty) || 2));
  if (params.pack_price !== undefined)
    params.pack_price = Number(params.pack_price) || 0;
  if (params.buy_qty !== undefined)
    params.buy_qty = Math.max(1, Math.floor(Number(params.buy_qty) || 1));
  if (params.get_qty !== undefined)
    params.get_qty = Math.max(1, Math.floor(Number(params.get_qty) || 1));
  if (params.get_discount_pct !== undefined) {
    params.get_discount_pct = Math.max(
      1,
      Math.min(100, Number(params.get_discount_pct) || 100),
    );
  }
  if (Array.isArray(params.tiers)) {
    params.tiers = params.tiers.map((tier) => ({
      min_qty: Math.max(1, Number(tier.min_qty) || 1),
      pct: Math.max(1, Math.min(100, Number(tier.pct) || 1)),
    }));
  }
  if (Array.isArray(params.items)) {
    params.items = params.items
      .map((item) => ({
        product_id: item.product_id || undefined,
        variant_id: item.variant_id || undefined,
        category_id: item.category_id || undefined,
        quantity: Math.max(1, Math.floor(Number(item.quantity) || 1)),
      }))
      .filter((item) => item.product_id || item.variant_id || item.category_id);
  }

  return params;
}

function cleanRuleParams(rule) {
  const params = { ...(rule.params || {}) };
  if (params.qty !== undefined) params.qty = Number(params.qty) || 0;
  if (params.amount !== undefined) params.amount = Number(params.amount) || 0;
  if (Array.isArray(params.methods))
    params.methods = params.methods.filter(Boolean);
  if (params.required !== undefined) params.required = Boolean(params.required);
  if (rule.rule_type === "wholesale") params.value = true;
  return params;
}

export default function PromotionForm({ promotionId = null }) {
  const router = useRouter();
  const { data: session, status: authStatus } = useSession();
  const token = session?.accessToken;
  const { hasPermission } = usePermission();
  const canApprove = hasPermission(PERMISSIONS.PROMOTION_APPROVE);
  const canManageCoupons = hasPermission(PERMISSIONS.COUPON_MANAGE);

  const [form, setForm] = useState(emptyForm);
  const [master, setMaster] = useState(emptyMaster);
  const [masterLoading, setMasterLoading] = useState(true);
  const [loading, setLoading] = useState(Boolean(promotionId));
  const [saving, setSaving] = useState(false);
  const [simulatorOpen, setSimulatorOpen] = useState(false);

  const setField = useCallback((field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  }, []);

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.push(
        `/login?redirect=${encodeURIComponent(window.location.pathname)}`,
      );
    }
  }, [authStatus, router]);

  // ── master data (scope picker + simulator) ──────────────────────────────────
  useEffect(() => {
    if (authStatus !== "authenticated" || !token) return;
    let cancelled = false;

    const load = async () => {
      setMasterLoading(true);
      try {
        const headers = { Authorization: `Bearer ${token}` };
        const results = await Promise.all(
          MASTER_ENDPOINTS.map(async ([key, path]) => {
            try {
              const response = await fetch(
                `${process.env.NEXT_PUBLIC_API_BASE_URL}${path}`,
                { headers },
              );
              const data = await response.json();
              return [key, Array.isArray(data.data) ? data.data : []];
            } catch {
              return [key, []];
            }
          }),
        );
        if (cancelled) return;

        const raw = Object.fromEntries(results);
        const products = [];
        const variants = [];
        const simulatorItems = [];

        (raw.products || []).forEach((product) => {
          const categoryId =
            product.main_category_id || product.main_category?.id || null;
          const brandId = product.brand_id || product.brand?.id || null;

          products.push({ id: product.id, name: product.name });

          if (Array.isArray(product.variants) && product.variants.length) {
            product.variants.forEach((variant) => {
              const label = variant.name
                ? `${product.name} – ${variant.name}`
                : product.name;
              variants.push({ id: variant.id, name: label });
              simulatorItems.push({
                key: `v-${variant.id}`,
                label,
                productId: product.id,
                variantId: variant.id,
                categoryId,
                subCategoryId: product.sub_category_id || null,
                brandId,
                price: Number(variant.price) || 0,
              });
            });
          } else {
            simulatorItems.push({
              key: `p-${product.id}`,
              label: product.name,
              productId: product.id,
              variantId: null,
              categoryId,
              subCategoryId: product.sub_category_id || null,
              brandId,
              price: 0,
            });
          }
        });

        setMaster({
          products,
          variants,
          simulatorItems,
          categories: (raw.categories || []).map((category) => ({
            id: category.id,
            name: category.name,
          })),
          subCategories: (raw.subCategories || []).map((category) => ({
            id: category.id,
            name: category.name,
          })),
          brands: (raw.brands || []).map((brand) => ({
            id: brand.id,
            name: brand.name,
          })),
          branches: (raw.branches || []).map((branch) => ({
            id: branch.id,
            name: branch.name,
          })),
        });
      } finally {
        if (!cancelled) setMasterLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [authStatus, token]);

  // ── load promotion for editing ──────────────────────────────────────────────
  useEffect(() => {
    if (!promotionId || authStatus !== "authenticated" || !token) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      try {
        const response = await fetch(
          `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions/${promotionId}`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.message || "Failed to load promotion");
        if (cancelled) return;
        setForm(hydrateForm(data.data));
      } catch (error) {
        toast.error(error.message || "Failed to load promotion");
        router.push("/promotions");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [promotionId, authStatus, token, router]);

  const syncTypeFromReward = useCallback(
    (rewardType) => {
      const meta = REWARD_TYPES.find((entry) => entry.value === rewardType);
      if (meta) setField("type", meta.type);
    },
    [setField],
  );

  const buildPayload = useCallback(() => {
    const scopes = form.scopes
      .filter((scope) => scope.scope_type === "all" || scope.scope_id)
      .map((scope) => ({
        scope_type: scope.scope_type || "all",
        scope_id: scope.scope_type === "all" ? null : scope.scope_id,
        mode: scope.mode === "exclude" ? "exclude" : "include",
      }));

    const rewards = form.rewards.map((reward) => ({
      reward_type: reward.reward_type,
      params: cleanRewardParams(reward),
      target_scope: reward.target_scope || "scope",
    }));

    const rules = form.rules.map((rule) => ({
      rule_type: rule.rule_type,
      params: cleanRuleParams(rule),
    }));

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      type: form.type,
      code: form.code.trim() || null,
      status: form.status,
      priority: Number(form.priority) || 100,
      branch_id: form.branch_id || null,
      is_stackable: form.is_stackable,
      stack_group: form.stack_group.trim() || null,
      is_exclusive: form.is_exclusive,
      requires_coupon: form.requires_coupon,
      start_at: toIsoOrNull(form.start_at),
      end_at: toIsoOrNull(form.end_at),
      days_of_week: form.days_of_week.length ? form.days_of_week : null,
      start_time: form.start_time || null,
      end_time: form.end_time || null,
      channels: form.channels.length ? form.channels : null,
      customer_scope: form.customer_scope,
      min_cart_amount: Number(form.min_cart_amount) || 0,
      max_discount_amount:
        form.max_discount_amount === ""
          ? null
          : Number(form.max_discount_amount),
      max_discount_pct:
        form.max_discount_pct === "" ? null : Number(form.max_discount_pct),
      usage_limit_total:
        form.usage_limit_total === "" ? null : Number(form.usage_limit_total),
      usage_limit_per_customer:
        form.usage_limit_per_customer === ""
          ? null
          : Number(form.usage_limit_per_customer),
      is_active: form.status === "active",
      scopes: scopes.length
        ? scopes
        : [{ scope_type: "all", scope_id: null, mode: "include" }],
      rules,
      rewards,
    };

    // Only approvers may set this flag. Omitting it lets updatePromotion keep
    // the previously approved value untouched for everyone else.
    if (canApprove) {
      payload.allow_below_cost = form.allow_below_cost;
    }

    if (canManageCoupons && form.requires_coupon) {
      payload.coupons = form.coupons
        .filter((coupon) => coupon.code?.trim())
        .map((coupon) => ({
          code: coupon.code.trim().toUpperCase(),
          usage_limit_total:
            coupon.usage_limit_total === ""
              ? null
              : Number(coupon.usage_limit_total),
          usage_limit_per_customer:
            coupon.usage_limit_per_customer === ""
              ? null
              : Number(coupon.usage_limit_per_customer),
          valid_from: toIsoOrNull(coupon.valid_from),
          valid_to: toIsoOrNull(coupon.valid_to),
          is_active: coupon.is_active !== false,
        }));
    }

    return payload;
  }, [form, canApprove, canManageCoupons]);

  const validate = useCallback(() => {
    if (!form.name.trim()) return "Give the offer a name";
    if (!form.rewards.length) return "Add at least one reward";
    if (
      form.start_at &&
      form.end_at &&
      new Date(form.start_at) >= new Date(form.end_at)
    ) {
      return "The end date must be after the start date";
    }
    return null;
  }, [form]);

  const save = useCallback(async () => {
    const error = validate();
    if (error) {
      toast.error(error);
      return;
    }
    if (!token) return;

    setSaving(true);
    try {
      const payload = buildPayload();

      const response = await fetch(
        promotionId
          ? `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions/${promotionId}`
          : `${process.env.NEXT_PUBLIC_API_BASE_URL}/promotions`,
        {
          method: promotionId ? "PUT" : "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        },
      );
      const data = await response.json();
      if (!response.ok) {
        const details = Array.isArray(data.errors)
          ? `: ${data.errors.join(", ")}`
          : "";
        throw new Error(
          `${data.message || "Failed to save promotion"}${details}`,
        );
      }
      toast.success(promotionId ? "Promotion updated" : "Promotion created");
      router.push("/promotions");
    } catch (error) {
      toast.error(error.message || "Failed to save promotion");
    } finally {
      setSaving(false);
    }
  }, [validate, token, buildPayload, promotionId, router]);

  const summary = useMemo(() => {
    const firstReward = form.rewards[0];
    return {
      reward: firstReward
        ? getRewardSummary({
            ...firstReward,
            params: toObj(firstReward.params),
          })
        : "",
      scope: getScopeSummary(form.scopes),
      type: getPromotionTypeLabel(form.type),
    };
  }, [form.rewards, form.scopes, form.type]);

  const selectedBranchName = useMemo(() => {
    if (!form.branch_id || form.branch_id === "all") return "All Branches";
    const found = master.branches.find(
      (b) => String(b.id) === String(form.branch_id),
    );
    return found?.name || "Specific Branch";
  }, [form.branch_id, master.branches]);

  const readinessScore = useMemo(() => {
    let completed = 0;
    const total = 3;
    if (form.name && form.name.trim().length > 0) completed += 1;
    if (summary.reward && summary.reward.trim().length > 0) completed += 1;
    if (form.scopes && form.scopes.length > 0) completed += 1;
    return { completed, total };
  }, [form.name, summary.reward, form.scopes]);

  if (loading || authStatus === "loading") {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" /> Loading offer…
      </div>
    );
  }

  return (
    <div className="flex w-full flex-1 flex-col gap-5 p-5 md:p-7">
      <PageHeader
        title={promotionId ? "Edit promotion" : "Create a promotion"}
        icon={BadgePercent}
        badge={
          <Badge
            variant={form.status === "active" ? "success" : "slate"}
            className="capitalize"
          >
            {form.status}
          </Badge>
        }
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push("/promotions")}
            >
              <ArrowLeft className="size-4" /> Back
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSimulatorOpen(true)}
            >
              <FlaskConical className="size-4" /> Simulate
            </Button>
            <Button size="sm" onClick={save} disabled={saving}>
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {promotionId ? "Save changes" : "Create offer"}
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <SectionCard
            title="1. Offer basics"
            description="What the customer sees, where it applies and how it fits the offer priority order."
          >
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Offer name" className="md:col-span-2">
                <Input
                  value={form.name}
                  placeholder="Weekend 2-for-4000 deal"
                  onChange={(event) => setField("name", event.target.value)}
                />
              </Field>
              <Field label="Description (optional)" className="md:col-span-2">
                <Textarea
                  rows={2}
                  value={form.description}
                  placeholder="Shown to cashiers in the POS offers panel."
                  onChange={(event) =>
                    setField("description", event.target.value)
                  }
                />
              </Field>
              <Field
                label="Internal code (optional)"
                hint="Used for reporting and search."
              >
                <Input
                  value={form.code}
                  className="uppercase"
                  placeholder="WKND-4000"
                  onChange={(event) =>
                    setField("code", event.target.value.toUpperCase())
                  }
                />
              </Field>
              <Field label="Priority" hint="Lower numbers are evaluated first.">
                <Input
                  type="number"
                  min={1}
                  max={999}
                  value={form.priority}
                  onChange={(event) => setField("priority", event.target.value)}
                />
              </Field>
              <Field label="Branch">
                <Select
                  value={form.branch_id || "all"}
                  onValueChange={(value) =>
                    setField("branch_id", value === "all" ? "" : value)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All branches" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All branches</SelectItem>
                    {master.branches.map((branch) => (
                      <SelectItem key={branch.id} value={String(branch.id)}>
                        {branch.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Status">
                <Select
                  value={form.status}
                  onValueChange={(value) => setField("status", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft — not applied</SelectItem>
                    <SelectItem value="active">Active / scheduled</SelectItem>
                    <SelectItem value="paused">Paused</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field label="Sales channels">
              <div className="flex flex-wrap gap-1.5">
                {CHANNELS.map((channel) => {
                  const selected = form.channels.includes(channel.value);
                  return (
                    <button
                      key={channel.value}
                      type="button"
                      onClick={() =>
                        setField(
                          "channels",
                          selected
                            ? form.channels.filter(
                                (value) => value !== channel.value,
                              )
                            : [...form.channels, channel.value],
                        )
                      }
                      className={
                        selected
                          ? "rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                          : "rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted"
                      }
                    >
                      {channel.label}
                    </button>
                  );
                })}
              </div>
            </Field>
          </SectionCard>

          <SectionCard
            title="2. What is included"
            description="Scope the offer to products, variants, categories or brands. Exclusions always win."
          >
            <ScopeEditor
              scopes={form.scopes}
              onChange={(scopes) => setField("scopes", scopes)}
              master={master}
            />
          </SectionCard>

          <SectionCard
            title="3. Reward"
            description="The discount itself. One offer may carry several rewards; the best eligible combination wins."
          >
            <RewardEditor
              rewards={form.rewards}
              onChange={(rewards) => setField("rewards", rewards)}
              master={master}
              onTypeChange={syncTypeFromReward}
            />

            <div
              className={
                form.type === "percent" || form.type === "tiered"
                  ? "grid gap-3 md:grid-cols-2"
                  : "grid gap-3 max-w-md"
              }
            >
              <Field
                label="Maximum discount amount"
                hint="Leave empty for no cap."
              >
                <Input
                  type="number"
                  min={0}
                  value={form.max_discount_amount}
                  onChange={(event) =>
                    setField("max_discount_amount", event.target.value)
                  }
                />
              </Field>
              {form.type === "percent" || form.type === "tiered" ? (
                <Field
                  label="Maximum discount %"
                  hint="Leave empty for no percentage cap."
                >
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={form.max_discount_pct}
                    onChange={(event) =>
                      setField("max_discount_pct", event.target.value)
                    }
                  />
                </Field>
              ) : null}
            </div>

            <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/20 px-3 py-3">
              <div className="flex items-start gap-2">
                <ShieldAlert className="mt-0.5 size-4 text-amber-600" />
                <div>
                  <p className="text-sm font-medium">
                    Allow below-cost pricing
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {canApprove
                      ? "Requires promotion:approve. Cashiers will be asked for approval when the offer drops a line below cost."
                      : "You do not have promotion:approve, so this stays off."}
                  </p>
                </div>
              </div>
              <Switch
                checked={form.allow_below_cost}
                disabled={!canApprove}
                onCheckedChange={(value) => setField("allow_below_cost", value)}
              />
            </div>
          </SectionCard>

          <SectionCard
            title="4. Conditions & schedule"
            description="Happy-hour windows, date ranges, customer rules and usage limits."
          >
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Starts at">
                <Input
                  type="datetime-local"
                  value={form.start_at}
                  onChange={(event) => setField("start_at", event.target.value)}
                />
              </Field>
              <Field label="Ends at">
                <Input
                  type="datetime-local"
                  value={form.end_at}
                  onChange={(event) => setField("end_at", event.target.value)}
                />
              </Field>
              <Field
                label="Happy-hour start"
                hint="Daily time window, in the organisation timezone."
              >
                <Input
                  type="time"
                  value={form.start_time}
                  onChange={(event) =>
                    setField("start_time", event.target.value)
                  }
                />
              </Field>
              <Field label="Happy-hour end">
                <Input
                  type="time"
                  value={form.end_time}
                  onChange={(event) => setField("end_time", event.target.value)}
                />
              </Field>
            </div>

            <Field
              label="Days of the week"
              hint="Leave empty to run every day."
            >
              <DayPicker
                value={form.days_of_week}
                onChange={(days) => setField("days_of_week", days)}
              />
            </Field>

            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Customer scope">
                <Select
                  value={form.customer_scope}
                  onValueChange={(value) => setField("customer_scope", value)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Everyone</SelectItem>
                    <SelectItem value="walk_in">
                      Walk-in customers only
                    </SelectItem>
                    <SelectItem value="registered">
                      Registered customers only
                    </SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Minimum cart value">
                <Input
                  type="number"
                  min={0}
                  value={form.min_cart_amount}
                  onChange={(event) =>
                    setField("min_cart_amount", event.target.value)
                  }
                />
              </Field>
              <Field
                label="Total usage limit"
                hint="Across the whole organisation."
              >
                <Input
                  type="number"
                  min={0}
                  placeholder="Unlimited"
                  value={form.usage_limit_total}
                  onChange={(event) =>
                    setField("usage_limit_total", event.target.value)
                  }
                />
              </Field>
              <Field label="Per-customer limit">
                <Input
                  type="number"
                  min={0}
                  placeholder="Unlimited"
                  value={form.usage_limit_per_customer}
                  onChange={(event) =>
                    setField("usage_limit_per_customer", event.target.value)
                  }
                />
              </Field>
            </div>

            <RulesEditor
              rules={form.rules}
              onChange={(rules) => setField("rules", rules)}
            />
          </SectionCard>

          <SectionCard
            title="5. Stacking rules"
            description="Control what can combine with this offer when several promotions match the same cart."
          >
            <div className="grid gap-3 md:grid-cols-2">
              <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/20 px-3 py-3">
                <div>
                  <p className="text-sm font-medium">Stackable</p>
                  <p className="text-xs text-muted-foreground">
                    Can combine with other stackable offers.
                  </p>
                </div>
                <Switch
                  checked={form.is_stackable}
                  onCheckedChange={(value) => setField("is_stackable", value)}
                />
              </div>
              <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/20 px-3 py-3">
                <div>
                  <p className="text-sm font-medium">Exclusive</p>
                  <p className="text-xs text-muted-foreground">
                    Runs alone and suppresses every other offer.
                  </p>
                </div>
                <Switch
                  checked={form.is_exclusive}
                  onCheckedChange={(value) => setField("is_exclusive", value)}
                />
              </div>
            </div>
            <Field
              label="Stack group"
              hint="Only the best offer inside the same group applies; different groups still combine."
            >
              <Input
                value={form.stack_group}
                placeholder="e.g. food-discounts"
                onChange={(event) =>
                  setField("stack_group", event.target.value)
                }
              />
            </Field>
          </SectionCard>

          <SectionCard
            title="6. Coupons"
            description="Optional codes that unlock the offer. Bulk-generate random codes after saving."
          >
            <CouponsEditor
              coupons={form.coupons}
              onChange={(coupons) => setField("coupons", coupons)}
              requiresCoupon={form.requires_coupon}
              onRequiresCouponChange={(value) =>
                setField("requires_coupon", value)
              }
              canManageCoupons={canManageCoupons}
            />
          </SectionCard>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-4 xl:self-start">
          {/* Main Upgraded Live Ticket Card */}
          <div className="rounded-2xl border border-border/80 bg-card shadow-md overflow-hidden flex flex-col divide-y divide-border/60 transition-all">
            {/* Dynamic Status Accent Strip */}
            <div
              className={cn(
                "h-1.5 w-full transition-colors",
                form.status === "active"
                  ? "bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600"
                  : form.status === "paused"
                    ? "bg-gradient-to-r from-amber-500 to-orange-500"
                    : "bg-gradient-to-r from-slate-400 to-slate-500",
              )}
            />

            {/* Header: Identity & Real-time Status */}
            <div className="p-4 bg-muted/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="size-7 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-xs">
                    <Sparkles className="size-3.5" />
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Offer Summary
                  </span>
                </div>

                <Badge
                  variant={
                    form.status === "active"
                      ? "success"
                      : form.status === "paused"
                        ? "warning"
                        : "slate"
                  }
                  className="text-[10px] font-medium px-2 py-0.5 capitalize flex items-center gap-1"
                >
                  {form.status === "active" && (
                    <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                  {form.status}
                </Badge>
              </div>

              <div>
                <h3
                  className="text-base font-semibold text-foreground tracking-tight line-clamp-1"
                  title={form.name || "Untitled Campaign"}
                >
                  {form.name ? (
                    form.name
                  ) : (
                    <span className="italic text-muted-foreground font-normal">
                      Untitled Campaign
                    </span>
                  )}
                </h3>

                {form.code && (
                  <div className="mt-1 flex items-center gap-1.5">
                    <Badge
                      variant="outline"
                      className="font-mono text-[10px] font-semibold border-dashed border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/5 px-2 py-0.5 flex items-center gap-1"
                    >
                      <Tag className="size-2.5" />
                      <span>{form.code}</span>
                    </Badge>
                  </div>
                )}
              </div>
            </div>

            {/* Primary Reward Hero Banner */}
            <div className="p-4 bg-gradient-to-br from-emerald-500/[0.08] via-emerald-500/[0.03] to-transparent space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                <span className="flex items-center gap-1.5">
                  <Gift className="size-3.5" />
                  Promised Benefit
                </span>
                <Badge
                  variant="outline"
                  className="text-[10px] font-medium border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-1.5 py-0"
                >
                  {summary.type}
                </Badge>
              </div>

              <div className="text-xl font-bold tracking-tight text-foreground">
                {summary.reward || (
                  <span className="text-sm font-normal text-muted-foreground italic">
                    No reward configured
                  </span>
                )}
              </div>

              {form.max_discount_amount ? (
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground font-medium pt-0.5">
                  <ShieldCheck className="size-3 text-emerald-600 shrink-0" />
                  <span>
                    Discount capped at{" "}
                    <strong className="text-foreground tabular-nums font-semibold">
                      {formatMoney(form.max_discount_amount)}
                    </strong>
                  </span>
                </div>
              ) : null}
            </div>

            {/* Scope & Eligibility Specifications */}
            <div className="p-4 space-y-3 text-xs">
              {/* Target Scope */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Layers className="size-3 text-muted-foreground" />
                  Target Scope
                </span>
                <p className="line-clamp-2 text-foreground font-medium bg-muted/30 rounded-lg p-2 border border-border/60">
                  {summary.scope || "Entire catalogue"}
                </p>
              </div>

              {/* Channel & Branch Row */}
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <div className="rounded-lg border border-border/60 bg-muted/20 p-2 space-y-0.5">
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground flex items-center gap-1">
                    <Store className="size-2.5" /> Channels
                  </span>
                  <span className="font-medium text-foreground block truncate">
                    {form.channels.length > 0
                      ? form.channels.map((c) => c.toUpperCase()).join(", ")
                      : "All"}
                  </span>
                </div>

                <div className="rounded-lg border border-border/60 bg-muted/20 p-2 space-y-0.5">
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground flex items-center gap-1">
                    <MapPin className="size-2.5" /> Branch
                  </span>
                  <span
                    className="font-medium text-foreground block truncate"
                    title={selectedBranchName}
                  >
                    {selectedBranchName}
                  </span>
                </div>
              </div>

              {/* Badges for Stacking & Coupon Requirements */}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {form.is_exclusive && (
                  <Badge
                    variant="outline"
                    className="text-[10px] border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400 gap-1 font-medium"
                  >
                    <Lock className="size-2.5" />
                    Exclusive
                  </Badge>
                )}
                {form.is_stackable && (
                  <Badge
                    variant="outline"
                    className="text-[10px] border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400 gap-1 font-medium"
                  >
                    <Layers className="size-2.5" />
                    Stackable {form.stack_group ? `(${form.stack_group})` : ""}
                  </Badge>
                )}
                {form.requires_coupon && (
                  <Badge
                    variant="outline"
                    className="text-[10px] border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-400 gap-1 font-medium"
                  >
                    <Ticket className="size-2.5" />
                    Coupon Required
                  </Badge>
                )}
                {form.min_cart_amount > 0 && (
                  <Badge
                    variant="outline"
                    className="text-[10px] border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400 gap-1 font-medium"
                  >
                    Min {formatMoney(form.min_cart_amount)}
                  </Badge>
                )}
              </div>
            </div>

            {/* Schedule & Timing Block */}
            <div className="p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <CalendarClock className="size-3.5 text-emerald-600" />
                  Schedule Window
                </span>
                <span
                  className={cn(
                    "text-[10px] font-medium px-2 py-0.5 rounded-full",
                    form.end_at && new Date(form.end_at) < new Date()
                      ? "bg-rose-500/10 text-rose-600"
                      : form.start_at && new Date(form.start_at) > new Date()
                        ? "bg-blue-500/10 text-blue-600"
                        : "bg-emerald-500/10 text-emerald-600",
                  )}
                >
                  {form.start_at ? "Scheduled" : "Active Immediately"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-border/60 bg-muted/20 p-2">
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground block mb-0.5">
                    Starts
                  </span>
                  <span className="font-medium text-foreground tabular-nums text-[11px] block truncate">
                    {form.start_at
                      ? formatDateTime(form.start_at)
                      : "Immediate"}
                  </span>
                </div>
                <div className="rounded-lg border border-border/60 bg-muted/20 p-2">
                  <span className="text-[10px] uppercase font-semibold text-muted-foreground block mb-0.5">
                    Ends
                  </span>
                  <span className="font-medium text-foreground tabular-nums text-[11px] block truncate">
                    {form.end_at
                      ? formatDateTime(form.end_at)
                      : "No Expiration"}
                  </span>
                </div>
              </div>

              {(form.days_of_week.length > 0 || form.start_time) && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-2 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                  <Clock className="size-3.5 text-amber-600 shrink-0" />
                  <span className="truncate">
                    Happy Hour: {form.start_time || "00:00"} –{" "}
                    {form.end_time || "23:59"}
                  </span>
                </div>
              )}
            </div>

            {/* Campaign Readiness Checklist */}
            <div className="p-4 bg-muted/10 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-muted-foreground">
                  Publish Readiness
                </span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {readinessScore.completed} of {readinessScore.total} checks
                </span>
              </div>
              <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                  style={{
                    width: `${(readinessScore.completed / readinessScore.total) * 100}%`,
                  }}
                />
              </div>
              <div className="space-y-1 pt-1 text-[11px] text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2
                    className={cn(
                      "size-3 shrink-0",
                      form.name.trim()
                        ? "text-emerald-600"
                        : "text-muted-foreground/40",
                    )}
                  />
                  <span className={form.name.trim() ? "text-foreground" : ""}>
                    Campaign name provided
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2
                    className={cn(
                      "size-3 shrink-0",
                      summary.reward
                        ? "text-emerald-600"
                        : "text-muted-foreground/40",
                    )}
                  />
                  <span className={summary.reward ? "text-foreground" : ""}>
                    Reward configured
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2
                    className={cn(
                      "size-3 shrink-0",
                      form.scopes.length > 0
                        ? "text-emerald-600"
                        : "text-muted-foreground/40",
                    )}
                  />
                  <span
                    className={form.scopes.length > 0 ? "text-foreground" : ""}
                  >
                    Target scope defined
                  </span>
                </div>
              </div>
            </div>

            {/* Primary Action Buttons */}
            <div className="p-4 space-y-2 bg-muted/15">
              <Button
                className="w-full h-10 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm shadow-sm gap-2"
                onClick={save}
                disabled={saving}
              >
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Save className="size-4" />
                )}
                {promotionId ? "Save Changes" : "Create Offer"}
              </Button>

              <Button
                variant="outline"
                className="w-full h-9 border-border/80 bg-background hover:bg-muted font-medium text-xs text-foreground gap-2"
                onClick={() => setSimulatorOpen(true)}
                disabled={masterLoading}
              >
                <FlaskConical className="size-3.5 text-emerald-600" />
                Test with a Cart
              </Button>
            </div>
          </div>

          {/* Simulator Tip Card */}
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5">
            <Zap className="size-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              <strong className="text-foreground">Pro-tip:</strong> Use{" "}
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                Test with a cart
              </span>{" "}
              anytime to dry-run how discounts calculate against real products
              before saving.
            </p>
          </div>
        </aside>
      </div>

      <PromotionSimulator
        open={simulatorOpen}
        onOpenChange={setSimulatorOpen}
        items={master.simulatorItems}
        token={token}
        branches={master.branches}
        initialBranchId={form.branch_id}
        initialCouponCode={form.coupons?.[0]?.code || ""}
      />
    </div>
  );
}
