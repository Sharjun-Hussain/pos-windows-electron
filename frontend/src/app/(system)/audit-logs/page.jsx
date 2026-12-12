'use client';
import { PageHeader } from '@/components/general/page-header';

import { useState, useEffect, useMemo } from 'react';
import { useSession } from 'next-auth/react';
import axios from 'axios';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Search, Calendar as CalendarIcon, Download, Eye, Filter, Activity, RotateCcw, FileDown, Copy, ShieldCheck } from 'lucide-react';
import { ResourceManagementLayout } from "@/components/general/resource-management-layout";
import { format } from "@/lib/date-utils";
import { toast } from 'sonner';
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/status-badge";

export default function AuditLogsPage() {
  const { data: session } = useSession();
  // Master users (master organization or Super Admin role) keep the global
  // cross-org view. Every other organization sees ONLY its own audit history.
  const isMasterView = session?.user?.organization?.is_master === true ||
    (Array.isArray(session?.user?.roles) && session.user.roles.some((r) => r?.name === 'Super Admin'));
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedLog, setSelectedLog] = useState(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [organizations, setOrganizations] = useState([]);
  
  // Filters
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [orgFilter, setOrgFilter] = useState('all');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [dateRange, setDateRange] = useState({ from: null, to: null });
  
  // Keep standard entities handy
  const SYSTEM_MODULES = [
    'User', 'Organization', 'Branch', 'Product', 'Category', 
    'Supplier', 'Customer', 'Sale', 'Purchase', 'Stock', 'Settings'
  ];
  
  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Tamper-evidence chain verification state
  const [chainStatus, setChainStatus] = useState(null);
  const [verifying, setVerifying] = useState(false);

  const verifyChain = async () => {
    try {
      setVerifying(true);
      setChainStatus(null);
      const params = {};
      if (isMasterView && orgFilter !== 'all') params.organization_id = orgFilter;
      const res = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/audit-logs/verify`,
        { headers: { Authorization: `Bearer ${session.accessToken}` }, params }
      );
      if (res.data?.status === 'success') {
        setChainStatus(res.data.data);
        if (res.data.data?.ok) {
          toast.success(`Integrity intact — ${res.data.data.checked} events verified${res.data.data.legacySkipped ? ` (${res.data.data.legacySkipped} legacy)` : ''}`);
        } else {
          toast.error(res.data.data?.message || 'Integrity check failed');
        }
      } else {
        toast.error(res.data?.message || 'Verification failed');
      }
    } catch (error) {
      console.error('Chain verification failed:', error);
      toast.error('Verification failed');
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    const fetchOrgs = async () => {
      try {
        const res = await axios.get(`${process.env.NEXT_PUBLIC_API_BASE_URL}/organizations`, {
          headers: { Authorization: `Bearer ${session.accessToken}` }
        });
        if (res.data?.status === 'success') {
          setOrganizations(Array.isArray(res.data.data) ? res.data.data : []);
        }
      } catch (err) {
        console.error("Failed to load orgs", err);
      }
    };
    
    if (session) {
      if (isMasterView) {
         fetchOrgs();
      }
      fetchAuditLogs();
    }
  }, [session, isMasterView, page, actionFilter, statusFilter, orgFilter, moduleFilter, dateRange]);

  const fetchAuditLogs = async () => {
    try {
      setLoading(true);
      const params = {
        page,
        size: 20,
        // Master-only: cross-org view. Org users omit it and the backend
        // forces their own organization_id regardless.
        ...(isMasterView && { all_orgs: 'true' }),
        ...(isMasterView && orgFilter !== 'all' && { organization_id: orgFilter }),
        ...(search && { search }),
        ...(actionFilter !== 'all' && { action: actionFilter }),
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(moduleFilter !== 'all' && { entity_type: moduleFilter }),
        ...(dateRange.from && { start_date: format(dateRange.from, 'yyyy-MM-dd') }),
        ...(dateRange.to && { end_date: format(dateRange.to, 'yyyy-MM-dd') })
      };

      const response = await axios.get(
        `${process.env.NEXT_PUBLIC_API_BASE_URL}/audit-logs`,
        {
          headers: { Authorization: `Bearer ${session.accessToken}` },
          params
        }
      );

      const result = response.data;
      if (result.status === 'success') {
        setLogs(Array.isArray(result.data) ? result.data : (result.data?.data || []));
        // Prefer last_page directly from response or nested in data
        const lastPage = result.last_page || result.data?.last_page || 1;
        setTotalPages(lastPage);
      } else {
        toast.error(result.message || 'Failed to fetch audit logs');
      }
    } catch (error) {
      console.error('Error fetching audit logs:', error);
      toast.error('Failed to fetch audit logs');
    } finally {
      setLoading(false);
    }
  };

  const viewDetails = (log) => {
    setSelectedLog(log);
    setDetailsOpen(true);
  };

  const exportData = useMemo(() => {
    if (logs.length === 0) return [];
    return logs.map(log => ({
      Timestamp: format(new Date(log.created_at), 'yyyy-MM-dd HH:mm:ss'),
      User: log.user?.name || 'System',
      Email: log.user?.email || 'N/A',
      Action: log.action,
      Entity: log.entity_type || 'N/A',
      Description: log.description,
      Status: log.status,
      "IP Address": log.ip_address || 'N/A'
    }));
  }, [logs]);

  const getActionBadge = (action) => {
    const colors = {
      CREATE: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/30',
      UPDATE: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30',
      DELETE: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-400 dark:border-rose-500/30',
      LOGIN: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-400 dark:border-indigo-500/30',
      LOGOUT: 'bg-gray-50 text-gray-700 border-gray-200 dark:bg-gray-500/20 dark:text-gray-300 dark:border-gray-500/30',
      READ: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-500/20 dark:text-cyan-400 dark:border-cyan-500/30'
    };
    
    return (
      <Badge variant="outline" className={cn("text-[10px] font-medium px-2.5 py-0.5 rounded-md shadow-none capitalize", colors[action] || 'bg-gray-50 text-gray-700 border-gray-200')}>
        {action?.toLowerCase()}
      </Badge>
    );
  };

  const getStatusBadge = (status) => {
    return status === 'success' ? (
      <Badge variant="outline" className="text-[10px] font-medium px-2.5 py-0.5 rounded-md shadow-none capitalize bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/30">Success</Badge>
    ) : (
      <Badge variant="outline" className="text-[10px] font-medium px-2.5 py-0.5 rounded-md shadow-none capitalize bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-400 dark:border-rose-500/30">Failure</Badge>
    );
  };

  const handlePaginationChange = (updater) => {
    const nextState = typeof updater === 'function' 
        ? updater({ pageIndex: page - 1, pageSize: 20 }) 
        : updater;
    setPage(nextState.pageIndex + 1);
  };

  const columns = [
    {
      header: "Time",
      accessorKey: "created_at",
      cell: ({ row }) => {
        const date = new Date(row.original.created_at);
        return (
          <div className="flex flex-col">
            <span className="text-sm font-medium text-foreground">{format(date, 'dd MMM yyyy')}</span>
            <span className="text-xs text-muted-foreground mt-0.5">{format(date, 'HH:mm:ss')}</span>
          </div>
        );
      }
    },
    {
      header: "Actor",
      accessorKey: "user.name",
      cell: ({ row }) => (
        <div className="flex flex-col font-sans">
          <span className="text-sm font-medium text-foreground truncate max-w-[150px]">{row.original.user?.name || 'System'}</span>
          <span className="text-xs text-muted-foreground truncate max-w-[150px]">{row.original.user?.email || '—'}</span>
        </div>
      )
    },
    {
      header: "Organization",
      accessorKey: "organization",
      cell: ({ row }) => {
        const orgName = row.original.organization?.name;
        if (!orgName) return <span className="text-muted-foreground">-</span>;
        return (
          <Badge variant="outline" className="text-[10px] w-fit font-medium bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30 px-2.5 py-0.5 rounded-md shadow-none capitalize">
            {orgName}
          </Badge>
        );
      }
    },
    {
      header: "Action",
      accessorKey: "action",
      cell: ({ row }) => getActionBadge(row.original.action)
    },
    {
      header: "Resource",
      accessorKey: "entity_type",
      cell: ({ row }) => {
        if (!row.original.entity_type) return <span className="text-muted-foreground">-</span>;
        
        return (
          <div className="flex flex-col font-sans">
            <Badge variant="outline" className="text-[10px] w-fit font-medium px-2.5 py-0.5 rounded-md shadow-none capitalize bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30">
              {row.original.entity_type.toLowerCase()}
            </Badge>
            {row.original.entity_id && (
              <span className="text-[10px] font-mono text-muted-foreground opacity-60 mt-1">{row.original.entity_id.substring(0, 12)}</span>
            )}
          </div>
        );
      }
    },
    {
      header: "Status",
      accessorKey: "status",
      cell: ({ row }) => getStatusBadge(row.original.status)
    },
    {
      header: "IP Address",
      accessorKey: "ip_address",
      cell: ({ row }) => {
        const ip = row.original.ip_address || '0.0.0.0';
        return (
          <div className="flex items-center gap-2">
            <code className="text-[11px] font-medium text-blue-600 bg-blue-50 dark:bg-blue-500/20 dark:text-blue-400 px-2 py-0.5 rounded-md border border-blue-100 dark:border-blue-500/30">
              {ip}
            </code>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-6 w-6 text-muted-foreground hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-500/20 transition-all outline-none"
              onClick={() => {
                navigator.clipboard.writeText(ip);
                toast.success("IP address copied");
              }}
            >
              <Copy className="h-3 w-3" />
            </Button>
          </div>
        )
      }
    },
    {
      id: "actions",
      header: () => <div className="text-right">Details</div>,
      cell: ({ row }) => (
        <div className="text-right">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-muted-foreground/40 hover:text-emerald-600 hover:bg-emerald-50 transition-all outline-none"
            onClick={() => viewDetails(row.original)}
          >
            <Eye className="h-4 w-4" />
          </Button>
        </div>
      )
    }
  ];

  // Per-organization view: every row belongs to the viewer's own org,
  // so the Organization column is redundant — hide it for non-masters.
  const visibleColumns = isMasterView ? columns : columns.filter((c) => c.header !== 'Organization');

  return (
    <div className="relative min-h-screen w-full bg-background font-sans">
      <ResourceManagementLayout
        data={logs}
        columns={visibleColumns}
        isLoading={loading}
        headerTitle={
            <PageHeader title="Audit Log" icon={Activity} />
        }
        extraActions={
          <>
            {chainStatus && (
              <Badge variant="outline" className={cn("h-9 px-3 font-bold text-xs gap-1.5 rounded-md shadow-none", chainStatus.ok ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/30" : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-400 dark:border-rose-500/30")}>
                <ShieldCheck className="h-3.5 w-3.5" />
                {chainStatus.ok ? `Chain OK • ${chainStatus.checked}` : 'Chain Broken'}
              </Badge>
            )}
            <Button
              onClick={verifyChain}
              variant="outline"
              className="h-9 px-4 font-semibold shadow-sm text-xs gap-2"
              disabled={verifying}
            >
              <ShieldCheck className={cn("h-4 w-4", verifying && "animate-pulse")} />
              {verifying ? 'Verifying…' : 'Verify Integrity'}
            </Button>
            <Button
              onClick={fetchAuditLogs}
              variant="outline"
              className="h-9 px-4 font-semibold shadow-sm text-xs gap-2"
              disabled={loading}
            >
              <RotateCcw className={cn("h-4 w-4", loading && "animate-spin")} /> Refresh
            </Button>
          </>
        }
        exportData={exportData}
        exportFileName="Audit_Logs"
        searchColumn="description_logic" // This is a dummy for search bar usage
        searchPlaceholder="Search descriptions..."
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        filterComponents={() => (
          <div className={cn("grid grid-cols-1 gap-4 w-full", organizations.length > 0 ? "md:grid-cols-2 lg:grid-cols-5" : "md:grid-cols-2 lg:grid-cols-4")}>
            {/* Organization Filter */}
            {organizations.length > 0 && (
              <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Organization</label>
                  <Select value={orgFilter} onValueChange={(val) => { setOrgFilter(val); setPage(1); }}>
                      <SelectTrigger className="h-10 rounded-lg border-border bg-background font-medium text-sm focus:ring-emerald-500 transition-all">
                          <SelectValue placeholder="Organization" />
                      </SelectTrigger>
                      <SelectContent>
                          <SelectItem value="all">All Organizations</SelectItem>
                          {organizations.map(org => (
                              <SelectItem key={org.id} value={String(org.id)}>{org.name}</SelectItem>
                          ))}
                      </SelectContent>
                  </Select>
              </div>
            )}

            {/* Action Filter */}
            <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Action</label>
                <Select value={actionFilter} onValueChange={(val) => { setActionFilter(val); setPage(1); }}>
                    <SelectTrigger className="h-10 rounded-lg border-border bg-background font-medium text-sm focus:ring-emerald-500 transition-all">
                        <SelectValue placeholder="Action" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All actions</SelectItem>
                        <SelectItem value="CREATE">Create</SelectItem>
                        <SelectItem value="UPDATE">Update</SelectItem>
                        <SelectItem value="DELETE">Delete</SelectItem>
                        <SelectItem value="LOGIN">Login</SelectItem>
                        <SelectItem value="LOGOUT">Logout</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {/* Module Filter */}
            <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Resource</label>
                <Select value={moduleFilter} onValueChange={(val) => { setModuleFilter(val); setPage(1); }}>
                    <SelectTrigger className="h-10 rounded-lg border-border bg-background font-medium text-sm focus:ring-emerald-500 transition-all">
                        <SelectValue placeholder="Module" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All resources</SelectItem>
                        {SYSTEM_MODULES.map(mod => (
                            <SelectItem key={mod} value={mod}>{mod}</SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>

            {/* Status Filter */}
            <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Status</label>
                <Select value={statusFilter} onValueChange={(val) => { setStatusFilter(val); setPage(1); }}>
                    <SelectTrigger className="h-10 rounded-lg border-border bg-background font-medium text-sm focus:ring-emerald-500 transition-all">
                        <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">All statuses</SelectItem>
                        <SelectItem value="success">Success</SelectItem>
                        <SelectItem value="failure">Failure</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {/* Date Range */}
            <div className="space-y-1.5">
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground ml-1">Date range</label>
                <Popover>
                    <PopoverTrigger asChild>
                        <Button 
                            variant="outline" 
                            className="h-10 w-full justify-start text-left font-normal border-border bg-background rounded-lg hover:bg-muted/30 transition-all shadow-sm"
                        >
                            <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                            {dateRange.from ? (
                                dateRange.to ? (
                                    <>
                                        {format(dateRange.from, 'dd MMM')} - {format(dateRange.to, 'dd MMM')}
                                    </>
                                ) : (
                                    format(dateRange.from, 'dd MMM yyyy')
                                )
                            ) : (
                                <span className="text-muted-foreground">Pick a date range</span>
                            )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0 rounded-md border-border shadow-lg" align="start">
                        <Calendar
                            mode="range"
                            selected={dateRange}
                            onSelect={(val) => { setDateRange(val); setPage(1); }}
                            numberOfMonths={2}
                            className="p-4"
                        />
                    </PopoverContent>
                </Popover>
            </div>
          </div>
        )}
        onClearFilters={() => {
            setSearch('');
            setActionFilter('all');
            setStatusFilter('all');
            setOrgFilter('all');
            setModuleFilter('all');
            setDateRange({ from: null, to: null });
            setPage(1);
        }}
        pageCount={totalPages}
        paginationState={{ pageIndex: page - 1, pageSize: 20 }}
        onPaginationChange={handlePaginationChange}
        enablePagination={true}
        enableBulkActions={false}
      />

      {/* --- DETAILS DIALOG --- */}
      <Dialog open={detailsOpen} onOpenChange={setDetailsOpen}>
        <DialogContent className="max-w-7xl min-w-[95vw] max-h-[90vh] overflow-y-auto rounded-xl border-border shadow-2xl p-0 font-sans">
          <DialogHeader className="p-8 border-b border-border bg-muted/20">
            <div className="flex items-center gap-4">
              <div className="p-2 bg-emerald-100 dark:bg-emerald-500/20 rounded-md">
                <Activity className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <DialogTitle className="text-xl font-medium text-foreground">Event details</DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-1">
                  Event ID: <span className="text-emerald-600 font-mono font-medium">{selectedLog?.id}</span>
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          
          {selectedLog && (
            <div className="p-10 space-y-12">
              {/* Key event fields */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">Timestamp</label>
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-foreground">{format(new Date(selectedLog.created_at), 'PPpp')}</span>
                    <span className="text-xs text-muted-foreground mt-0.5">Date & time</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">Actor</label>
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-full bg-muted border border-border flex items-center justify-center text-sm font-medium text-muted-foreground">
                      {(selectedLog.user?.name || 'S')[0]}
                    </div>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-foreground">{selectedLog.user?.name || 'System'}</span>
                      <span className="text-xs text-muted-foreground truncate max-w-[150px]">{selectedLog.user?.email || '—'}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-muted-foreground">Source</label>
                  <div className="flex items-start gap-2">
                    <div className="flex flex-col">
                      <code className="text-sm font-medium text-blue-600 dark:text-blue-400 font-mono">{selectedLog.ip_address || '0.0.0.0'}</code>
                      <span className="text-xs text-muted-foreground truncate max-w-[200px]" title={selectedLog.user_agent}>
                          {selectedLog.user_agent || 'Unknown Client'}
                      </span>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-6 w-6 mt-0.5 text-muted-foreground hover:text-blue-600 bg-muted/50 rounded-md"
                      onClick={() => {
                        navigator.clipboard.writeText(selectedLog.ip_address || '0.0.0.0');
                        toast.success("IP address copied");
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                    <label className="text-xs text-muted-foreground">Action</label>
                    <div className="mt-1">{getActionBadge(selectedLog.action)}</div>
                </div>

                <div className="space-y-1.5">
                    <label className="text-xs text-muted-foreground">Status</label>
                    <div className="mt-1">{getStatusBadge(selectedLog.status)}</div>
                </div>

                <div className="space-y-1.5">
                    <label className="text-xs text-muted-foreground">Resource</label>
                    <div className="flex flex-col items-start gap-1">
                      {selectedLog.entity_type ? (
                        <>
                          <Badge variant="outline" className="text-xs font-medium bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30 shadow-none px-2.5 py-0.5 rounded-md capitalize">
                            {selectedLog.entity_type.toLowerCase()}
                          </Badge>
                          {selectedLog.entity_id && <span className="text-xs font-mono font-medium text-muted-foreground truncate max-w-[200px] mt-1">{selectedLog.entity_id}</span>}
                        </>
                      ) : (
                        <span className="text-sm text-muted-foreground">-</span>
                      )}
                    </div>
                </div>
              </div>

              {/* Activity Summary */}
              <div className="p-6 rounded-xl bg-muted/30 border border-border space-y-2">
                <label className="text-xs text-emerald-600 font-medium">Description</label>
                <p className="text-[15px] text-foreground leading-relaxed">
                  "{selectedLog.description}"
                </p>
              </div>

              {/* Data Changes */}
              {(selectedLog.old_values || selectedLog.new_values) && (
                <div className="space-y-6 pt-6 border-t border-border">
                  <div className="flex items-center gap-3">
                    <div className="h-1.5 w-1.5 bg-emerald-600 rounded-full" />
                    <h4 className="text-sm font-medium text-foreground">Changes</h4>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-3">
                      <label className="text-xs text-muted-foreground ml-1 flex items-center gap-2">
                          <RotateCcw className="w-3.5 h-3.5" /> Before
                      </label>
                      <pre className="p-5 bg-muted/30 rounded-xl text-[13px] text-muted-foreground overflow-x-auto border border-border scrollbar-thin">
                        {selectedLog.old_values ? JSON.stringify(selectedLog.old_values, null, 2) : "// No previous state"}
                      </pre>
                    </div>

                    <div className="space-y-3">
                      <label className="text-xs text-emerald-600 dark:text-emerald-400 ml-1 flex items-center gap-2">
                          <Activity className="w-3.5 h-3.5" /> After
                      </label>
                      <pre className="p-5 bg-emerald-50/30 dark:bg-emerald-500/10 rounded-xl text-[13px] font-medium text-emerald-700 dark:text-emerald-400 overflow-x-auto border border-emerald-500/20 dark:border-emerald-500/30 scrollbar-thin">
                        {selectedLog.new_values ? JSON.stringify(selectedLog.new_values, null, 2) : "// No new state"}
                      </pre>
                    </div>
                  </div>
                </div>
              )}

              {/* Error Stack */}
              {selectedLog.error_message && (
                <div className="space-y-4 pt-6 border-t border-red-100/30 dark:border-red-900/30">
                  <div className="flex items-center gap-3">
                    <div className="h-1.5 w-1.5 bg-red-500 rounded-full" />
                    <h4 className="text-sm font-medium text-red-600 dark:text-red-400">Error</h4>
                  </div>
                  <pre className="p-5 bg-red-50/30 dark:bg-red-500/10 text-red-700/80 dark:text-red-400 rounded-2xl text-[13px] font-mono border border-red-100/50 dark:border-red-500/30 overflow-x-auto scrollbar-thin">
                    {selectedLog.error_message}
                  </pre>
                </div>
              )}

              {/* Chain Integrity */}
              <div className="space-y-4 pt-6 border-t border-border/30">
                <div className="flex items-center gap-3">
                  <div className="h-1.5 w-1.5 bg-emerald-600 rounded-full" />
                  <h4 className="text-sm font-medium text-foreground">Integrity</h4>
                </div>
                {selectedLog.event_hash ? (
                  <div className="space-y-2 font-mono text-[11px]">
                    <div className="flex gap-2 items-start">
                      <span className="text-muted-foreground w-14 shrink-0 pt-0.5">EVENT</span>
                      <code className="text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-1 rounded-md border border-emerald-100 dark:border-emerald-500/20 break-all">{selectedLog.event_hash}</code>
                    </div>
                    <div className="flex gap-2 items-start">
                      <span className="text-muted-foreground w-14 shrink-0 pt-0.5">PREV</span>
                      <code className="text-muted-foreground bg-muted/40 px-2 py-1 rounded-md border border-border break-all">{selectedLog.prev_hash || 'GENESIS'}</code>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Legacy event recorded before hash-chaining was enabled — anchored into the chain by later events.</p>
                )}
              </div>

              {/* Infrastructure Metadata */}
              {selectedLog.metadata && (
                <div className="space-y-4 pt-6 border-t border-border/30">
                    <div className="flex items-center gap-3">
                        <div className="h-1.5 w-1.5 bg-muted-foreground/40 rounded-full" />
                        <h4 className="text-sm font-medium text-muted-foreground/60">Metadata</h4>
                    </div>
                    <pre className="p-5 bg-muted/5 rounded-2xl text-[13px] text-muted-foreground/60 overflow-x-auto border border-border/20 scrollbar-thin">
                        {JSON.stringify(selectedLog.metadata, null, 2)}
                    </pre>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
