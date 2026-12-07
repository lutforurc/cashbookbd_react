import i18n from "../../../../i18n";

const tr = (key: string, options?: Record<string, unknown>) =>
  i18n.t(`reportUiA.cashFlowStatement.${key}`, options) as string;

export type CashFlowRow = {
  key: string;
  label: string;
  amount: number | null;
  kind: "section" | "line" | "subtotal" | "total" | "note";
};

/** "Add" when the amount grows the figure, "Deduct" when it reduces it. */
const addDeduct = (amount: number, label: string) =>
  tr(amount < 0 ? "deductLabel" : "addLabel", { label });

/** "Less" when the amount reduces the figure, "Add" when it is a reversal. */
const lessAdd = (amount: number, label: string) =>
  tr(amount < 0 ? "lessLabel" : "addLabel", { label });

/**
 * The one direction word that applies to a working-capital line.
 *
 * The amount is the CASH EFFECT: positive means cash came in. An asset line
 * with a positive effect is a decrease in that asset; a liability line with a
 * positive effect is an increase. The opposite word is used for the opposite
 * sign, rather than printing "Increase / (Decrease)" both ways.
 */
const workingCapitalLabel = (line: any) => {
  const amount = Number(line.amount || 0);
  const group = String(line.group || "");

  if (Math.abs(amount) < 0.005) {
    return tr("increaseDecreaseIn", { group });
  }

  if (line.type === "liability") {
    return tr(amount > 0 ? "increaseIn" : "decreaseIn", { group });
  }

  return tr(amount > 0 ? "decreaseIn" : "increaseIn", { group });
};

export const cashFlowRows = (data: any): CashFlowRow[] => {
  if (!data) return [];

  const rows: CashFlowRow[] = [];

  rows.push({ key: "op-head", label: tr("operatingActivities"), amount: null, kind: "section" });

  const netProfit = Number(data.operating?.net_profit || 0);
  rows.push({
    key: "net-profit",
    label:
      netProfit < 0
        ? tr("netLoss")
        : tr("netProfit"),
    amount: netProfit,
    kind: "line",
  });

  const depreciation = Number(data.operating?.non_cash?.depreciation || 0);
  const otherExpense = Number(
    data.operating?.non_cash?.other_expense ?? data.operating?.non_cash?.other ?? 0,
  );
  const nonCashIncome = Number(data.operating?.non_cash?.income || 0);

  if (data.basis?.depreciation_supported || otherExpense !== 0 || nonCashIncome !== 0) {
    rows.push({
      key: "noncash-head",
      label: tr("nonCashHead"),
      amount: null,
      kind: "note",
    });

    if (data.basis?.depreciation_supported) {
      rows.push({
        key: "depreciation",
        label: addDeduct(depreciation, tr("depreciation")),
        amount: depreciation,
        kind: "line",
      });
    }

    if (otherExpense !== 0) {
      rows.push({
        key: "other-noncash-expense",
        label: addDeduct(
          otherExpense,
          tr("nonCashExpense"),
        ),
        amount: otherExpense,
        kind: "line",
      });
    }

    if (nonCashIncome !== 0) {
      const incomeAmount = -nonCashIncome;
      rows.push({
        key: "noncash-income",
        label: lessAdd(incomeAmount, tr("nonCashIncome")),
        amount: incomeAmount,
        kind: "line",
      });
    }
  }

  const workingCapital = Array.isArray(data.operating?.working_capital)
    ? data.operating.working_capital
    : [];

  if (workingCapital.length > 0) {
    rows.push({ key: "wc-head", label: tr("workingCapitalHead"), amount: null, kind: "note" });
    workingCapital.forEach((line: any, index: number) => {
      rows.push({
        key: `wc-${line.key || index}`,
        label: workingCapitalLabel(line),
        amount: Number(line.amount || 0),
        kind: "line",
      });
    });
  }

  rows.push({
    key: "op-total",
    label: tr("operatingTotal"),
    amount: Number(data.operating?.total || 0),
    kind: "subtotal",
  });

  rows.push({ key: "inv-head", label: tr("investingActivities"), amount: null, kind: "section" });
  (Array.isArray(data.investing?.lines) ? data.investing.lines : []).forEach(
    (line: any, index: number) => {
      rows.push({
        key: `inv-${line.key || index}`,
        label: line.group,
        amount: Number(line.amount || 0),
        kind: "line",
      });
    },
  );
  rows.push({
    key: "inv-total",
    label: tr("investingTotal"),
    amount: Number(data.investing?.total || 0),
    kind: "subtotal",
  });

  rows.push({ key: "fin-head", label: tr("financingActivities"), amount: null, kind: "section" });
  (Array.isArray(data.financing?.lines) ? data.financing.lines : []).forEach(
    (line: any, index: number) => {
      rows.push({
        key: `fin-${line.key || index}`,
        label: line.group,
        amount: Number(line.amount || 0),
        kind: "line",
      });
    },
  );
  rows.push({
    key: "fin-total",
    label: tr("financingTotal"),
    amount: Number(data.financing?.total || 0),
    kind: "subtotal",
  });

  const unclassified = Array.isArray(data.unclassified?.lines)
    ? data.unclassified.lines
    : [];

  if (unclassified.length > 0) {
    rows.push({
      key: "unc-head",
      label: tr("unclassifiedHead"),
      amount: null,
      kind: "section",
    });
    unclassified.forEach((line: any, index: number) => {
      rows.push({
        key: `unc-${line.key || index}`,
        label: `${line.group} (${line.type})`,
        amount: Number(line.amount || 0),
        kind: "line",
      });
    });
    rows.push({
      key: "unc-total",
      label: tr("unclassifiedTotal"),
      amount: Number(data.unclassified?.total || 0),
      kind: "subtotal",
    });
  }

  const netIncrease = Number(data.reconciliation?.net_increase || 0);
  rows.push({
    key: "net-increase",
    label:
      netIncrease < 0
        ? tr("netDecreaseCash")
        : netIncrease > 0
          ? tr("netIncreaseCash")
          : tr("netIncreaseDecreaseCash"),
    amount: netIncrease,
    kind: "total",
  });
  rows.push({
    key: "opening-cash",
    label: tr("openingCash"),
    amount: Number(data.reconciliation?.opening_cash || 0),
    kind: "line",
  });
  rows.push({
    key: "closing-cash",
    label: tr("closingCash"),
    amount: Number(data.reconciliation?.closing_cash || 0),
    kind: "total",
  });

  if (!data.reconciliation?.reconciles) {
    rows.push({
      key: "difference",
      label: tr("difference"),
      amount: Number(data.reconciliation?.difference || 0),
      kind: "note",
    });
    rows.push({
      key: "ledger-closing",
      label: tr("ledgerClosingCash"),
      amount: Number(data.reconciliation?.ledger_closing_cash || 0),
      kind: "note",
    });
  }

  return rows;
};
