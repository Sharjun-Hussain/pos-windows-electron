"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { CONTACT, ENTER, perOf, rs } from "./money";

/** A ring that closes, then a tick that draws itself. */
const Tick = () => (
  <span className="relative mx-auto mt-2 block h-20 w-20">
    <span className="absolute inset-0 rounded-full bg-emerald-500/20 opacity-0 transition-all delay-500 duration-700 ease-out scale-150 starting:scale-75 starting:opacity-100 motion-reduce:hidden" />
    <svg
      viewBox="0 0 80 80"
      fill="none"
      aria-hidden="true"
      className="relative h-20 w-20 text-emerald-600 dark:text-emerald-400"
      strokeWidth="5"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle
        cx="40"
        cy="40"
        r="36"
        className="fill-emerald-500/10 stroke-none"
      />
      <circle
        cx="40"
        cy="40"
        r="36"
        pathLength="1"
        strokeDasharray="1"
        transform="rotate(-90 40 40)"
        className="transition-[stroke-dashoffset] delay-100 duration-600 ease-out [stroke-dashoffset:0] starting:[stroke-dashoffset:1] motion-reduce:transition-none"
      />
      <path
        d="M26 41.5 36 51l19-21"
        pathLength="1"
        strokeDasharray="1"
        className="transition-[stroke-dashoffset,opacity] delay-600 duration-400 ease-out [stroke-dashoffset:0] starting:opacity-0 starting:[stroke-dashoffset:1] motion-reduce:transition-none"
      />
    </svg>
  </span>
);

/** Shown once the request is with us. `sent` is what they asked for. */
export default function RequestSent({ sent, onDone }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onDone()}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 rounded-2xl p-6 text-center sm:max-w-md sm:p-8"
      >
        <Tick />
        <DialogTitle
          className={cn("mt-5 text-xl font-semibold tracking-tight", ENTER)}
          style={{ animationDelay: "350ms" }}
        >
          Request sent
        </DialogTitle>
        <DialogDescription
          className={cn("mx-auto mt-2 max-w-[34ch] text-sm leading-6", ENTER)}
          style={{ animationDelay: "430ms" }}
        >
          We'll call you to finish it. Your shop stays the same until then.
        </DialogDescription>
        <div
          className={cn(
            "mt-6 flex items-baseline justify-between gap-4 rounded-xl bg-muted/60 px-4 py-3.5 text-left text-sm",
            ENTER,
          )}
          style={{ animationDelay: "510ms" }}
        >
          <span className="min-w-0 break-words font-medium">
            {sent.plan.name}
          </span>
          <span className="shrink-0 text-muted-foreground">
            {sent.on_request ? (
              "Price on request"
            ) : (
              <>
                <strong className="font-semibold tabular-nums text-foreground">
                  {rs(sent.total)}
                </strong>{" "}
                {perOf(sent.billing_cycle)}
              </>
            )}
          </span>
        </div>
        <div
          className={cn("mt-6 grid gap-2 sm:grid-cols-2", ENTER)}
          style={{ animationDelay: "590ms" }}
        >
          <Button asChild size="lg" className="sm:order-2">
            <Link href="/subscription">Done</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <a href={CONTACT.href}>Call us now</a>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
