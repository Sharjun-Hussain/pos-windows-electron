import { toast } from "sonner";

/**
 * Fetch a protected backend PDF and open it in the browser PDF viewer.
 * Opening a blank tab synchronously avoids popup blockers while authentication
 * and PDF generation finish in the background.
 */
export async function openAuthenticatedPdf({ url, token, filename }) {
  const preview = window.open("", "_blank");
  if (preview) {
    preview.document.title = "Generating PDF…";
    preview.document.body.innerHTML =
      '<div style="font:14px system-ui;padding:32px;color:#334155">Generating professional A4 document…</div>';
  }

  const toastId = `pdf-${filename}`;
  toast.loading("Generating professional PDF…", { id: toastId });

  try {
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      let message = "Failed to generate PDF";
      try {
        const body = await response.json();
        message = body.message || message;
      } catch {
        // PDF/error response was not JSON.
      }
      throw new Error(message);
    }

    const blob = await response.blob();
    const objectUrl = window.URL.createObjectURL(
      new Blob([blob], { type: "application/pdf" }),
    );

    if (preview) {
      preview.location.href = objectUrl;
    } else {
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    }

    window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 60_000);
    toast.success("PDF ready to print or download", { id: toastId });
  } catch (error) {
    preview?.close();
    toast.error(error.message, { id: toastId });
  }
}
