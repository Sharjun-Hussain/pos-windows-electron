"use client";

import { useEffect, useRef, useState } from "react";
import { 
  Bell, PackageSearch, AlertTriangle, AlertCircle, 
  CheckCircle2, Info, Navigation, ArrowDownToLine, Trash2
} from "lucide-react";
import useSWR from "swr";
import api from "@/lib/axios";
import { io } from "socket.io-client";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const fetcher = ([url, token]) => api.get(url, { 
  headers: { Authorization: `Bearer ${token}` }
}).then((res) => res.data);

export function NotificationDropdown({ session }) {
  const router = useRouter();
  const socketRef = useRef(null);

  // Fetch Unread Count
  const { data: countData, mutate: mutateCount } = useSWR(
    session?.accessToken ? ['/notifications/unread-count', session.accessToken] : null, 
    fetcher,
    { refreshInterval: 60000 }
  );

  // Fetch Recent Notifications
  const { data: listData, mutate: mutateList } = useSWR(
    session?.accessToken ? ['/notifications?limit=20', session.accessToken] : null, 
    fetcher
  );

  const unreadCount = countData?.count || 0;
  const notifications = listData?.data || [];

  // Real-time WebSocket connection
  useEffect(() => {
    if (session?.accessToken && session?.user?.organization_id) {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace("/api/v1", "") || "http://localhost:5000";
      const orgId = session.user.organization_id;
      const userBranches = session.user.branches || [];
      const isOrgAdmin = !userBranches || userBranches.length === 0;
      
      if (!socketRef.current) {
        socketRef.current = io(baseUrl, {
          transports: ['websocket'],
          reconnection: true
        });

        socketRef.current.on("connect", () => {
          if (isOrgAdmin) {
            socketRef.current.emit("join_org", orgId);
          } else {
            userBranches.forEach(branch => {
              const branchId = branch.id || branch;
              socketRef.current.emit("join_branch", { orgId, branchId });
            });
          }
        });

        socketRef.current.on("low_stock_alert", (payload) => {
          // Silently update inbox without intrusive toasts
          mutateCount();
          mutateList();
        });

        socketRef.current.on("grn_received", (payload) => {
          // Silently update inbox without intrusive toasts
          mutateCount();
          mutateList();
        });
      }
    }

    return () => {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
    };
  }, [session, router, mutateCount, mutateList]);

  const handleMarkAsRead = async (e, id, actionUrl) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      if (id) {
        await api.patch(`/notifications/${id}/read`, {}, {
          headers: { Authorization: `Bearer ${session?.accessToken}` }
        });
        mutateCount();
        mutateList();
      }
      if (actionUrl) {
        window.open(actionUrl, '_blank');
      }
    } catch (err) {
       console.error("Failed to mark notification as read", err);
    }
  };

  const handleMarkAllAsRead = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await api.patch(`/notifications/read-all`, {}, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      mutateCount();
      mutateList();
      toast.success("All notifications marked as read");
    } catch (err) {
      console.error("Failed to mark all as read", err);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/notifications/${id}`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` }
      });
      mutateCount();
      mutateList();
      toast.success("Notification deleted", {
        action: {
          label: 'Undo',
          onClick: async () => {
             try {
               await api.post(`/notifications/${id}/restore`, {}, {
                  headers: { Authorization: `Bearer ${session?.accessToken}` }
               });
               mutateCount();
               mutateList();
               toast.success("Notification restored");
             } catch (err) {
               toast.error("Failed to restore");
             }
          }
        }
      });
    } catch (err) {
      console.error("Failed to delete notification", err);
      toast.error("Failed to delete");
    }
  };

  const [dragState, setDragState] = useState({ id: null, startX: 0, currentX: 0 });

  const handlePointerDown = (e, id) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setDragState({ id, startX: e.clientX, currentX: e.clientX });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (dragState.id) {
      setDragState(prev => ({ ...prev, currentX: e.clientX }));
    }
  };

  const handlePointerUp = async (e, id) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
    if (!dragState.id) return;
    const diff = dragState.currentX - dragState.startX;
    
    setDragState({ id: null, startX: 0, currentX: 0 });

    if (diff < -60) {
      // Swiped far enough to left
      await handleDelete(id);
    }
  };

  const getIcon = (notif) => {
    if (notif.reference_type === 'GRN') return <ArrowDownToLine className="h-4 w-4 text-emerald-500" />;
    
    switch (notif.type) {
      case 'low_stock': return <PackageSearch className={cn("h-4 w-4", notif.severity === 'critical' ? 'text-red-500' : 'text-orange-500')} />;
      case 'expiry': return <AlertTriangle className={cn("h-4 w-4", notif.severity === 'critical' ? 'text-red-500' : 'text-orange-500')} />;
      case 'login_alert': return <AlertCircle className="h-4 w-4 text-violet-500" />;
      default: return <Info className="h-4 w-4 text-blue-500" />;
    }
  };

  const formatTimeCompact = (date) => {
    let str = formatDistanceToNow(new Date(date), { addSuffix: true });
    return str
      .replace('less than a minute', 'just now')
      .replace('minutes', 'min')
      .replace('minute', 'min')
      .replace('about ', '')
      .replace('hours', 'h')
      .replace('hour', 'h')
      .replace('days', 'd')
      .replace('day', 'd');
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button id="dashboard-notifications" variant="ghost" size="icon" className="relative text-muted-foreground hover:text-foreground shrink-0">
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <span className="absolute top-[2px] right-[2px] flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white border-2 border-background leading-none">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      
      <DropdownMenuContent align="end" className="w-[360px] p-0 shadow-lg rounded-xl border-border/80 overflow-hidden bg-background/95 backdrop-blur-xl">
        <DropdownMenuLabel className="p-2.5 px-3 bg-muted/40 border-b border-border/50 backdrop-blur-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-bold text-[13px] text-foreground/90">Inbox</span>
              {unreadCount > 0 && (
                <Badge variant="destructive" className="h-5 px-2 text-[10px] font-bold leading-none shadow-xs bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400 border border-red-200 dark:border-red-500/30">
                  {unreadCount > 99 ? '99+' : unreadCount} New
                </Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleMarkAllAsRead}
                className="h-7 text-[11px] font-medium text-muted-foreground hover:text-foreground"
              >
                <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                Mark all read
              </Button>
            )}
          </div>
        </DropdownMenuLabel>

        <div className="max-h-[380px] overflow-y-auto custom-scrollbar">
          {notifications.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center">
              <div className="h-14 w-14 rounded-full bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center mb-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-500 opacity-80" />
              </div>
              <p className="text-[13px] font-semibold text-foreground">You're all caught up!</p>
              <p className="text-[11px] text-muted-foreground mt-1 max-w-[180px]">No new notifications at this time.</p>
            </div>
          ) : (
            <div className="flex flex-col">
              {notifications.map((notif) => {
                const isDraggingThis = dragState.id === notif.id;
                const swipedDist = isDraggingThis ? Math.max(Math.min(dragState.currentX - dragState.startX, 0), -120) : 0;
                const willDelete = swipedDist < -60;

                return (
                 <div key={notif.id} className="relative overflow-hidden border-b border-border/30 bg-background group">
                    <div className="absolute right-0 top-0 h-full w-full bg-red-500 dark:bg-red-600 flex items-center justify-end pr-5 transition-opacity">
                      <Trash2 className={cn("text-white transition-all", willDelete ? "w-6 h-6 scale-110" : "w-4 h-4 opacity-70")} />
                    </div>
                <DropdownMenuItem 
                  onPointerDown={(e) => handlePointerDown(e, notif.id)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={(e) => handlePointerUp(e, notif.id)}
                  onPointerCancel={(e) => handlePointerUp(e, notif.id)}
                  className={cn(
                    "flex items-start gap-3 p-3 focus:bg-muted/80 rounded-none m-0 group/item cursor-grab active:cursor-grabbing",
                    !notif.is_read ? "bg-background hover:bg-muted" : "bg-background hover:bg-muted/50 opacity-80 hover:opacity-100",
                    !isDraggingThis && "transition-transform duration-200"
                  )}
                  style={{ 
                    transform: `translateX(${swipedDist}px)`,
                    touchAction: 'pan-y'
                  }}
                >
                  <div 
                    className="flex-1 flex gap-3 cursor-pointer min-w-0"
                    onClick={(e) => handleMarkAsRead(e, notif.id, notif.action_url)}
                  >
                    <div className={cn(
                      "flex items-center justify-center h-7 w-7 rounded-full shrink-0 border shadow-sm transition-transform",
                      !notif.is_read 
                        ? "bg-background border-border/80 scale-100" 
                        : "bg-muted border-transparent scale-95 opacity-70"
                    )}>
                      {getIcon(notif)}
                    </div>
                    
                    <div className="flex flex-col flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-0.5">
                        <span className={cn(
                          "text-[13px] tracking-tight truncate",
                          !notif.is_read ? "font-bold text-foreground" : "font-semibold text-foreground/80"
                        )}>
                          {notif.title}
                        </span>
                        <span className="text-[9px] text-muted-foreground/80 font-medium shrink-0 whitespace-nowrap">
                          {formatTimeCompact(notif.created_at)}
                        </span>
                      </div>
                      
                      <span className={cn(
                        "text-[11px] leading-snug line-clamp-2",
                        !notif.is_read ? "text-muted-foreground font-medium" : "text-muted-foreground/60 font-normal"
                      )}>
                        {notif.body}
                      </span>
                    </div>
                  </div>

                  {/* Right Actions Column */}
                  {!notif.is_read ? (
                    <div className="flex flex-col items-center justify-center shrink-0 self-center">
                      <button
                        onClick={(e) => handleMarkAsRead(e, notif.id)} // Specific click handles mark-read without routing
                        className="text-muted-foreground/50 hover:text-emerald-500 transition-colors p-1 rounded-full opacity-0 group-hover/item:opacity-100 absolute right-4 focus:opacity-100"
                        title="Mark as read"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)] group-hover/item:opacity-0 transition-opacity"></div>
                    </div>
                  ) : null}
                </DropdownMenuItem>
                </div>
              )})}
            </div>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
