"use client";

import { useState } from "react";
import { type Constants } from "@/lib/pricing/calculations";
import { cn } from "@/lib/pricing/utils";
import { RefreshCw } from "@/lib/icons";
import Spinner from "@/components/Spinner";
import Select from "@/components/Select";
import { SheetCard, BTN_GHOST, FIELD_LABEL } from "@/components/pricing/sheetUi";

export interface Currency {
  code: string;
  name: string;
  flag: string;
  defaultRate: number;
}

export const CURRENCIES: Currency[] = [
  { code: "USD", name: "US Dollar",           flag: "🇺🇸", defaultRate: 1.0    },
  { code: "JOD", name: "Jordanian Dinar",    flag: "🇯🇴", defaultRate: 0.71   },
  { code: "SAR", name: "Saudi Riyal",         flag: "🇸🇦", defaultRate: 3.75   },
  { code: "AED", name: "UAE Dirham",          flag: "🇦🇪", defaultRate: 3.67   },
  { code: "KWD", name: "Kuwaiti Dinar",       flag: "🇰🇼", defaultRate: 0.307  },
  { code: "BHD", name: "Bahraini Dinar",      flag: "🇧🇭", defaultRate: 0.377  },
  { code: "QAR", name: "Qatari Riyal",        flag: "🇶🇦", defaultRate: 3.64   },
  { code: "EGP", name: "Egyptian Pound",      flag: "🇪🆬", defaultRate: 48.8   },
  { code: "EUR", name: "Euro",                flag: "🇪🇺", defaultRate: 0.92   },
  { code: "GBP", name: "British Pound",       flag: "🇬🇧", defaultRate: 0.79   },
  { code: "TRY", name: "Turkish Lira",        flag: "🇹🇷", defaultRate: 34.0   },
  { code: "CNY", name: "Chinese Yuan",        flag: "🇨🇳", defaultRate: 7.26   },
  { code: "JPY", name: "Japanese Yen",        flag: "🇯🇵", defaultRate: 149.0  },
  { code: "INR", name: "Indian Rupee",        flag: "🇮🇳", defaultRate: 83.5   },
  { code: "CAD", name: "Canadian Dollar",     flag: "🇨🇦", defaultRate: 1.36   },
  { code: "AUD", name: "Australian Dollar",   flag: "🇦🇺", defaultRate: 1.52   },
];

interface ConstantField {
  key: keyof Constants;
  label: string;
  description: string;
  isRate: boolean;
  color: string;
}

function buildConstantFields(sourceCurrency: string, targetCurrency: string): ConstantField[] {
  return [
    {
      key: "currencyRate",
      label: "Currency Rate",
      description: `from ${sourceCurrency} to ${targetCurrency}`,
      isRate: false,
      color: "text-magic-charcoal",
    },
    {
      key: "shippingRate",
      label: "Shipping Cost",
      description: "% of local price",
      isRate: true,
      color: "text-magic-charcoal",
    },
    {
      key: "customsRate",
      label: "Customs",
      description: "% of (local price + shipping)",
      isRate: true,
      color: "text-magic-charcoal",
    },
    {
      key: "profitMargin",
      label: "Profit Margin",
      description: "% on landed cost",
      isRate: true,
      color: "text-magic-red",
    },
    {
      key: "taxRate",
      label: "Tax Rate",
      description: "% on pre-tax price",
      isRate: true,
      color: "text-warm-600",
    },
  ];
}

interface Props {
  constants: Constants;
  onChange: (updated: Constants) => void;
  saving?: boolean;
  sourceCurrency: string;
  targetCurrency: string;
  onSourceCurrencyChange: (code: string) => void;
  onCurrencyChange: (code: string, newRate: number) => void;
}

export function ConstantsPanel({
  constants,
  onChange,
  saving,
  sourceCurrency,
  targetCurrency,
  onSourceCurrencyChange,
  onCurrencyChange,
}: Props) {
  const [fetchingRate, setFetchingRate] = useState(false);
  const [rateError, setRateError] = useState<string | null>(null);
  // Raw text held while a field is being edited, so typing doesn't get
  // reformatted (e.g. "72." snapping back to "72.0000") on every keystroke.
  const [editing, setEditing] = useState<Partial<Record<keyof Constants, string>>>(
    {},
  );

  const CONSTANT_FIELDS = buildConstantFields(sourceCurrency, targetCurrency);

  const displayValue = (field: ConstantField) => {
    const v = constants[field.key];
    // Never surface a literal "NaN" in the box — show it blank so the user
    // can just type a value instead of staring at NaN.
    if (!Number.isFinite(v)) return "";
    return field.isRate ? (v * 100).toFixed(2) : v.toFixed(4);
  };

  // What the input shows: the user's in-progress text while focused,
  // otherwise the tidy formatted value.
  const fieldText = (field: ConstantField) =>
    editing[field.key] !== undefined ? editing[field.key]! : displayValue(field);

  // On focus, seed the editable text with a compact, trailing-zero-free
  // version of the current value so it's quick to retype.
  const beginEdit = (field: ConstantField) => {
    const v = constants[field.key];
    const raw = field.isRate ? v * 100 : v;
    const text =
      Number.isFinite(raw) ? String(parseFloat((raw as number).toFixed(6))) : "";
    setEditing((e) => ({ ...e, [field.key]: text }));
  };

  // While typing: keep the raw text verbatim and, when it parses to a
  // number, push the value up live so the table/charts update as you type.
  const editChange = (field: ConstantField, raw: string) => {
    // Allow only digits and a single decimal point (plus empty) so the
    // field stays numeric but every in-progress value ("", "72", "72.")
    // is accepted.
    if (!/^\d*\.?\d*$/.test(raw)) return;
    setEditing((e) => ({ ...e, [field.key]: raw }));
    const parsed = parseFloat(raw);
    if (!isNaN(parsed)) {
      const value = field.isRate ? parsed / 100 : parsed;
      onChange({ ...constants, [field.key]: value });
    }
  };

  // On blur, drop the editing text so the field falls back to the tidy
  // formatted display (and a blank field reverts to its last good value).
  const endEdit = (field: ConstantField) => {
    setEditing((e) => {
      const next = { ...e };
      delete next[field.key];
      return next;
    });
  };

  const handleCurrencySelect = (code: string) => {
    const currency = CURRENCIES.find((c) => c.code === code);
    if (currency) {
      // USD is the base currency — always rate 1.0
      onCurrencyChange(code, code === "USD" ? 1.0 : currency.defaultRate);
    }
  };

  const fetchLiveRate = async () => {
    setFetchingRate(true);
    setRateError(null);
    try {
      const res = await fetch(`https://open.er-api.com/v6/latest/${sourceCurrency}`);
      if (!res.ok) throw new Error("API error");
      const data = await res.json();
      const rate = data?.rates?.[targetCurrency];
      if (rate == null) {
        setRateError(`No rate found for ${sourceCurrency} → ${targetCurrency}`);
      } else {
        onChange({ ...constants, currencyRate: parseFloat(rate.toFixed(6)) });
      }
    } catch {
      setRateError("Could not fetch live rate. Check connection.");
    } finally {
      setFetchingRate(false);
    }
  };

  const selectedSourceCurrency = CURRENCIES.find((c) => c.code === sourceCurrency);
  const selectedCurrency = CURRENCIES.find((c) => c.code === targetCurrency);

  const selectCls =
    "min-w-[200px] rounded-xl border border-black/[0.08] bg-white/90 px-3.5 py-2.5 text-sm font-semibold text-magic-charcoal transition-colors hover:border-black/[0.14] focus:border-black/20 focus:outline-none focus:ring-4 focus:ring-black/[0.04] cursor-pointer";

  return (
    <SheetCard
      title="Global Constants"
      aside={
        saving ? (
          <span className="animate-pulse text-xs font-medium text-magic-graphite">Saving…</span>
        ) : null
      }
    >
      {/* Currency selector row */}
      <div className="flex flex-wrap items-end gap-3">
        {/* From currency */}
        <div className="flex flex-col">
          <span className={FIELD_LABEL}>From Currency</span>
          <Select
            value={sourceCurrency}
            onChange={(next) => onSourceCurrencyChange(next)}
            className={selectCls}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.code} — {c.name}
              </option>
            ))}
          </Select>
        </div>

        <span className="mb-2.5 text-lg text-magic-graphite/60">→</span>

        {/* To currency */}
        <div className="flex flex-col">
          <span className={FIELD_LABEL}>To Currency</span>
          <Select
            value={targetCurrency}
            onChange={(next) => handleCurrencySelect(next)}
            className={selectCls}
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.flag} {c.code} — {c.name}
              </option>
            ))}
          </Select>
        </div>

        {sourceCurrency !== targetCurrency && (
          <button
            type="button"
            onClick={fetchLiveRate}
            disabled={fetchingRate}
            title="Fetch live exchange rate from open.er-api.com"
            className={cn(BTN_GHOST, "py-2.5")}
          >
            {fetchingRate ? <Spinner size={12} /> : <RefreshCw className="h-4 w-4" />}
            {fetchingRate ? "Fetching…" : "Live Rate"}
          </button>
        )}

        {rateError && (
          <span className="mb-2.5 text-xs font-medium text-magic-red">{rateError}</span>
        )}
        {selectedSourceCurrency && selectedCurrency && sourceCurrency !== targetCurrency && (
          <span className="mb-1.5 rounded-full bg-black/[0.05] px-3 py-1.5 text-xs font-medium text-magic-graphite">
            Typical: 1 {selectedSourceCurrency.code} ≈ {(selectedCurrency.defaultRate / selectedSourceCurrency.defaultRate).toFixed(4)} {selectedCurrency.code}
          </span>
        )}
      </div>

      {/* The five constants — one tile each, the value large and editable */}
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {CONSTANT_FIELDS.map((field) => (
          <label
            key={field.key}
            className="group flex cursor-text flex-col rounded-2xl bg-white/80 p-4 ring-1 ring-black/[0.05] transition focus-within:bg-white focus-within:shadow-mt-card focus-within:ring-black/[0.14] hover:bg-white"
          >
            <span className="text-[13px] font-semibold text-magic-charcoal">{field.label}</span>
            <span className="mt-0.5 text-[11px] leading-snug text-magic-graphite">{field.description}</span>
            <span className="mt-auto flex items-baseline gap-1 pt-3">
              <input
                type="text"
                inputMode="decimal"
                value={fieldText(field)}
                onFocus={() => beginEdit(field)}
                onChange={(e) => editChange(field, e.target.value)}
                onBlur={() => endEdit(field)}
                className={cn(
                  "w-full min-w-0 bg-transparent text-[22px] font-bold leading-none tracking-tight tabular-nums focus:outline-none",
                  field.color
                )}
              />
              <span className="text-sm font-semibold text-magic-graphite">
                {field.isRate ? "%" : "×"}
              </span>
            </span>
          </label>
        ))}
      </div>
    </SheetCard>
  );
}
