/**
 * Balance sheet row builders.
 *
 * One definition feeds three places — the screen, the print/PDF statement and
 * the export — so the figures can never drift between them.
 *
 * Row types:
 *   section   → top-level statement section (Assets / Liabilities / Equity)
 *   group     → a classified block inside a section (Cash and bank, ...)
 *   line      → one account (clickable on screen)
 *   item      → a computed line with no account behind it (retained earnings)
 *   subtotal  → group or section total
 *   total     → the statement totals
 *
 * When the response carries a `comparison` block, every row also gets
 * `previous` and `change`. Both columns come from the server, so the screen,
 * the printout and the export always quote the same numbers.
 */

export const asNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

export const hasComparison = (data) => Boolean(data?.comparison?.as_at);

const previousTotal = (data, value) => (hasComparison(data) ? asNumber(value) : undefined);

const changeOf = (data, current, previous) =>
  hasComparison(data) ? Math.round((asNumber(current) - asNumber(previous)) * 100) / 100 : undefined;

const comparisonNames = {
  previous_month: "Previous month",
  previous_quarter: "Previous quarter",
  previous_year: "Previous fiscal year end",
  same_date_last_year: "Same date last year",
  custom: "Comparison date",
};

export const comparisonLabel = (data) =>
  comparisonNames[data?.comparison?.mode] || "Comparison";

export const buildAssetRows = (data) => {
  const comparing = hasComparison(data);
  const rows = [{ type: "section", key: "section-assets", label: "Assets" }];

  (data?.sections?.assets || []).forEach((section) => {
    rows.push({
      type: "group",
      key: `asset-group-${section.key}`,
      label: section.label,
    });

    (section.accounts || []).forEach((account) => {
      rows.push({
        type: "line",
        key: `asset-${account.id}`,
        label: account.name,
        code: account.code,
        value: account.balance,
        previous: comparing ? asNumber(account.previous_balance) : undefined,
        change: comparing ? asNumber(account.change) : undefined,
        account,
      });
    });

    rows.push({
      type: "subtotal",
      key: `asset-subtotal-${section.key}`,
      label: `Total ${section.label.toLowerCase()}`,
      value: section.total,
      previous: previousTotal(data, section.previous_total),
      change: comparing ? asNumber(section.change) : undefined,
      indent: true,
    });
  });

  rows.push({
    type: "total",
    key: "total-assets",
    label: "Total assets",
    value: data?.summary?.totalAssets,
    previous: previousTotal(data, data?.comparison?.summary?.totalAssets),
    change: changeOf(data, data?.summary?.totalAssets, data?.comparison?.summary?.totalAssets),
  });

  return rows;
};

export const buildFundingRows = (data) => {
  const comparing = hasComparison(data);
  const rows = [{ type: "section", key: "section-liabilities", label: "Liabilities" }];

  (data?.sections?.liabilities || []).forEach((section) => {
    rows.push({
      type: "group",
      key: `liability-group-${section.key}`,
      label: section.label,
    });

    (section.accounts || []).forEach((account) => {
      rows.push({
        type: "line",
        key: `liability-${account.id}`,
        label: account.name,
        code: account.code,
        value: account.balance,
        previous: comparing ? asNumber(account.previous_balance) : undefined,
        change: comparing ? asNumber(account.change) : undefined,
        account,
      });
    });

    rows.push({
      type: "subtotal",
      key: `liability-subtotal-${section.key}`,
      label: `Total ${section.label.toLowerCase()}`,
      value: section.total,
      previous: previousTotal(data, section.previous_total),
      change: comparing ? asNumber(section.change) : undefined,
      indent: true,
    });
  });

  rows.push({
    type: "subtotal",
    key: "total-liabilities",
    label: "Total liabilities",
    value: data?.summary?.totalLiabilities,
    previous: previousTotal(data, data?.comparison?.summary?.totalLiabilities),
    change: changeOf(data, data?.summary?.totalLiabilities, data?.comparison?.summary?.totalLiabilities),
  });

  rows.push({ type: "section", key: "section-equity", label: "Equity" });

  (data?.sections?.equity || []).forEach((section) => {
    (section.accounts || []).forEach((account) => {
      rows.push({
        type: "line",
        key: `equity-${account.id}`,
        label: account.name,
        code: account.code,
        value: account.balance,
        previous: comparing ? asNumber(account.previous_balance) : undefined,
        change: comparing ? asNumber(account.change) : undefined,
        account,
      });
    });
  });

  rows.push({
    type: "item",
    key: "retained-earnings",
    label: "Retained earnings",
    hint: "Accumulated profit to date",
    value: data?.summary?.retainedEarnings,
    previous: previousTotal(data, data?.comparison?.retainedEarnings?.netProfit),
    change: changeOf(
      data,
      data?.summary?.retainedEarnings,
      data?.comparison?.retainedEarnings?.netProfit
    ),
  });

  rows.push({
    type: "subtotal",
    key: "total-equity",
    label: "Total equity",
    value: data?.summary?.totalEquity,
    previous: previousTotal(data, data?.comparison?.summary?.totalEquity),
    change: changeOf(data, data?.summary?.totalEquity, data?.comparison?.summary?.totalEquity),
  });

  rows.push({
    type: "total",
    key: "total-liabilities-and-equity",
    label: "Total liabilities and equity",
    value: data?.summary?.totalLiabilitiesAndEquity,
    previous: previousTotal(data, data?.comparison?.summary?.totalLiabilitiesAndEquity),
    change: changeOf(
      data,
      data?.summary?.totalLiabilitiesAndEquity,
      data?.comparison?.summary?.totalLiabilitiesAndEquity
    ),
  });

  return rows;
};

export const buildStatementRows = (data) => [...buildAssetRows(data), ...buildFundingRows(data)];

/** Flat rows for CSV/Excel: no timestamps, no repeated org name on every line. */
export const buildExportRows = (data) => {
  const comparing = hasComparison(data);
  const rows = [];

  const push = (section, account, code, amount, previous, change) => {
    const row = {
      Section: section,
      Account: account,
      Code: code || "",
      Amount: asNumber(amount),
    };
    if (comparing) {
      row.Previous = previous === undefined ? "" : asNumber(previous);
      row.Change = change === undefined ? "" : asNumber(change);
    }
    rows.push(row);
  };

  (data?.sections?.assets || []).forEach((section) => {
    section.accounts?.forEach((account) =>
      push(section.label, account.name, account.code, account.balance, account.previous_balance, account.change)
    );
    push(section.label, `Total ${section.label.toLowerCase()}`, "", section.total, section.previous_total, section.change);
  });
  push(
    "Assets",
    "Total assets",
    "",
    data?.summary?.totalAssets,
    data?.comparison?.summary?.totalAssets,
    comparing ? asNumber(data?.summary?.totalAssets) - asNumber(data?.comparison?.summary?.totalAssets) : undefined
  );

  (data?.sections?.liabilities || []).forEach((section) => {
    section.accounts?.forEach((account) =>
      push(section.label, account.name, account.code, account.balance, account.previous_balance, account.change)
    );
    push(section.label, `Total ${section.label.toLowerCase()}`, "", section.total, section.previous_total, section.change);
  });
  push(
    "Liabilities",
    "Total liabilities",
    "",
    data?.summary?.totalLiabilities,
    data?.comparison?.summary?.totalLiabilities,
    comparing
      ? asNumber(data?.summary?.totalLiabilities) - asNumber(data?.comparison?.summary?.totalLiabilities)
      : undefined
  );

  (data?.sections?.equity || []).forEach((section) => {
    section.accounts?.forEach((account) =>
      push("Equity", account.name, account.code, account.balance, account.previous_balance, account.change)
    );
  });
  push(
    "Equity",
    "Retained earnings",
    "",
    data?.summary?.retainedEarnings,
    data?.comparison?.retainedEarnings?.netProfit,
    comparing
      ? asNumber(data?.summary?.retainedEarnings) - asNumber(data?.comparison?.retainedEarnings?.netProfit)
      : undefined
  );
  push(
    "Equity",
    "Total equity",
    "",
    data?.summary?.totalEquity,
    data?.comparison?.summary?.totalEquity,
    comparing ? asNumber(data?.summary?.totalEquity) - asNumber(data?.comparison?.summary?.totalEquity) : undefined
  );
  push(
    "Equity",
    "Total liabilities and equity",
    "",
    data?.summary?.totalLiabilitiesAndEquity,
    data?.comparison?.summary?.totalLiabilitiesAndEquity,
    comparing
      ? asNumber(data?.summary?.totalLiabilitiesAndEquity) -
        asNumber(data?.comparison?.summary?.totalLiabilitiesAndEquity)
      : undefined
  );

  return rows;
};

export const balanceStatus = (data) => {
  const difference = asNumber(data?.summary?.difference);
  return {
    difference,
    isBalanced: Math.abs(difference) < 0.01,
  };
};
