"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { format } from "@/lib/date-utils";
import { toast } from "sonner";
import { Wallet, Building2, CreditCard, ReceiptText, X, Loader2, Save } from "lucide-react";
import { useAppSettings } from "@/app/hooks/useAppSettings";

export function RecordSettlementDialog({ open, onOpenChange, customer, preTickedInvoiceId, onSuccess, accessToken }) {
  const [settlementAmount, setSettlementAmount] = useState("");
  const [selectedInvoices, setSelectedInvoices] = useState(new Set());
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [settleLoading, setSettleLoading] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [ordersData, setOrdersData] = useState([]);
  const [currentBalance, setCurrentBalance] = useState(0);
  const [chequeDetails, setChequeDetails] = useState({
    bank_name: "",
    cheque_number: "",
    cheque_date: format(new Date(), "yyyy-MM-dd"),
    payee_payor_name: "",
  });

  const { formatCurrency, formatDate } = useAppSettings();

  const fetchDependencies = useCallback(async () => {
    if (!customer?.id || !accessToken) return;
    try {
      setIsDataLoading(true);
      const [ordersRes, ledgerRes] = await Promise.all([
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/sales?customer_id=${customer.id}`, { headers: { Authorization: `Bearer ${accessToken}` } }),
        fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/${customer.id}/ledger`, { headers: { Authorization: `Bearer ${accessToken}` } })
      ]);
      const ordersResult = await ordersRes.json();
      const ledgerResult = await ledgerRes.json();
      
      let rawOrders = [];
      if (ordersResult.status === "success") {
        rawOrders = Array.isArray(ordersResult.data?.data) ? ordersResult.data.data : (Array.isArray(ordersResult.data) ? ordersResult.data : []);
        setOrdersData(rawOrders);
      }
      if (ledgerResult.status === "success") {
        setCurrentBalance(ledgerResult.data.current_balance || 0);
      }

      if (preTickedInvoiceId) {
         const targetOrder = rawOrders.find(o => o.id === preTickedInvoiceId);
         if (targetOrder) {
            const payable = parseFloat(targetOrder.payable_amount || targetOrder.grand_total || 0);
            const paid = parseFloat(targetOrder.paid_amount || 0);
            const gap = payable - paid;
            setSelectedInvoices(new Set([preTickedInvoiceId]));
            setSettlementAmount(gap > 0 ? gap.toFixed(2) : "");
         }
      }

    } catch (e) {
      console.error(e);
    } finally {
      setIsDataLoading(false);
    }
  }, [customer?.id, accessToken, preTickedInvoiceId]);

  useEffect(() => {
    if (open && customer?.id) {
       setSettlementAmount("");
       setSelectedInvoices(new Set());
       setPaymentMethod("cash");
       setOrdersData([]);
       setIsDataLoading(true);
       
       // Allow the modal to animate open smoothly before fetching data!
       const timer = setTimeout(() => {
           fetchDependencies();
       }, 350); 
       return () => clearTimeout(timer);
    }
  }, [open, customer?.id, fetchDependencies]);

  const pendingOrders = useMemo(() => ordersData.filter(o => o.payment_status !== 'paid' && o.status === 'completed'), [ordersData]);

  const handleToggleInvoice = (orderId, pendingBalance) => {
    const newSelected = new Set(selectedInvoices);
    let newAmount = parseFloat(settlementAmount) || 0;
    
    if (newSelected.has(orderId)) {
      newSelected.delete(orderId);
      newAmount -= parseFloat(pendingBalance);
    } else {
      newSelected.add(orderId);
      newAmount += parseFloat(pendingBalance);
    }
    
    setSelectedInvoices(newSelected);
    setSettlementAmount(newAmount > 0 ? newAmount.toFixed(2) : "");
  };

  const handleSettleSubmit = async (e) => {
    e.preventDefault();
    const amount = parseFloat(settlementAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Enter a valid reconciliation amount");
      return;
    }
    const payload = {
      amount,
      payment_method: paymentMethod,
      description: e.target.elements.description.value,
      transaction_date: new Date().toISOString(),
      cheque_details: paymentMethod === "cheque" ? chequeDetails : null,
      selected_sale_ids: selectedInvoices.size > 0 ? Array.from(selectedInvoices) : null,
    };
    try {
      setSettleLoading(true);
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/customers/${customer.id}/payments`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );
      const result = await response.json();
      if (result.status === "success") {
        toast.success("Settlement recorded successfully");
        if (onSuccess) onSuccess();
        onOpenChange(false);
      } else {
        throw new Error(result.message);
      }
    } catch (error) {
      toast.error(error.message || "Failed to process settlement");
    } finally {
      setSettleLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent 
        showCloseButton={false}
        className="sm:max-w-lg p-0 bg-background/95 backdrop-blur-md border-border/60 shadow-[0_8px_40px_-12px_rgba(0,0,0,0.2)] dark:shadow-[0_8px_40px_-12px_rgba(0,0,0,0.5)] flex flex-col max-h-[90vh] overflow-hidden rounded-2xl data-[state=open]:duration-500 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-top-[48%]"
        style={{ animationTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)" }}
      >
        <DialogHeader className="px-6 py-5 border-b border-border/50 bg-background/50 shrink-0 relative pr-16">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-100 dark:bg-emerald-500/20 rounded-md">
              <Wallet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-foreground mt-0.5">Record Settlement</DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">Reconcile current balance for {customer?.name}</p>
            </div>
          </div>
          
          <button 
            type="button"
            onClick={() => onOpenChange(false)}
            className="absolute top-5 right-5 p-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-all duration-300 hover:rotate-90 shadow-sm cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            <span className="sr-only">Close</span>
          </button>
        </DialogHeader>

        <form id="settlement-form" onSubmit={handleSettleSubmit} className="flex-1 flex flex-col min-h-0">
          <div className="p-6 space-y-6 overflow-y-auto">
            <div className="space-y-2">
              <Label htmlFor="amount" className="font-semibold">Reconciliation Amount</Label>
              <Input
                id="amount" name="amount" type="number" step="0.01"
                value={settlementAmount}
                onChange={(e) => setSettlementAmount(e.target.value)}
                placeholder={Math.abs(currentBalance || 0).toString()}
                className="shadow-sm"
                required
              />
            </div>

            <div className="space-y-2">
              <Label className="font-semibold">Payment Method</Label>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'cash', label: 'Cash', icon: Wallet },
                  { id: 'bank', label: 'Bank', icon: Building2 },
                  { id: 'cheque', label: 'Cheque', icon: CreditCard },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={cn(
                      "flex items-center justify-center py-2.5 rounded-md border text-sm font-medium transition-colors gap-2",
                      paymentMethod === m.id
                        ? "bg-emerald-50 border-emerald-500 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
                        : "bg-background border-border text-muted-foreground hover:bg-muted/50"
                    )}
                  >
                    <m.icon className="h-4 w-4" />
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === "cheque" && (
              <div className="p-4 bg-muted/30 rounded-md border border-border space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-muted-foreground">Bank Name</Label>
                    <Input
                      value={chequeDetails.bank_name}
                      onChange={(e) => setChequeDetails({ ...chequeDetails, bank_name: e.target.value })}
                      placeholder="e.g. Commercial Bank"
                      className="shadow-sm"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-muted-foreground">Cheque Number</Label>
                    <Input
                      value={chequeDetails.cheque_number}
                      onChange={(e) => setChequeDetails({ ...chequeDetails, cheque_number: e.target.value })}
                      placeholder="Serial code"
                      className="shadow-sm"
                    />
                  </div>
                  <div className="col-span-2 space-y-2">
                    <Label className="text-xs font-semibold text-muted-foreground">Cheque Date</Label>
                    <Input
                      type="date"
                      value={chequeDetails.cheque_date}
                      onChange={(e) => setChequeDetails({ ...chequeDetails, cheque_date: e.target.value })}
                      className="shadow-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="flex items-center justify-between h-5">
                {isDataLoading ? (
                  <>
                    <div className="flex items-center gap-2 w-1/2">
                      <div className="h-4 w-4 bg-muted rounded animate-pulse" />
                      <div className="h-5 w-3/4 bg-muted max-w-[12rem] rounded animate-pulse" />
                    </div>
                    <div className="h-4 w-16 bg-muted rounded animate-pulse" />
                  </>
                ) : (
                  <>
                    <Label className="font-semibold flex items-center gap-2">
                      <ReceiptText className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      Specific Invoices (Optional)
                    </Label>
                    <span className="text-xs text-muted-foreground">{pendingOrders.length} Pending</span>
                  </>
                )}
              </div>
              
              <div className="border border-border rounded-lg bg-emerald-50/50 dark:bg-emerald-500/5 h-48 overflow-y-auto w-full flex flex-col p-1.5 gap-1.5 shadow-sm">
                {isDataLoading ? (
                  [1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-md border border-border/50 bg-background/50 animate-pulse shrink-0">
                      <div className="flex items-center gap-3">
                        <div className="h-4 w-4 bg-muted rounded" />
                        <div className="flex flex-col gap-1.5">
                          <div className="h-3.5 w-28 bg-muted rounded" />
                          <div className="h-2 w-16 bg-muted rounded" />
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1.5">
                        <div className="h-3.5 w-20 bg-muted rounded" />
                      </div>
                    </div>
                  ))
                ) : pendingOrders.length > 0 ? (
                  pendingOrders.map((order) => {
                    const payable = parseFloat(order.payable_amount || order.grand_total || 0);
                    const paid = parseFloat(order.paid_amount || 0);
                    const pendingBalance = payable - paid;
                    
                    return (
                      <label 
                        key={order.id} 
                        className={cn(
                          "flex items-center justify-between p-3 rounded-md border text-sm transition-colors cursor-pointer shrink-0",
                          selectedInvoices.has(order.id) 
                            ? "bg-emerald-100 border-emerald-300 dark:bg-emerald-500/20 dark:border-emerald-500/40" 
                            : "bg-background border-border hover:bg-muted/50"
                        )}
                      >
                        <div className="flex items-center gap-3">
                          <Checkbox 
                            checked={selectedInvoices.has(order.id)}
                            onCheckedChange={() => handleToggleInvoice(order.id, pendingBalance)}
                          />
                          <div className="flex flex-col">
                            <span className="font-semibold text-foreground">{order.invoice_number}</span>
                            <span className="text-[10px] text-muted-foreground uppercase">{formatDate(order.created_at)}</span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="font-bold tabular-nums text-foreground">{formatCurrency(pendingBalance)}</span>
                          {paid > 0 && (
                            <span className="text-[9px] text-muted-foreground uppercase">Partially Paid</span>
                          )}
                        </div>
                      </label>
                    );
                  })
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center gap-2 opacity-60">
                    <ReceiptText className="h-8 w-8 text-muted-foreground" />
                    <span className="text-sm font-medium text-muted-foreground">No pending invoices</span>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description" className="font-semibold">Description</Label>
              <Input
                id="description" name="description"
                placeholder="Enter transaction narrative..."
                className="shadow-sm"
              />
            </div>
          </div>

          <div className="px-6 py-4 border-t border-border bg-background shrink-0 flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="font-semibold shadow-sm"
            >
              <X className="mr-2 h-4 w-4" />
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={settleLoading}
              className="font-semibold shadow-sm min-w-[120px]"
            >
              {settleLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Save Settlement
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
