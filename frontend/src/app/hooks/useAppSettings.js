import { useSettings } from "./swr/useSettings";
import { useMemo, useEffect } from "react";
import { format } from "@/lib/date-utils";
import { canOpen, canUse } from "@/lib/planAccess";
import { useSettingsStore } from "@/store/useSettingsStore";

export function useAppSettings() {
    const { useGlobalSettings, useModularSettings } = useSettings();
    const { data: response, isLoading, mutate } = useGlobalSettings();
    const setGlobalSettings = useSettingsStore((state) => state.setGlobalSettings);

    const appSettings = useMemo(() => {
        const data = response?.data || {};
        const business = data.business || {};
        const general = data.modules?.general || {};
        const pos = data.modules?.pos || {};
        const reportDefaults = {
            pageSize: "A4",
            orientation: "portrait",
            showLogo: true,
            logoHeight: 40,
            themeColor: "emerald",
            primaryColor: "#10b981",
            headerTitle: "Business Intelligence Report",
            showAddress: true,
            showContact: true,
            showBranchDetails: true,
            showGeneratedDate: true,
            showPrintedBy: true,
            footerText: "Thank you for your business. This is a computer generated document.",
            showPageNumbers: true,
            showConfidentialTag: true,
            rowDensity: "default",
            fontSize: 12,
            showBorders: true,
            accentTableHead: true,
            product_sales_report_print_type: "A4",
        };
        const report = { ...reportDefaults, ...(data.modules?.report || {}) };

        const loyalty = data.modules?.loyalty || { points_per_currency: 1, redemption_rate: 0.01, min_redemption_points: 0 };
        const inventory = general.inventory || { default_low_stock_threshold: 10 };
        const localization = general.localization || {
            currency: "LKR",
            timeZone: "Asia/Kolkata",
            dateFormat: "dmy",
            timeFormat: "12"
        };

        const finance = general.finance || { precision: 2, currencyPos: "before" };
        const prefixes = general.prefixes || { sale: "INV", purchase: "PO", customer: "CUS" };

        return {
            business,
            capabilities: data.capabilities || null,
            general,
            pos,
            loyalty,
            inventory,
            localization,
            finance,
            prefixes,
            report,
            bankAccounts: general.bankAccounts || []
        };
    }, [response]);

    useEffect(() => {
        if (appSettings.localization?.language) {
            setGlobalSettings({ language: appSettings.localization.language });
        }
    }, [appSettings.localization?.language, setGlobalSettings]);

    const formatCurrency = (amount) => {
        const { localization, finance } = appSettings;
        const currencies = [
            { code: "LKR", symbol: "Rs" },
            { code: "USD", symbol: "$" },
            { code: "EUR", symbol: "€" },
            { code: "GBP", symbol: "£" },
            { code: "INR", symbol: "₹" },
            { code: "QAR", symbol: "QR" },
            { code: "SAR", symbol: "SR" },
        ];

        const found = currencies.find(c => c.code === localization.currency) || { symbol: "Rs" };
        const precision = isNaN(parseInt(finance.precision)) ? 2 : parseInt(finance.precision);
        const val = parseFloat(amount || 0).toLocaleString(undefined, {
            minimumFractionDigits: precision,
            maximumFractionDigits: precision
        });

        if (finance.currencyPos === "before") return `${found.symbol} ${val}`;
        return `${val} ${found.symbol}`;
    };

    const formatDate = (date) => {
        if (!date) return "-";
        const { dateFormat, timeZone } = appSettings.localization;
        const d = new Date(date);

        const options = { timeZone };

        try {
            switch (dateFormat) {
                case 'dmy':
                    return new Intl.DateTimeFormat('en-GB', { ...options, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d).replace(/\//g, '-');
                case 'mdy':
                    return new Intl.DateTimeFormat('en-US', { ...options, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
                case 'ymd':
                    return new Intl.DateTimeFormat('sv-SE', { ...options, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
                default:
                    return new Intl.DateTimeFormat('en-GB', { ...options, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d).replace(/\//g, '-');
            }
        } catch (e) {
            console.error("Date formatting error:", e);
            return format(d, "dd-MM-yyyy");
        }
    };

    const formatDateTime = (date) => {
        if (!date) return "-";
        const { dateFormat, timeFormat, timeZone } = appSettings.localization;
        const d = new Date(date);

        try {
            const dateOptions = { timeZone };
            let dateStr;
            switch (dateFormat) {
                case 'dmy': dateStr = new Intl.DateTimeFormat('en-GB', { ...dateOptions, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d).replace(/\//g, '-'); break;
                case 'mdy': dateStr = new Intl.DateTimeFormat('en-US', { ...dateOptions, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d); break;
                case 'ymd': dateStr = new Intl.DateTimeFormat('sv-SE', { ...dateOptions, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d); break;
                default: dateStr = new Intl.DateTimeFormat('en-GB', { ...dateOptions, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d).replace(/\//g, '-');
            }

            const timeOptions = {
                timeZone,
                hour: '2-digit',
                minute: '2-digit',
                hour12: timeFormat === "12"
            };
            const timeStr = new Intl.DateTimeFormat('en-US', timeOptions).format(d);

            return `${dateStr} ${timeStr}`;
        } catch (e) {
            console.error("DateTime formatting error:", e);
            return format(d, "dd-MM-yyyy HH:mm");
        }
    };

    const getPrefix = (type) => appSettings.prefixes[type] || "";

    const generateDocNumber = (type, number) => {
        const prefix = getPrefix(type);
        return `${prefix}${String(number).padStart(5, '0')}`;
    };

    return {
        ...appSettings,
        // New plans answer from the plan; old plans get `before` back.
        can: (keys, before) => canUse(appSettings.capabilities, keys, before),
        canOpen: (url, before) => canOpen(appSettings.capabilities, url, before),
        isLoading,
        useModularSettings,
        formatCurrency,
        formatDate,
        formatDateTime,
        getPrefix,
        generateDocNumber,
        refreshSettings: mutate
    };
}
