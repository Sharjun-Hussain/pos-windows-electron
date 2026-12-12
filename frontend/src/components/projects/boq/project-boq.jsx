"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/general/data-table";
import { 
  Plus, Edit, Trash2, Save, X, Boxes
} from "lucide-react";
import { toast } from "sonner";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export function ProjectBOQ({ projectId, projectPhases = [] }) {
  const { data: session } = useSession();
  const { formatCurrency } = useAppSettings();
  
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newItem, setNewItem] = useState({
    product_id: '',
    phase_id: '',
    estimated_qty: '',
    unit_price: ''
  });

  const fetchData = React.useCallback(async () => {
    if (!session?.accessToken) return;
    setLoading(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects/${projectId}/boq`, {
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });
      const result = await res.json();
      if (Array.isArray(result)) {
         setData(result);
      } else if (result.status === 'success') {
         setData(result.data || []);
      }
    } catch (err) {
      toast.error("Failed to load BOQ");
    } finally {
      setLoading(false);
    }
  }, [projectId, session]);

  const fetchProducts = React.useCallback(async () => {
    if (!session?.accessToken) return;
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/products?size=5000`, {
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });
      const result = await res.json();
      const pList = Array.isArray(result.data) ? result.data : (result.data?.data || []);
      setProducts(pList);
    } catch (err) {
      console.error(err);
    }
  }, [session]);

  useEffect(() => {
    fetchData();
    fetchProducts();
  }, [fetchData, fetchProducts]);

  const handleCreate = async () => {
    if (!newItem.product_id || !newItem.estimated_qty || !newItem.unit_price) {
      return toast.error("Please fill all required fields");
    }
    
    try {
       const estQty = parseFloat(newItem.estimated_qty);
       const unitPrice = parseFloat(newItem.unit_price);
       
       const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects/${projectId}/boq`, {
         method: 'POST',
         headers: { 
           Authorization: `Bearer ${session.accessToken}`,
           'Content-Type': 'application/json'
         },
         body: JSON.stringify({
           product_id: newItem.product_id,
           phase_id: newItem.phase_id || null,
           estimated_qty: estQty,
           unit_price: unitPrice,
           estimated_cost: estQty * unitPrice
         })
       });
       
       const result = await res.json();
       if (res.ok) {
         toast.success("BOQ Item added");
         setIsAddOpen(false);
         setNewItem({ product_id: '', phase_id: '', estimated_qty: '', unit_price: '' });
         fetchData();
       } else {
         toast.error(result.message || "Failed to add item");
       }
    } catch (err) {
       toast.error("Error creating item");
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to remove this BOQ item?')) return;
    
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_BASE_URL}/projects/${projectId}/boq/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.accessToken}` }
      });
      if (res.ok) {
        toast.success("Item removed");
        fetchData();
      } else {
        toast.error("Failed to delete item");
      }
    } catch (err) {
      toast.error("Error deleting item");
    }
  };

  const columns = useMemo(() => [
    {
      accessorKey: "product",
      header: "Material / Resource",
      cell: ({ row }) => (
        <div className="font-semibold text-foreground flex items-center gap-2 py-1">
          <div className="p-1.5 rounded-lg bg-muted text-muted-foreground"><Boxes className="w-4 h-4" /></div>
          {row.original.material?.name || "Unknown Product"}
        </div>
      )
    },
    {
      accessorKey: "phase_id",
      header: "Project Phase",
      cell: ({ row }) => {
         const phase = projectPhases.find(p => p.id === row.getValue("phase_id"));
         return phase ? <Badge variant="outline">{phase.name}</Badge> : <span className="text-muted-foreground text-xs">-</span>;
      }
    },
    {
      accessorKey: "estimated_qty",
      header: "Est. Qty",
      cell: ({ row }) => <span className="font-medium">{parseFloat(row.getValue("estimated_qty") || 0)}</span>
    },
    {
      accessorKey: "unit_price",
      header: "Unit Price",
      cell: ({ row }) => <span className="text-muted-foreground">{formatCurrency(row.getValue("unit_price") || 0)}</span>
    },
    {
      accessorKey: "estimated_cost",
      header: "Est. Cost",
      cell: ({ row }) => <span className="font-bold text-emerald-600">{formatCurrency(row.getValue("estimated_cost") || 0)}</span>
    },
    {
      accessorKey: "actual_qty",
      header: "Actual Qty",
      cell: ({ row }) => {
        const est = parseFloat(row.getValue('estimated_qty') || 0);
        const act = parseFloat(row.getValue('actual_qty') || 0);
        return (
          <div className="flex flex-col gap-1">
            <span className={act > est ? "text-rose-600 font-bold" : "text-emerald-600 font-bold"}>{act}</span>
          </div>
        );
      }
    },
    {
      id: "actions",
      cell: ({ row }) => (
        <div className="flex justify-end pr-4">
          <Button variant="ghost" size="icon" onClick={() => handleDelete(row.original.id)} className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50">
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )
    }
  ], [projectPhases, formatCurrency]);

  return (
    <div className="space-y-6">
      
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-bold flex items-center gap-2">
            <Boxes className="w-5 h-5 text-emerald-600" /> Bill of Quantities (BOQ)
          </h3>
          <p className="text-xs font-medium text-muted-foreground mt-0.5">Track estimated resource requirements against actuals.</p>
        </div>
        
        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm rounded-xl px-4 py-2">
              <Plus className="w-4 h-4 mr-2" /> Add Resource
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px] rounded-2xl">
            <DialogHeader>
              <DialogTitle>Add BOQ Item</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Required Material / Product</Label>
                <Select value={newItem.product_id} onValueChange={(val) => {
                  const prod = products.find(p => p.id === val);
                  setNewItem({ ...newItem, product_id: val, unit_price: prod?.purchase_price || prod?.price || '' });
                }}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="Select Product" /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {products.map(p => (
                      <SelectItem key={p.id} value={p.id}>{p.name} ({p.sku})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>Target Phase (Optional)</Label>
                <Select value={newItem.phase_id} onValueChange={(val) => setNewItem({ ...newItem, phase_id: val })}>
                  <SelectTrigger className="rounded-xl"><SelectValue placeholder="No Phase Associated" /></SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="">None</SelectItem>
                    {projectPhases.map(p => (
                      <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Estimated Qty</Label>
                  <Input type="number" min="0.01" step="0.01" className="rounded-xl" value={newItem.estimated_qty} onChange={e => setNewItem({...newItem, estimated_qty: e.target.value})} />
                </div>
                <div className="space-y-2">
                  <Label>Unit Cost</Label>
                  <Input type="number" min="0" step="0.01" className="rounded-xl" value={newItem.unit_price} onChange={e => setNewItem({...newItem, unit_price: e.target.value})} />
                </div>
              </div>
              
              <div className="bg-muted/50 p-3 rounded-xl flex items-center justify-between border border-border">
                 <span className="text-sm font-semibold text-muted-foreground">Estimated Liability</span>
                 <span className="text-lg font-black text-emerald-600">
                    {formatCurrency((parseFloat(newItem.estimated_qty || 0) * parseFloat(newItem.unit_price || 0)).toFixed(2))}
                 </span>
              </div>
              
              <Button onClick={handleCreate} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-11">
                Save Resource Item
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="bg-card border border-border rounded-3xl shadow-xs overflow-hidden">
        <DataTable
           columns={columns}
           data={data}
           isLoading={loading}
           searchKey="product.name"
           pagination={true}
        />
      </div>

    </div>
  );
}
