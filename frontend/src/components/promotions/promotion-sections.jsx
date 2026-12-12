"use client";

import { GripVertical, Info, Plus, Ticket, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

import {
  DAYS_OF_WEEK,
  makeRowKey,
  REWARD_TYPES,
  RULE_TYPES,
  SCOPE_TYPES,
} from "./promotion-constants";

export function SectionCard({ title, description, action, children }) {
  return (
    <section className="rounded-xl border border-border/70 bg-card">
      <header className="flex flex-wrap items-start justify-between gap-2 border-b border-border/60 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {action}
      </header>
      <div className="space-y-4 p-4">{children}</div>
    </section>
  );
}

export function Field({ label, hint, className, children }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label className="text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      {children}
      {hint ? (
        <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function EmptyRow({ text }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-dashed bg-muted/20 px-3 py-3 text-xs text-muted-foreground">
      <Info className="mt-0.5 size-3.5 shrink-0" />
      <span>{text}</span>
    </div>
  );
}

function optionLabelForScope(scopeType, scopeId, master) {
  const list =
    scopeType === "product"
      ? master.products
      : scopeType === "variant"
        ? master.variants
        : scopeType === "category"
          ? master.categories
          : scopeType === "sub_category"
            ? master.subCategories
            : scopeType === "brand"
              ? master.brands
              : [];
  return list.find((item) => String(item.id) === String(scopeId))?.name || "";
}

export function ScopeEditor({ scopes, onChange, master }) {
  const update = (index, patch) => {
    onChange(
      scopes.map((scope, i) => (i === index ? { ...scope, ...patch } : scope)),
    );
  };

  const changeType = (index, scope_type) => {
    update(index, { scope_type, scope_id: scope_type === "all" ? null : "" });
  };

  const options = (scopeType) => {
    if (scopeType === "product") return master.products;
    if (scopeType === "variant") return master.variants;
    if (scopeType === "category") return master.categories;
    if (scopeType === "sub_category") return master.subCategories;
    if (scopeType === "brand") return master.brands;
    return [];
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Leave the target empty or choose “Entire catalogue” to apply
          everywhere.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onChange([
              ...scopes,
              {
                _key: makeRowKey("scope"),
                scope_type: "product",
                scope_id: "",
                mode: "include",
              },
            ])
          }
        >
          <Plus className="size-3.5" /> Add target
        </Button>
      </div>

      {scopes.length === 0 ? (
        <EmptyRow text="No scope yet — the offer applies to the whole catalogue." />
      ) : null}

      {scopes.map((scope, index) => (
        <div
          key={scope._key}
          className="grid gap-2 rounded-lg border border-border/60 bg-muted/20 p-3 sm:grid-cols-[110px_180px_1fr_32px]"
        >
          <Select
            value={scope.mode || "include"}
            onValueChange={(value) => update(index, { mode: value })}
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="include">Include</SelectItem>
              <SelectItem value="exclude">Exclude</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={scope.scope_type || "all"}
            onValueChange={(value) => changeType(index, value)}
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {SCOPE_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {scope.scope_type === "all" || !scope.scope_type ? (
            <div className="flex h-9 items-center rounded-md border border-dashed px-3 text-xs text-muted-foreground">
              Entire catalogue
            </div>
          ) : (
            <Select
              value={scope.scope_id ? String(scope.scope_id) : ""}
              onValueChange={(value) => update(index, { scope_id: value })}
            >
              <SelectTrigger className="h-9">
                <SelectValue
                  placeholder={`Choose ${scope.scope_type.replace("_", " ")}…`}
                >
                  {scope.scope_id
                    ? optionLabelForScope(
                        scope.scope_type,
                        scope.scope_id,
                        master,
                      )
                    : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {options(scope.scope_type)
                  .slice(0, 400)
                  .map((option) => (
                    <SelectItem key={option.id} value={String(option.id)}>
                      {option.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9 text-muted-foreground hover:text-rose-600"
            onClick={() => onChange(scopes.filter((_, i) => i !== index))}
            title="Remove target"
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}

function defaultParams(rewardType) {
  switch (rewardType) {
    case "percent_off":
      return { value: 10 };
    case "amount_off":
      return { value: 100 };
    case "tiered_percent":
      return {
        tiers: [
          { _key: makeRowKey("tier"), min_qty: 1, pct: 10 },
          { _key: makeRowKey("tier"), min_qty: 3, pct: 15 },
        ],
      };
    case "fixed_pack_price":
      return { pack_qty: 2, pack_price: 0, group_by: "product" };
    case "buy_x_get_y":
      return {
        buy_qty: 2,
        get_qty: 1,
        get_discount_pct: 100,
        group_by: "product",
      };
    case "bundle_price":
      return {
        items: [
          { _key: makeRowKey("bundle-item"), product_id: "", quantity: 1 },
        ],
        price: 0,
      };
    case "price_override":
      return { price: 0 };
    default:
      return {};
  }
}

function bundleItemType(item) {
  if (item.variant_id) return "variant";
  if (item.category_id) return "category";
  if (item.product_id) return "product";
  return "product";
}

function bundleItemId(item) {
  return item.variant_id || item.category_id || item.product_id || "";
}

export function RewardEditor({ rewards, onChange, master, onTypeChange }) {
  const updateReward = (index, patch) => {
    onChange(
      rewards.map((reward, i) =>
        i === index ? { ...reward, ...patch } : reward,
      ),
    );
  };

  const updateParams = (index, patch) => {
    const current = rewards[index]?.params || {};
    updateReward(index, { params: { ...current, ...patch } });
  };

  const changeRewardType = (index, rewardType) => {
    updateReward(index, {
      reward_type: rewardType,
      params: defaultParams(rewardType),
    });
    if (index === 0) onTypeChange?.(rewardType);
  };

  const changeBundleType = (rewardIndex, itemIndex, type) => {
    const reward = rewards[rewardIndex];
    const items = [...(reward.params?.items || [])];
    items[itemIndex] = {
      ...items[itemIndex],
      product_id: "",
      variant_id: "",
      category_id: "",
      [`${type}_id`]: "",
    };
    updateParams(rewardIndex, { items });
  };

  const changeBundleTarget = (rewardIndex, itemIndex, value) => {
    const reward = rewards[rewardIndex];
    const items = [...(reward.params?.items || [])];
    const item = items[itemIndex];
    const type = bundleItemType(item);
    items[itemIndex] = {
      ...item,
      product_id: type === "product" ? value : "",
      variant_id: type === "variant" ? value : "",
      category_id: type === "category" ? value : "",
    };
    updateParams(rewardIndex, { items });
  };

  const updateTier = (rewardIndex, tierIndex, patch) => {
    const tiers = [...(rewards[rewardIndex].params?.tiers || [])];
    tiers[tierIndex] = { ...tiers[tierIndex], ...patch };
    updateParams(rewardIndex, { tiers });
  };

  const optionsForBundleType = (type) => {
    if (type === "variant") return master.variants;
    if (type === "category") return master.categories;
    return master.products;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Percentage, amount, pack price, buy-X-get-Y, bundle or a fixed special
          price.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onChange([
              ...rewards,
              {
                _key: makeRowKey("reward"),
                reward_type: "percent_off",
                params: defaultParams("percent_off"),
                target_scope: "scope",
              },
            ])
          }
        >
          <Plus className="size-3.5" /> Add reward
        </Button>
      </div>

      {rewards.map((reward, index) => {
        const params = reward.params || {};
        const type = reward.reward_type;
        return (
          <div
            key={reward._key}
            className="rounded-lg border border-border/60 bg-muted/20 p-3"
          >
            <div className="mb-3 flex items-center gap-2">
              <GripVertical className="size-4 text-muted-foreground/50" />
              <Select
                value={type}
                onValueChange={(value) => changeRewardType(index, value)}
              >
                <SelectTrigger className="h-9 w-full max-w-[260px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REWARD_TYPES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {rewards.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="ml-auto size-8 text-muted-foreground hover:text-rose-600"
                  onClick={() =>
                    onChange(rewards.filter((_, i) => i !== index))
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              ) : null}
            </div>

            {type === "percent_off" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Percentage off"
                  hint="1–100%. Applies to every eligible unit."
                >
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={params.value ?? ""}
                    onChange={(event) =>
                      updateParams(index, { value: event.target.value })
                    }
                  />
                </Field>
              </div>
            ) : null}

            {type === "amount_off" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Amount off"
                  hint="Total discount across the eligible units."
                >
                  <Input
                    type="number"
                    min={0}
                    value={params.value ?? ""}
                    onChange={(event) =>
                      updateParams(index, { value: event.target.value })
                    }
                  />
                </Field>
              </div>
            ) : null}

            {type === "price_override" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="Special unit price"
                  hint="Every eligible unit is repriced to this value."
                >
                  <Input
                    type="number"
                    min={0}
                    value={params.price ?? ""}
                    onChange={(event) =>
                      updateParams(index, { price: event.target.value })
                    }
                  />
                </Field>
              </div>
            ) : null}

            {type === "fixed_pack_price" ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Units per pack">
                  <Input
                    type="number"
                    min={2}
                    value={params.pack_qty ?? ""}
                    onChange={(event) =>
                      updateParams(index, { pack_qty: event.target.value })
                    }
                  />
                </Field>
                <Field label="Pack price">
                  <Input
                    type="number"
                    min={0}
                    value={params.pack_price ?? ""}
                    onChange={(event) =>
                      updateParams(index, { pack_price: event.target.value })
                    }
                  />
                </Field>
                <Field label="Group by">
                  <Select
                    value={params.group_by || "product"}
                    onValueChange={(value) =>
                      updateParams(index, { group_by: value })
                    }
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="product">
                        Each product separately
                      </SelectItem>
                      <SelectItem value="scope">
                        Across the whole scope
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            ) : null}

            {type === "buy_x_get_y" ? (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Buy quantity">
                    <Input
                      type="number"
                      min={1}
                      value={params.buy_qty ?? ""}
                      onChange={(event) =>
                        updateParams(index, { buy_qty: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Free quantity">
                    <Input
                      type="number"
                      min={1}
                      value={params.get_qty ?? ""}
                      onChange={(event) =>
                        updateParams(index, { get_qty: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Group by">
                    <Select
                      value={params.group_by || "product"}
                      onValueChange={(value) =>
                        updateParams(index, { group_by: value })
                      }
                    >
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="product">
                          Each product separately
                        </SelectItem>
                        <SelectItem value="scope">
                          Across the whole scope
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                {params.get_discount_pct !== undefined &&
                Number(params.get_discount_pct) !== 100 ? (
                  <div className="flex items-end gap-3 max-w-sm">
                    <Field
                      label="Discount on free units %"
                      hint="100% means completely free."
                      className="flex-1"
                    >
                      <Input
                        type="number"
                        min={1}
                        max={100}
                        value={params.get_discount_pct ?? 100}
                        onChange={(event) =>
                          updateParams(index, {
                            get_discount_pct: event.target.value,
                          })
                        }
                      />
                    </Field>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-xs text-muted-foreground h-9"
                      onClick={() =>
                        updateParams(index, { get_discount_pct: 100 })
                      }
                    >
                      Reset to 100% Free
                    </Button>
                  </div>
                ) : (
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        updateParams(index, { get_discount_pct: 50 })
                      }
                      className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      + Need partial discount on free units? (e.g. 50% off
                      second item)
                    </button>
                  </div>
                )}
              </div>
            ) : null}

            {type === "tiered_percent" ? (
              <div className="space-y-2">
                {(params.tiers || []).map((tier, tierIndex) => (
                  <div
                    key={tier._key}
                    className="grid grid-cols-[1fr_1fr_32px] gap-2"
                  >
                    <Input
                      type="number"
                      min={1}
                      placeholder="Min qty"
                      value={tier.min_qty ?? ""}
                      onChange={(event) =>
                        updateTier(index, tierIndex, {
                          min_qty: event.target.value,
                        })
                      }
                    />
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      placeholder="% off"
                      value={tier.pct ?? ""}
                      onChange={(event) =>
                        updateTier(index, tierIndex, {
                          pct: event.target.value,
                        })
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-9 text-muted-foreground hover:text-rose-600"
                      onClick={() =>
                        updateParams(index, {
                          tiers: (params.tiers || []).filter(
                            (_, i) => i !== tierIndex,
                          ),
                        })
                      }
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    updateParams(index, {
                      tiers: [
                        ...(params.tiers || []),
                        { _key: makeRowKey("tier"), min_qty: 1, pct: 5 },
                      ],
                    })
                  }
                >
                  <Plus className="size-3.5" /> Add tier
                </Button>
              </div>
            ) : null}

            {type === "bundle_price" ? (
              <div className="space-y-3">
                <Field
                  label="Bundle price"
                  hint="The whole bundle is sold for this total."
                >
                  <Input
                    type="number"
                    min={0}
                    value={params.price ?? ""}
                    onChange={(event) =>
                      updateParams(index, { price: event.target.value })
                    }
                    className="max-w-[220px]"
                  />
                </Field>
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">
                    Bundle contents
                  </Label>
                  {(params.items || []).map((item, itemIndex) => {
                    const itemType = bundleItemType(item);
                    return (
                      <div
                        key={item._key}
                        className="grid gap-2 sm:grid-cols-[120px_1fr_90px_32px]"
                      >
                        <Select
                          value={itemType}
                          onValueChange={(value) =>
                            changeBundleType(index, itemIndex, value)
                          }
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="product">Product</SelectItem>
                            <SelectItem value="variant">Variant</SelectItem>
                            <SelectItem value="category">Category</SelectItem>
                          </SelectContent>
                        </Select>
                        <Select
                          value={String(bundleItemId(item) || "")}
                          onValueChange={(value) =>
                            changeBundleTarget(index, itemIndex, value)
                          }
                        >
                          <SelectTrigger className="h-9">
                            <SelectValue placeholder="Choose item…" />
                          </SelectTrigger>
                          <SelectContent>
                            {optionsForBundleType(itemType)
                              .slice(0, 400)
                              .map((option) => (
                                <SelectItem
                                  key={option.id}
                                  value={String(option.id)}
                                >
                                  {option.name}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                        <Input
                          type="number"
                          min={1}
                          value={item.quantity ?? 1}
                          onChange={(event) => {
                            const items = [...(params.items || [])];
                            items[itemIndex] = {
                              ...items[itemIndex],
                              quantity: event.target.value,
                            };
                            updateParams(index, { items });
                          }}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-9 text-muted-foreground hover:text-rose-600"
                          onClick={() =>
                            updateParams(index, {
                              items: (params.items || []).filter(
                                (_, i) => i !== itemIndex,
                              ),
                            })
                          }
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    );
                  })}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateParams(index, {
                        items: [
                          ...(params.items || []),
                          {
                            _key: makeRowKey("bundle-item"),
                            product_id: "",
                            quantity: 1,
                          },
                        ],
                      })
                    }
                  >
                    <Plus className="size-3.5" /> Add bundle item
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function defaultRuleParams(ruleType) {
  switch (ruleType) {
    case "min_qty_in_scope":
      return { qty: 2 };
    case "min_amount_in_scope":
      return { amount: 1000 };
    case "payment_method":
      return { methods: ["cash"] };
    case "wholesale":
      return { value: true };
    default:
      return {};
  }
}

export function RulesEditor({ rules, onChange }) {
  const update = (index, patch) => {
    onChange(
      rules.map((rule, i) => (i === index ? { ...rule, ...patch } : rule)),
    );
  };

  const updateParams = (index, patch) => {
    update(index, { params: { ...(rules[index]?.params || {}), ...patch } });
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Extra conditions the cart must satisfy before the reward is applied.
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            onChange([
              ...rules,
              {
                _key: makeRowKey("rule"),
                rule_type: "min_qty_in_scope",
                params: { qty: 2 },
              },
            ])
          }
        >
          <Plus className="size-3.5" /> Add condition
        </Button>
      </div>

      {rules.length === 0 ? (
        <EmptyRow text="No extra conditions — the offer applies whenever the scope matches." />
      ) : null}

      {rules.map((rule, index) => (
        <div
          key={rule._key}
          className="grid gap-2 rounded-lg border border-border/60 bg-muted/20 p-3 sm:grid-cols-[200px_1fr_32px]"
        >
          <Select
            value={rule.rule_type}
            onValueChange={(value) =>
              update(index, {
                rule_type: value,
                params: defaultRuleParams(value),
              })
            }
          >
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RULE_TYPES.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <div className="flex items-center">
            {rule.rule_type === "min_qty_in_scope" ? (
              <Input
                type="number"
                min={1}
                placeholder="Minimum quantity"
                value={rule.params?.qty ?? ""}
                onChange={(event) =>
                  updateParams(index, { qty: event.target.value })
                }
              />
            ) : null}
            {rule.rule_type === "min_amount_in_scope" ? (
              <Input
                type="number"
                min={0}
                placeholder="Minimum value"
                value={rule.params?.amount ?? ""}
                onChange={(event) =>
                  updateParams(index, { amount: event.target.value })
                }
              />
            ) : null}
            {rule.rule_type === "payment_method" ? (
              <div className="flex flex-wrap gap-1.5">
                {["cash", "card", "online", "credit"].map((method) => {
                  const selected = (rule.params?.methods || []).includes(
                    method,
                  );
                  return (
                    <button
                      key={method}
                      type="button"
                      onClick={() => {
                        const methods = new Set(rule.params?.methods || []);
                        if (selected) methods.delete(method);
                        else methods.add(method);
                        updateParams(index, { methods: Array.from(methods) });
                      }}
                      className={cn(
                        "rounded-md border px-2.5 py-1 text-xs font-medium capitalize transition-colors",
                        selected
                          ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-border bg-background text-muted-foreground hover:bg-muted",
                      )}
                    >
                      {method}
                    </button>
                  );
                })}
              </div>
            ) : null}
            {rule.rule_type === "first_order" ? (
              <span className="text-xs text-muted-foreground">
                Only the customer’s first order qualifies.
              </span>
            ) : null}
            {rule.rule_type === "wholesale" ? (
              <span className="text-xs text-muted-foreground">
                Only wholesale carts qualify.
              </span>
            ) : null}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-9 text-muted-foreground hover:text-rose-600"
            onClick={() => onChange(rules.filter((_, i) => i !== index))}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}

export function DayPicker({ value = [], onChange }) {
  const selected = new Set(value.map(Number));
  return (
    <div className="flex flex-wrap gap-1.5">
      {DAYS_OF_WEEK.map((day) => {
        const active = selected.has(day.value);
        return (
          <button
            key={day.value}
            type="button"
            onClick={() => {
              const next = new Set(selected);
              if (active) next.delete(day.value);
              else next.add(day.value);
              onChange(Array.from(next).sort((a, b) => a - b));
            }}
            className={cn(
              "min-w-11 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors",
              active
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                : "border-border bg-background text-muted-foreground hover:bg-muted",
            )}
          >
            {day.label}
          </button>
        );
      })}
    </div>
  );
}

export function CouponsEditor({
  coupons,
  onChange,
  requiresCoupon,
  onRequiresCouponChange,
  canManageCoupons,
}) {
  const update = (index, patch) => {
    onChange(
      coupons.map((coupon, i) =>
        i === index ? { ...coupon, ...patch } : coupon,
      ),
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/20 px-3 py-3">
        <div className="flex items-start gap-2">
          <Ticket className="mt-0.5 size-4 text-emerald-600 dark:text-emerald-400" />
          <div>
            <p className="text-sm font-medium">Require a coupon code</p>
            <p className="text-xs text-muted-foreground">
              The offer only applies when the cashier enters one of the codes
              below.
            </p>
          </div>
        </div>
        <Switch
          checked={requiresCoupon}
          onCheckedChange={onRequiresCouponChange}
        />
      </div>

      {!canManageCoupons ? (
        <EmptyRow text="You need the coupon:manage permission to add or change coupon codes." />
      ) : null}

      {requiresCoupon && canManageCoupons ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Codes are uppercase and unique per organisation.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                onChange([
                  ...coupons,
                  {
                    _key: makeRowKey("coupon"),
                    code: "",
                    usage_limit_total: "",
                    usage_limit_per_customer: 1,
                    valid_from: "",
                    valid_to: "",
                    is_active: true,
                  },
                ])
              }
            >
              <Plus className="size-3.5" /> Add code
            </Button>
          </div>

          {coupons.length === 0 ? (
            <EmptyRow text="No codes yet. Save the offer, then generate codes from the promotions list." />
          ) : null}

          {coupons.map((coupon, index) => (
            <div
              key={coupon._key}
              className="grid gap-2 rounded-lg border border-border/60 bg-muted/20 p-3 sm:grid-cols-2 lg:grid-cols-5"
            >
              <Field label="Code" className="lg:col-span-2">
                <Input
                  value={coupon.code || ""}
                  placeholder="EID2026"
                  className="uppercase"
                  onChange={(event) =>
                    update(index, { code: event.target.value.toUpperCase() })
                  }
                />
              </Field>
              <Field label="Total uses">
                <Input
                  type="number"
                  min={0}
                  placeholder="Unlimited"
                  value={coupon.usage_limit_total ?? ""}
                  onChange={(event) =>
                    update(index, { usage_limit_total: event.target.value })
                  }
                />
              </Field>
              <Field label="Per customer">
                <Input
                  type="number"
                  min={0}
                  placeholder="Unlimited"
                  value={coupon.usage_limit_per_customer ?? ""}
                  onChange={(event) =>
                    update(index, {
                      usage_limit_per_customer: event.target.value,
                    })
                  }
                />
              </Field>
              <div className="flex items-end gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-9 text-muted-foreground hover:text-rose-600"
                  onClick={() =>
                    onChange(coupons.filter((_, i) => i !== index))
                  }
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <Field label="Valid from">
                <Input
                  type="datetime-local"
                  value={coupon.valid_from || ""}
                  onChange={(event) =>
                    update(index, { valid_from: event.target.value })
                  }
                />
              </Field>
              <Field label="Valid to">
                <Input
                  type="datetime-local"
                  value={coupon.valid_to || ""}
                  onChange={(event) =>
                    update(index, { valid_to: event.target.value })
                  }
                />
              </Field>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
