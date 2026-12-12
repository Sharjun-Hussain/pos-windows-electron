"use client";

import React, { useEffect, useState } from "react";
import { usePermission } from "@/hooks/use-permission";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Clock, Hammer, ShieldAlert, Timer } from "lucide-react";
import Image from "next/image";
import { useSession } from "next-auth/react";

export function MaintenanceOverlay() {
    const { data: session } = useSession();
    const { hasRole, isLoaded } = usePermission();
    const [config, setConfig] = useState(null);
    const [isOpen, setIsOpen] = useState(false);
    const [isDismissed, setIsDismissed] = useState(false);

    // Fetch config on mount and then every 60 seconds.
    // CRITICAL: We use XMLHttpRequest instead of window.fetch() because providers.js
    // monkey-patches window.fetch and triggers signOut() on any 401/403 response.
    // XHR completely bypasses that interceptor, so a hiccup here never logs the user out.
    useEffect(() => {
        const fetchConfig = () => {
            try {
                const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:5000/api/v1";
                const url = `${baseUrl}/system-maintenance/status`;

                const xhr = new XMLHttpRequest();
                xhr.open("GET", url, true);
                if (session?.accessToken) {
                    xhr.setRequestHeader("Authorization", `Bearer ${session.accessToken}`);
                }
                xhr.timeout = 8000; // 8 second timeout
                xhr.onload = () => {
                    try {
                        if (xhr.status === 200) {
                            const data = JSON.parse(xhr.responseText);
                            setConfig(data.data || null);
                        }
                        // Any non-200 is silently ignored — never triggers logout
                    } catch (e) {
                        // JSON parse error — silently ignore
                    }
                };
                xhr.onerror = () => { /* Network error — silently ignore */ };
                xhr.ontimeout = () => { /* Timeout — silently ignore */ };
                xhr.send();
            } catch (err) {
                // Any synchronous error — silently ignore
            }
        };

        fetchConfig();
        const interval = setInterval(fetchConfig, 60000); // Poll every 60s
        return () => clearInterval(interval);
    }, [session]);

    useEffect(() => {
        if (!config || !config.enabled) {
            setIsOpen(false);
            return;
        }

        if (config.enabled && !isDismissed) {
            if (config.is_maintenance_time || config.enable_before_alert) {
                setIsOpen(true);
            }
        }
    }, [config, isDismissed]);

    const [email, setEmail] = useState("");
    const [notifySuccess, setNotifySuccess] = useState(false);

    if (!config || !config.enabled || !isOpen || !isLoaded) {
        return null;
    }

    const isSuperAdmin = hasRole("Super Admin");
    const isMaintenanceTime = config.is_maintenance_time === true;
    const canDismiss = isSuperAdmin || !isMaintenanceTime;

    const handleDismiss = () => {
        if (canDismiss) {
            setIsOpen(false);
            setIsDismissed(true);
        }
    };

    const handleNotifyMe = async () => {
        if (!email.trim() || !email.includes('@')) return;
        
        try {
            // Send email to backend without interceptors using XMLHttpRequest to avoid auth popups
            const xhr = new XMLHttpRequest();
            const baseUrl = typeof window !== 'undefined' ? (window.location.origin.includes('localhost') ? 'http://localhost:5000/api/v1' : '/api/v1') : '';
            const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || baseUrl;
            
            xhr.open("POST", `${apiUrl}/system-maintenance/notify-me`, true);
            xhr.setRequestHeader('Content-Type', 'application/json');
            xhr.send(JSON.stringify({ email }));
        } catch (error) {
            console.error("Failed to register for notifications");
        }
        
        setNotifySuccess(true);
    };

    // Calculate countdown target based on mode
    const targetDate = isMaintenanceTime && config.end_time 
        ? new Date(config.end_time) 
        : (config.start_time ? new Date(config.start_time) : null);

    let dateUTC = 'TBD';
    let timeRangeUTC = 'TBD';
    let dateSLT = 'TBD';
    let timeRangeSLT = 'TBD';

    if (!isMaintenanceTime) {
        if (config.start_time) {
            let startDateUTC = new Date(config.start_time).toLocaleDateString('en-US', { timeZone: 'UTC', dateStyle: 'medium' });
            let startDateSLT = new Date(config.start_time).toLocaleDateString('en-US', { timeZone: 'Asia/Colombo', dateStyle: 'medium' });

            const startUTCStr = new Date(config.start_time).toLocaleTimeString('en-US', { timeZone: 'UTC', timeStyle: 'short' });
            const startSLTStr = new Date(config.start_time).toLocaleTimeString('en-US', { timeZone: 'Asia/Colombo', timeStyle: 'short' });

            if (config.end_time) {
                let endDateUTC = new Date(config.end_time).toLocaleDateString('en-US', { timeZone: 'UTC', dateStyle: 'medium' });
                let endDateSLT = new Date(config.end_time).toLocaleDateString('en-US', { timeZone: 'Asia/Colombo', dateStyle: 'medium' });

                const endUTCStr = new Date(config.end_time).toLocaleTimeString('en-US', { timeZone: 'UTC', timeStyle: 'short' });
                const endSLTStr = new Date(config.end_time).toLocaleTimeString('en-US', { timeZone: 'Asia/Colombo', timeStyle: 'short' });
                
                dateUTC = startDateUTC === endDateUTC ? startDateUTC : `${startDateUTC} - ${endDateUTC}`;
                dateSLT = startDateSLT === endDateSLT ? startDateSLT : `${startDateSLT} - ${endDateSLT}`;
                
                timeRangeUTC = `${startUTCStr} – ${endUTCStr}`;
                timeRangeSLT = `${startSLTStr} – ${endSLTStr}`;
            } else {
                dateUTC = startDateUTC;
                dateSLT = startDateSLT;
                timeRangeUTC = startUTCStr;
                timeRangeSLT = startSLTStr;
            }
        }
    }

    return (
        <div className={`fixed inset-0 z-[99999] flex flex-col items-center justify-center animate-in fade-in duration-500 overflow-y-auto p-4 md:p-8 ${!isMaintenanceTime ? 'bg-slate-900/60 backdrop-blur-sm' : 'bg-white dark:bg-slate-950'}`}>
            
            <div className={`flex flex-col items-center w-full relative ${!isMaintenanceTime ? 'max-w-3xl bg-white dark:bg-slate-900 rounded-[32px] shadow-2xl p-8 md:p-12' : 'min-h-full justify-center py-8'}`}>
                
                {/* Close Button for Upcoming */}
                {!isMaintenanceTime && (
                    <button 
                        onClick={handleDismiss} 
                        className="absolute top-4 right-4 md:top-6 md:right-6 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors p-2 bg-slate-100/50 hover:bg-slate-100 dark:bg-slate-800/50 dark:hover:bg-slate-800 rounded-full"
                        aria-label="Close"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                    </button>
                )}

                {/* Top Illustration */}
                <div className={`w-full flex justify-center items-center relative px-4 ${!isMaintenanceTime ? 'mb-6 max-h-[160px]' : 'mb-6 max-w-2xl'}`}>
                    <img 
                        src="/under-maintanance.webp" 
                        alt="System Maintenance" 
                        className={`w-full h-auto object-contain animate-in zoom-in-95 duration-1000 ${!isMaintenanceTime ? 'max-h-[160px]' : 'max-h-[25vh] md:max-h-[35vh]'}`}
                    />
                </div>

                <div className="flex flex-col items-center text-center max-w-2xl w-full">
                    {/* Titles */}
                    <h1 className={`${!isMaintenanceTime ? 'text-2xl md:text-3xl' : 'text-3xl md:text-4xl'} font-extrabold text-slate-800 dark:text-slate-100 tracking-tight mb-4`}>
                        {isMaintenanceTime ? "Hang on! We are under maintenance" : "Upcoming Scheduled Maintenance"}
                    </h1>
                    
                    {/* Dynamically fallback to config messages or default subtle text */}
                    <div className="text-base text-slate-500 dark:text-slate-400 mb-8 max-w-xl space-y-2">
                        {config.messages?.en ? (
                            <p>{config.messages.en}</p>
                        ) : (
                            <p>{isMaintenanceTime ? "It will not take a long time till we get the error fixed. We will live again in" : "We are preparing for a scheduled infrastructure upgrade."}</p>
                        )}
                        {config.messages?.ta && <p className="text-sm">{config.messages.ta}</p>}
                        {config.messages?.si && <p className="text-sm">{config.messages.si}</p>}
                    </div>

                    {/* Countdown Timer */}
                    {targetDate && isMaintenanceTime && <CountdownTimer targetDate={targetDate} />}

                    {/* Info & Action Frame */}
                    <div className="mt-8 w-full max-w-xl flex flex-col items-center gap-6">
                        
                        {/* Time Schedules for Upcoming Alert Only */}
                        {!isMaintenanceTime && (
                            <div className="flex w-full justify-center">
                                <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 text-center shadow-sm w-full">
                                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-0 flex items-center justify-center gap-1.5">
                                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                                        Sri Lanka Time
                                    </p>
                                    <p className="text-[13px] font-medium text-slate-600 dark:text-slate-400 mb-0">{dateSLT}</p>
                                    <p className="text-[15px] font-semibold text-slate-800 dark:text-slate-200">
                                        {timeRangeSLT}
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Notify Me Input Area (Active Maintenance Only) */}
                        {isMaintenanceTime && !notifySuccess && (
                            <div className="relative flex w-full items-center h-14 bg-background border border-border shadow-sm rounded-full hover:shadow-md focus-within:ring-2 focus-within:ring-primary/20 transition-all p-1">
                                <input 
                                    type="email" 
                                    placeholder="Your email..." 
                                    className="flex-1 bg-transparent border-none outline-none px-5 text-foreground placeholder:text-muted-foreground h-full text-base"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleNotifyMe()}
                                />
                                <Button 
                                    onClick={handleNotifyMe}
                                    className="rounded-full h-12 px-8 text-sm font-semibold shadow-md translate-x-px"
                                >
                                    Notify Me
                                </Button>
                            </div>
                        )}

                        {isMaintenanceTime && notifySuccess && (
                            <div className="w-full text-center p-4 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium rounded-2xl border border-emerald-100 dark:border-emerald-500/20 animate-in zoom-in-95">
                                Thank you! We will email you once we are back online.
                            </div>
                        )}

                        {/* Secondary admin or dismiss actions */}
                        {canDismiss && (
                            <Button 
                                onClick={handleDismiss} 
                                variant={isMaintenanceTime ? "ghost" : "default"}
                                className={`rounded-xl h-12 w-full shadow-sm text-[15px] font-semibold ${isMaintenanceTime ? "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200" : ""}`}
                            >
                                {isSuperAdmin && isMaintenanceTime ? "Super Admin Override" : "Got it, thanks!"}
                            </Button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

// Subcomponent for the live countdown
function CountdownTimer({ targetDate }) {
    const [timeLeft, setTimeLeft] = useState(calculateTimeLeft());

    function calculateTimeLeft() {
        const difference = targetDate.getTime() - new Date().getTime();
        let timeLeft = {};
        if (difference > 0) {
            timeLeft = {
                days: Math.floor(difference / (1000 * 60 * 60 * 24)),
                hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
                minutes: Math.floor((difference / 1000 / 60) % 60),
                seconds: Math.floor((difference / 1000) % 60),
            };
        }
        return timeLeft;
    }

    useEffect(() => {
        const timer = setInterval(() => {
            setTimeLeft(calculateTimeLeft());
        }, 1000);
        return () => clearInterval(timer);
    }, [targetDate]);

    const isComplete = Object.keys(timeLeft).length === 0;

    if (isComplete) {
        return (
            <div className="text-2xl font-semibold text-slate-600 mt-2 animate-pulse tracking-widest">
                FINALIZING...
            </div>
        );
    }

    // Format like 00 : 04 : 13 : 39
    const pad = (num) => num?.toString().padStart(2, '0') || '00';

    return (
        <div className="flex items-center justify-center gap-2 md:gap-4 text-slate-700 dark:text-slate-300 font-mono">
            <TimeSegment value={pad(timeLeft.days)} />
            <span className="text-3xl md:text-5xl font-light opacity-40 px-1">:</span>
            <TimeSegment value={pad(timeLeft.hours)} />
            <span className="text-3xl md:text-5xl font-light opacity-40 px-1">:</span>
            <TimeSegment value={pad(timeLeft.minutes)} />
            <span className="text-3xl md:text-5xl font-light opacity-40 px-1">:</span>
            <TimeSegment value={pad(timeLeft.seconds)} />
        </div>
    );
}

function TimeSegment({ value }) {
    return (
        <div className="text-3xl md:text-5xl font-normal tracking-widest text-slate-800 dark:text-slate-100 flex justify-center min-w-[3ch]">
            {value}
        </div>
    );
}
