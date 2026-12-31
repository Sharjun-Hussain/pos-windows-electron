"use client";

import CryptoJS from "crypto-js";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Field, SwitchRow, useSave } from "../plans/shared";
import { dangerButton, inputClass, quietButton } from "../ui";

const plain = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

function ResetDialog({ org, onClose, onSaved }) {
  const { save, busy } = useSave();
  const [keep, setKeep] = useState({
    products: false,
    categories: false,
    partners: false,
  });
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const sure = plain(name) !== "" && plain(name) === plain(org.name);

  const submit = async (e) => {
    e.preventDefault();
    const key =
      process.env.NEXT_PUBLIC_ENCRYPTION_KEY || "default-secret-key-123";
    const done = await save(
      "POST",
      `/organizations/${org.id}/reset-data`,
      {
        confirmation: "Institutional Safety Operations", // the server asks for this exact text
        keepProducts: keep.products,
        keepCategories: keep.categories || keep.products,
        keepPartners: keep.partners,
        encryptedAdminPassword: CryptoJS.AES.encrypt(password, key).toString(),
      },
      `${org.name} was cleared`,
    );
    if (done) {
      onSaved();
      onClose();
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="text-[16px]">Clear all data?</DialogTitle>
          <DialogDescription className="text-[12.5px]">
            This deletes every sale, stock record, payment and account entry of{" "}
            {org.name}. It can't be undone. Their users and plan stay.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-3 rounded-lg border border-border/70 p-3.5">
            <SwitchRow
              id="rs-products"
              label="Keep products"
              hint="Stock counts still go back to zero"
              checked={keep.products}
              onChange={(v) => setKeep((k) => ({ ...k, products: v }))}
            />
            <SwitchRow
              id="rs-categories"
              label="Keep categories, units and brands"
              hint={
                keep.products ? "Needed for the products" : "The lists only"
              }
              checked={keep.categories || keep.products}
              disabled={keep.products}
              onChange={(v) => setKeep((k) => ({ ...k, categories: v }))}
            />
            <SwitchRow
              id="rs-partners"
              label="Keep customers and suppliers"
              hint="Names and contacts"
              checked={keep.partners}
              onChange={(v) => setKeep((k) => ({ ...k, partners: v }))}
            />
          </div>
          <Field label={`Type "${org.name}" to confirm`} htmlFor="rs-name">
            <input
              id="rs-name"
              required
              autoComplete="off"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </Field>
          <Field label="Your own password" htmlFor="rs-pass">
            <input
              id="rs-pass"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className={quietButton}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!sure || !password || busy}
              className={dangerButton}
            >
              {busy ? "Clearing…" : "Clear all data"}
            </button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function ResetData({ org, onSaved }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
      <div>
        <p className="text-[12.5px] font-semibold text-foreground">
          Clear all data
        </p>
        <p className="text-[11.5px] text-muted-foreground">
          Start this business again from empty.
        </p>
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(quietButton, "text-rose-600 dark:text-rose-400")}
      >
        Clear data
      </button>
      {open && (
        <ResetDialog
          org={org}
          onClose={() => setOpen(false)}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}
