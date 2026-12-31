"use client";

import {
  Briefcase,
  Building2,
  Globe,
  ImagePlus,
  Mail,
  MapPin,
  Phone,
  Receipt,
  Store,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useTenantTaxonomy } from "@/hooks/useTenantTaxonomy";
import { cn } from "@/lib/utils";
import { Field } from "../plans/shared";
import { quietButton } from "../ui";
import { IconInput, StyledSelect } from "./shared";

const IMAGES = ["image/jpeg", "image/png", "image/webp"];

export const BLANK_BUSINESS = {
  name: "",
  email: "",
  phone: "",
  city: "",
  address: "",
  website: "",
  tax_id: "",
  industry_key: "retail",
  sales_model: "retail",
};

function Logo({ file, saved, name, onChange }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  const server = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(
    "/api/v1",
    "",
  );
  const src =
    url ||
    (saved ? (/^https?:/.test(saved) ? saved : `${server}/${saved}`) : null);

  return (
    <div className="flex flex-wrap items-center gap-3.5 rounded-xl border border-dashed border-border bg-muted/20 p-3">
      <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-background text-muted-foreground shadow-xs">
        {src ? (
          // biome-ignore lint/performance/noImgElement: a picked file has no size to optimise for
          <img
            src={src}
            alt={`${name || "Business"} logo`}
            className="size-full object-contain p-1"
          />
        ) : (
          <ImagePlus className="size-5" aria-hidden="true" />
        )}
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={cn(
              quietButton,
              "h-8 px-3 text-[12px] has-focus-visible:ring-2 has-focus-visible:ring-emerald-600",
            )}
          >
            <ImagePlus className="size-3.5" aria-hidden="true" />
            {src ? "Change logo" : "Upload logo"}
            <input
              type="file"
              accept={IMAGES.join(",")}
              className="sr-only"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                e.target.value = "";
                if (!picked) return;
                if (!IMAGES.includes(picked.type))
                  return toast.error("Use a JPG, PNG or WebP picture");
                if (picked.size > 5 * 1024 * 1024)
                  return toast.error("The logo must be smaller than 5 MB");
                onChange(picked);
              }}
            />
          </label>
          {file && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-border bg-background px-2.5 text-[12px] font-medium text-muted-foreground transition-colors hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
            >
              <X className="size-3" />
              Remove
            </button>
          )}
        </div>
        <p className="text-[11.5px] text-muted-foreground">
          {file
            ? file.name
            : "JPG, PNG, or WebP · Max 5 MB · Square works best"}
        </p>
      </div>
    </div>
  );
}

function GroupHeading({ children }) {
  return (
    <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
      {children}
    </p>
  );
}

/** Who the business is. Used when creating and when editing a customer. */
export default function BusinessFields({
  value,
  onChange,
  logo,
  onLogo,
  savedLogo,
  lockEmail,
}) {
  const { industries, salesModels } = useTenantTaxonomy();
  const bind = (id, props = {}) => ({
    id: `cu-${id}`,
    value: value[id] ?? "",
    onChange: (e) => onChange({ [id]: e.target.value }),
    ...props,
  });

  return (
    <div className="space-y-5">
      {/* Identity */}
      <div className="space-y-3">
        <GroupHeading>Business identity</GroupHeading>
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          <Field
            label="Business name"
            htmlFor="cu-name"
            required
            className="sm:col-span-2 xl:col-span-1"
          >
            <IconInput
              icon={Building2}
              {...bind("name", {
                required: true,
                minLength: 2,
                maxLength: 150,
                placeholder: "e.g. Perera Stores",
              })}
            />
          </Field>
          <Field label="Business type" htmlFor="cu-industry_key" required>
            <StyledSelect
              icon={Briefcase}
              {...bind("industry_key", {
                required: true,
                onChange: (e) => {
                  const type = industries.find((i) => i.key === e.target.value);
                  onChange({
                    industry_key: e.target.value,
                    ...(type?.defaultSalesModel && !lockEmail
                      ? { sales_model: type.defaultSalesModel }
                      : {}),
                  });
                },
              })}
            >
              {industries.map((i) => (
                <option key={i.key} value={i.key}>
                  {i.label}
                </option>
              ))}
            </StyledSelect>
          </Field>
          <Field label="How they sell" htmlFor="cu-sales_model" required>
            <StyledSelect
              icon={Store}
              {...bind("sales_model", { required: true })}
            >
              {salesModels.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </StyledSelect>
          </Field>
        </div>
      </div>

      {/* Contact & Location */}
      <div className="space-y-3 border-t border-border/60 pt-4">
        <GroupHeading>Contact &amp; location</GroupHeading>
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          <Field label="Phone number" htmlFor="cu-phone" required>
            <IconInput
              icon={Phone}
              {...bind("phone", {
                type: "tel",
                required: true,
                pattern: "[+]?[0-9 ()\\-]{7,20}",
                title: "Numbers only, like 077 123 4567",
                placeholder: "077 123 4567",
              })}
            />
          </Field>
          <Field
            label="Business email"
            htmlFor="cu-email"
            required={!lockEmail}
            hint={lockEmail ? "The business email can't be changed here." : ""}
          >
            <IconInput
              icon={Mail}
              {...bind("email", {
                type: "email",
                required: !lockEmail,
                disabled: lockEmail,
                placeholder: "shop@example.com",
              })}
            />
          </Field>
          <Field label="City" htmlFor="cu-city" required>
            <IconInput
              icon={MapPin}
              {...bind("city", {
                required: true,
                minLength: 2,
                maxLength: 100,
                placeholder: "e.g. Kandy",
              })}
            />
          </Field>
          <Field
            label="Street address"
            htmlFor="cu-address"
            optional
            className="sm:col-span-2 xl:col-span-3"
          >
            <IconInput
              icon={MapPin}
              {...bind("address", {
                maxLength: 250,
                placeholder: "Building, street name, area",
              })}
            />
          </Field>
        </div>
      </div>

      {/* Online & Tax */}
      <div className="space-y-3 border-t border-border/60 pt-4">
        <GroupHeading>Tax &amp; online presence</GroupHeading>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Website" htmlFor="cu-website" optional>
            <IconInput
              icon={Globe}
              {...bind("website", {
                maxLength: 200,
                placeholder: "https://example.com",
              })}
            />
          </Field>
          <Field label="VAT / Tax number" htmlFor="cu-tax_id" optional>
            <IconInput
              icon={Receipt}
              {...bind("tax_id", {
                maxLength: 50,
                placeholder: "e.g. 123456789-7000",
              })}
            />
          </Field>
        </div>
      </div>

      {/* Brand Logo */}
      <div className="space-y-2 border-t border-border/60 pt-4">
        <div className="flex items-center justify-between gap-2">
          <GroupHeading>Brand logo</GroupHeading>
          <span className="text-[10.5px] font-medium text-muted-foreground/80">
            Optional
          </span>
        </div>
        <Logo
          file={logo}
          saved={savedLogo}
          name={value.name}
          onChange={onLogo}
        />
      </div>
    </div>
  );
}
