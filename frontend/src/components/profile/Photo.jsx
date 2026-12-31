"use client";

import { Loader2 } from "lucide-react";
import { useSession } from "next-auth/react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn, getImageUrl } from "@/lib/utils";
import { messageOf, useApi } from "./parts";

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PHOTO_LIMIT = 5 * 1024 * 1024;

const initialsOf = (name) =>
  (name || "")
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

export function Face({ user, className }) {
  return (
    <Avatar className={cn("shrink-0", className)}>
      <AvatarImage
        src={getImageUrl(user?.image) || undefined}
        alt=""
        className="object-cover"
      />
      <AvatarFallback className="bg-emerald-100 font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
        {initialsOf(user?.name)}
      </AvatarFallback>
    </Avatar>
  );
}

/** The photo with its buttons, for the Profile tab. */
export default function Photo() {
  const { data: session, update } = useSession();
  const user = session?.user;
  const { call } = useApi();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);

  const send = async (form, message) => {
    setBusy(true);
    try {
      const { user: saved } = await call("put", "/auth/me", form);
      await update({ image: saved.profile_image });
      toast.success(message);
    } catch (error) {
      toast.error(messageOf(error, "The photo was not saved."));
    } finally {
      setBusy(false);
    }
  };
  const pick = (event) => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type))
      return toast.error("Choose a JPG, PNG or WebP photo.");
    if (file.size > PHOTO_LIMIT)
      return toast.error("This photo is over 5 MB. Choose a smaller one.");
    const form = new FormData();
    form.append("profile_image", file);
    send(form, "Photo saved");
  };
  const remove = () => {
    const form = new FormData();
    form.append("remove_photo", "true");
    send(form, "Photo removed");
  };

  return (
    <div className="flex items-center gap-4">
      <Face user={user} className="h-16 w-16 text-xl" />
      <div>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {user?.image ? "Change photo" : "Upload photo"}
          </Button>
          {user?.image && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={remove}
            >
              Remove
            </Button>
          )}
        </div>
        <p className="mt-2 text-[13px] text-muted-foreground">
          JPG, PNG or WebP, up to 5 MB
        </p>
      </div>
      <input
        ref={input}
        type="file"
        aria-label="Photo file"
        accept={PHOTO_TYPES.join(",")}
        className="hidden"
        onChange={pick}
      />
    </div>
  );
}
