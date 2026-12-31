export const MAP_OPTIONS = [
  { value: "", label: "Custom field" },
  { value: "name", label: "Full name → Contact" },
  { value: "email", label: "Email → Contact" },
  { value: "phone", label: "Phone → Contact" },
  { value: "company", label: "Company → Company" },
  { value: "message", label: "Message → Note" },
];

export const TYPE_OPTIONS = [
  { value: "text", label: "Text" },
  { value: "email", label: "Email" },
  { value: "tel", label: "Phone" },
  { value: "number", label: "Number" },
  { value: "textarea", label: "Text area" },
];

export const UNMAPPED_SENTINEL = "__custom__";

export const newField = (n) => ({
  key: `field_${Date.now()}_${n}`,
  label: "",
  type: "text",
  required: false,
  mapTo: "",
});

const field = (key, label, type = "text", required = false, mapTo = "") => ({
  key,
  label,
  type,
  required,
  mapTo,
});
const NAME = field("name", "Full name", "text", true, "name");
const PHONE = field("phone", "Phone", "tel", true, "phone");
const EMAIL = field("email", "Email", "email", false, "email");
const COMPANY = field("company", "Business name", "text", false, "company");
const message = (label) =>
  field("message", label, "textarea", false, "message");

/**
 * Ready-made forms. The keys are fixed on purpose: a website that already
 * sends name, company, phone, email and message works without any change.
 */
export const FORM_TEMPLATES = [
  {
    id: "demo",
    name: "Demo request",
    hint: "People who want to see it first",
    success_message: "Thank you. We will call you to set up your demo.",
    fields: [NAME, COMPANY, PHONE, EMAIL, message("What do you need?")],
  },
  {
    id: "contact",
    name: "Contact us",
    hint: "General questions",
    success_message: "Thank you. We will get back to you soon.",
    fields: [NAME, PHONE, EMAIL, message("Your message")],
  },
  {
    id: "quote",
    name: "Request a quote",
    hint: "People asking for a price",
    success_message: "Thank you. We will send your quote soon.",
    fields: [
      NAME,
      COMPANY,
      PHONE,
      EMAIL,
      field("quantity", "Quantity", "number"),
      message("What do you need a price for?"),
    ],
  },
  {
    id: "partner",
    name: "Partner application",
    hint: "People who want to work with you",
    success_message: "Thank you. We will review it and contact you.",
    fields: [
      NAME,
      COMPANY,
      PHONE,
      EMAIL,
      field("city", "City"),
      message("Tell us about your work"),
    ],
  },
];

export const escAttr = (s) => String(s ?? "").replace(/"/g, "&quot;");

export const captureUrl = (apiBase, form) =>
  `${apiBase}/webhooks/lead-capture/${form.token}`;

export const buildEmbedInputs = (form) =>
  (form.fields || [])
    .map((f) => {
      if (f.type === "textarea") {
        return `<textarea name="${f.key}" placeholder="${escAttr(f.label)}"${f.required ? " required" : ""}></textarea>`;
      }
      return `<input type="${f.type || "text"}" name="${f.key}" placeholder="${escAttr(f.label)}"${f.required ? " required" : ""} />`;
    })
    .join("\n  ");

const EXAMPLES = {
  name: "Nimal Perera",
  email: "nimal@example.com",
  phone: "+94771234567",
  company: "Perera Stores",
  message: "I would like to know more",
};

/** What a website has to send: one value per field key. */
export const buildPayload = (form) =>
  JSON.stringify(
    Object.fromEntries(
      (form.fields || []).map((f) => [
        f.key,
        EXAMPLES[f.mapTo] || (f.type === "number" ? "10" : `${f.label}`),
      ]),
    ),
    null,
    2,
  );

/** For a site with its own form design: only the request, no markup. */
export const buildFetchSnippet = (apiBase, form) =>
  `const response = await fetch("${captureUrl(apiBase, form)}", {
  method: "POST",
  headers: { "Content-Type": "text/plain" }, // keep this, it works from any website
  // put the visitor's answers here
  body: JSON.stringify(${buildPayload(form).replace(/\n/g, "\n  ")}),
});
const result = await response.json();
// response.ok is true when the lead is saved
// result.message is the text to show your visitor`;

/**
 * Plain HTML: standard form POST (urlencoded). Works everywhere,
 * visitor lands on the raw server response page.
 */
export const buildPlainEmbed = (apiBase, form) =>
  `<form method="post" action="${captureUrl(apiBase, form)}">
  ${buildEmbedInputs(form)}
  <input type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;opacity:0;height:0;" />
  <button type="submit">Submit</button>
</form>`;

/**
 * JavaScript: AJAX submit as text/plain (CORS-simple — works from any
 * website without allow-listing), inline status, honeypot, and redirect.
 */
export const buildJsEmbed = (apiBase, form) =>
  `<form data-inzeedo-form="${form.token}" method="post" action="${captureUrl(apiBase, form)}">
  ${buildEmbedInputs(form)}
  <input type="text" name="_gotcha" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;opacity:0;height:0;" />
  <button type="submit">Submit</button>
  <p data-inzeedo-msg style="display:none;margin:8px 0 0;"></p>
</form>
<script>
(function(){var f=document.querySelector('form[data-inzeedo-form="${form.token}"]');if(!f)return;f.addEventListener('submit',function(e){e.preventDefault();var m=f.querySelector('[data-inzeedo-msg]');var d={};new FormData(f).forEach(function(v,k){d[k]=v;});fetch(f.action,{method:'POST',headers:{'Content-Type':'text/plain','Accept':'application/json'},body:JSON.stringify(d)}).then(function(r){return r.json().then(function(j){return{ok:r.ok,body:j};});}).then(function(r){if(r.ok){if(r.body&&r.body.data&&r.body.data.redirect_url){window.location.href=r.body.data.redirect_url;return;}if(m){m.textContent=(r.body&&r.body.message)||'Thanks! We received your enquiry.';m.style.display='block';}f.reset();}else if(m){m.textContent=(r.body&&r.body.message)||'Please check the form and try again.';m.style.display='block';}}).catch(function(){if(m){m.textContent='Network error — please try again.';m.style.display='block';}});});})();
</script>`;

export const mapLabel = (value) => {
  if (!value) return "Custom";
  const found = MAP_OPTIONS.find((o) => o.value === value);
  return found ? found.label.split(" → ")[0] : value;
};
