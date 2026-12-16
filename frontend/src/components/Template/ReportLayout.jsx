import { BRAND } from "@/config/brand";
import React from "react";
import { format } from "@/lib/date-utils";
import { useAppSettings } from "@/app/hooks/useAppSettings";
import { cn } from "@/lib/utils";

export const ReportLayout = ({ children, title, subtitle, filters, stats, reportType = "Standard", orientation }) => {
  const { business, report } = useAppSettings();
  
  const effectiveOrientation = orientation || report.orientation || 'portrait';
  const themeColor = report.primaryColor || "#10b981";
  const getLogoUrl = (logoPath) => {
    if (!logoPath) return null;
    if (/^(https?:|data:|blob:)/i.test(logoPath)) return logoPath;
    const serverBase =
      (typeof window !== "undefined" && window.api?.getServerUrl?.()) ||
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      "";
    const baseUrl = serverBase.replace(/\/api\/v1\/?$/, "").replace(/\/$/, "");
    const cleanPath = logoPath.replace(/^\/+/, "");
    return baseUrl ? `${baseUrl}/${cleanPath}` : `/${cleanPath}`;
  };
  const businessLogo = getLogoUrl(business?.logo);
  
  return (
    <div className="report-layout-root p-6 print:p-0 text-slate-900 bg-white flex flex-col" style={{ width: effectiveOrientation === 'landscape' ? "297mm" : "210mm", minHeight: effectiveOrientation === 'landscape' ? "210mm" : "297mm", fontSize: `${report.fontSize}pt`, fontFamily: 'Arial, Helvetica, sans-serif' }}>
      
      {/* Global Print CSS */}
      <style type="text/css" media="print">
        {`
          @page { size: ${report.pageSize || 'A4'} ${effectiveOrientation}; margin: 10mm 8mm; }
          body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; }
          * { font-family: Arial, Helvetica, sans-serif !important; }
          .report-layout-root { width: 100% !important; max-width: 100% !important; min-height: auto !important; }
          .report-shell-table { width: 100%; border-collapse: collapse; }
          .report-shell-table > tbody > tr > td { padding: 0; border: none !important; }
          .report-shell-table > tfoot > tr > td { padding: 0; border: none !important; }
          .report-shell-table table tr { break-inside: avoid; page-break-inside: avoid; }
          .report-shell-table table thead { display: table-header-group; }
          .report-fixed-footer { position: fixed; bottom: 0; left: 0; right: 0; background: #ffffff; z-index: 50; }
          .report-table thead th { background-color: ${report.accentTableHead ? themeColor : '#f1f5f9'} !important; color: ${report.accentTableHead ? 'white' : '#475569'} !important; }
          .report-table th, .report-table td {
             border-bottom: ${report.showBorders ? '1px solid #e2e8f0' : 'none'} !important;
             padding: ${report.rowDensity === 'compact' ? '4px 8px' : report.rowDensity === 'spacious' ? '16px 8px' : '8px 8px'} !important;
          }
        `}
      </style>

      {/* --- HEADER --- */}
      <div className="border-b-2 pb-6 mb-8 flex justify-between items-start" style={{ borderColor: themeColor }}>
        <div>
          <div className="flex items-center gap-3 mb-2">
             {report.showLogo && (
               businessLogo ? (
                 <img
                   src={businessLogo}
                   alt={business?.name || BRAND.name}
                   className="object-contain rounded shrink-0"
                   style={{
                     height: `${report.logoHeight || 48}px`,
                     maxWidth: `${(report.logoHeight || 48) * 2.5}px`,
                   }}
                 />
               ) : (
                 <div className="bg-slate-900 rounded flex items-center justify-center text-white font-bold shrink-0" style={{ height: `${report.logoHeight || 48}px`, width: `${report.logoHeight || 48}px`, fontSize: `${(report.logoHeight || 48) / 3}px` }}>
                   {business?.name?.[0] || "P"}
                 </div>
               )
             )}
             <div>
               <h1 className="text-2xl font-bold uppercase tracking-wider text-slate-900">{business?.name || BRAND.name}</h1>
               <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">{report.headerTitle || "Business Report"}</p>
             </div>
          </div>
          <h2 className="text-xl font-semibold text-slate-700 mt-4">{title || "Report"}</h2>
          {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
          
          <div className="mt-4 text-[10px] text-slate-500 space-y-2">
            {(report.showAddress || report.showContact) && (
              <div className="space-y-0.5">
                {report.showAddress && <p>{business?.address || "No 123, Business Road, Colombo"}</p>}
                {report.showContact && <p>{business?.phone || "+94 11 234 5678"} | {business?.email || "contact@business.com"}</p>}
              </div>
            )}
            
            {/* Branch Details */}
            {report.showBranchDetails && (filters?.branch || filters?.store) && (
              <div className="space-y-0.5 pt-1 border-t border-slate-100 max-w-sm">
                <p><strong>Branch:</strong> {filters?.branch?.name || filters?.store || "Main Branch"}</p>
                {filters?.branch?.address && <p>{filters.branch.address}</p>}
                {filters?.branch?.manager?.name && <p><strong>Manager:</strong> {filters.branch.manager.name}</p>}
              </div>
            )}
          </div>
        </div>
        
        <div className="text-right text-[10px] text-slate-600 space-y-1">
          {report.showGeneratedDate && <p><strong>Date Generated:</strong> {format(new Date(), "dd MMM yyyy, HH:mm a")}</p>}
          {Object.entries(filters || {}).map(([key, val]) => {
            if (key === 'store' || key === 'branch') return null;
            return <p key={key}><strong>{key.charAt(0).toUpperCase() + key.slice(1)}:</strong> {val}</p>
          })}
          {report.showConfidentialTag && (
            <div className="inline-block mt-2 px-2 py-0.5 rounded border border-rose-200 bg-rose-50 text-rose-600 font-bold uppercase tracking-tighter text-[8px]">
              Confidential
            </div>
          )}
        </div>
      </div>

      {/* --- CONTENT (wrapped with tfoot spacer so repeating footer never overlaps rows) --- */}
      <div className="flex-1">
        <table className="report-shell-table w-full border-collapse">
          <tbody>
            <tr>
              <td>{children}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td>
                <div className="h-11" aria-hidden="true" />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* --- REPEATING FOOTER ON EVERY PAGE --- */}
      <div className="report-fixed-footer pt-2.5 pb-1 border-t border-slate-200 text-center text-[10px] text-slate-400 flex justify-between items-center bg-white">
        {report.showPrintedBy && <span>Printed by Authorized User</span>}
        <span className="flex-1 px-8 italic">{report.footerText}</span>
        {report.showPageNumbers && <span>Page 1 of 1</span>}
      </div>
    </div>
  );
};
