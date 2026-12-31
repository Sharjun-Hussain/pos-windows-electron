const toNumber = (value) => Number(value) || 0;

/**
 * Sum the signed balances of one account type. Contra accounts (e.g. Sales
 * Returns, a debit-balance revenue account) are stored negative, so the sign
 * must be kept for them to reduce the total.
 */
const sumBalances = (accounts, type) =>
  accounts
    .filter((acc) => String(acc.type || "").toLowerCase() === type)
    .reduce((sum, acc) => sum + toNumber(acc.balance), 0);

/**
 * Net profit for the accounting dashboard.
 *
 * `pnl` is the `/reports/finance/profit-loss` payload. Its `expenses` excludes
 * cost of goods sold, so profit must come from `netProfit`, never from
 * `revenue - expenses`. Account balances are only a fallback for when that
 * report is unavailable; there, COGS is itself an expense account.
 */
export function getDashboardProfit(pnl, accounts = []) {
  if (pnl?.netProfit != null) {
    const revenue = toNumber(pnl.revenue);
    const netProfit = toNumber(pnl.netProfit);
    return {
      revenue,
      expenses: toNumber(pnl.expenses),
      netProfit,
      margin:
        pnl.margin != null
          ? toNumber(pnl.margin)
          : revenue > 0
            ? (netProfit / revenue) * 100
            : 0,
    };
  }

  const revenue = sumBalances(accounts, "revenue");
  const expenses = sumBalances(accounts, "expense");
  const netProfit = revenue - expenses;
  return {
    revenue,
    expenses,
    netProfit,
    margin: revenue > 0 ? (netProfit / revenue) * 100 : 0,
  };
}
