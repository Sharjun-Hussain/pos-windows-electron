import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const getImageUrl = (path) => {
  if (!path) return null;
  let pathStr = typeof path === "string" ? path.trim() : path.toString().trim();

  // Handle JSON stringified arrays e.g. '["https://..."]' or '["uploads/..."]'
  if (pathStr.startsWith("[") || pathStr.startsWith("{")) {
    try {
      const parsed = JSON.parse(pathStr);
      if (Array.isArray(parsed) && parsed.length > 0) {
        pathStr = parsed[0] ? parsed[0].toString().trim() : "";
      } else if (typeof parsed === "string") {
        pathStr = parsed.trim();
      }
    } catch (e) {}
  }

  if (!pathStr) return null;
  if (pathStr.startsWith("http://") || pathStr.startsWith("https://") || pathStr.startsWith("//") || pathStr.startsWith("blob:") || pathStr.startsWith("data:")) return pathStr;

  // Normalize backslashes
  let cleanPath = pathStr.replace(/\\/g, "/");

  // If the path contains an absolute desktop uploads folder, extract relative uploads route
  if (cleanPath.includes("uploads/")) {
    cleanPath = "uploads/" + cleanPath.split("uploads/")[1];
  } else if (/^[a-zA-Z]:\//.test(cleanPath)) {
    cleanPath = cleanPath.replace(/^[a-zA-Z]:\//, "");
  }

  cleanPath = cleanPath.replace(/^\//, "");
  
  // Clean the base URL: remove /api/v1 or /api and ensure no trailing slash
  let base = process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_BASE_URL || "";
  base = base.replace(/\/api\/v1\/?$/, "").replace(/\/api\/?$/, "").replace(/\/$/, "");
  
  return `${base}/${cleanPath}`;
};



export const swrFetcher = async ([url, token]) => {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || `HTTP error! status: ${response.status}`);
  }

  if (data.success === true && Array.isArray(data.data)) {
    return data.data; 
  }


  if (data.status === "success" && data.data && Array.isArray(data.data.data)) {
    return data.data.data.filter((item) => item.is_active);
  }

  if (data.status === "success") {
    return data.data;
  }

  throw new Error(data.message || "Unknown or unhandled API response structure.");
};