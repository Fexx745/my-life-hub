"use client";

import * as React from "react";
import Decimal from "decimal.js";
import { Delete, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Safely evaluates an arithmetic expression with +, -, *, / using Decimal.js
 * (proper operator precedence: * and / before + and -). Never uses eval().
 */
function evaluateExpression(expr: string): string | null {
  const cleaned = expr.replace(/×/g, "*").replace(/÷/g, "/").replace(/\s+/g, "");
  if (!cleaned) return null;

  // Strip trailing operator for live preview
  const trimmed = cleaned.replace(/[+\-*/.]+$/, "");
  if (!trimmed) return null;

  const tokens = trimmed.match(/(\d+(?:\.\d+)?|[+\-*/])/g);
  if (!tokens || tokens.join("") !== trimmed) return null;

  try {
    // Handle leading minus
    const values: Decimal[] = [];
    const ops: string[] = [];

    let i = 0;
    if (tokens[0] === "-" && tokens[1] && !/[+\-*/]/.test(tokens[1])) {
      values.push(new Decimal(tokens[1]).neg());
      i = 2;
    } else if (!/[+\-*/]/.test(tokens[0])) {
      values.push(new Decimal(tokens[0]));
      i = 1;
    } else {
      return null;
    }

    while (i < tokens.length) {
      const op = tokens[i];
      const next = tokens[i + 1];
      if (!/[+\-*/]/.test(op) || !next || /[+\-*/]/.test(next)) {
        return null;
      }
      const num = new Decimal(next);
      if (op === "*") {
        const prev = values.pop()!;
        values.push(prev.times(num));
      } else if (op === "/") {
        if (num.isZero()) return null;
        const prev = values.pop()!;
        values.push(prev.div(num));
      } else {
        ops.push(op);
        values.push(num);
      }
      i += 2;
    }

    let result = values[0];
    for (let j = 0; j < ops.length; j++) {
      result = ops[j] === "+" ? result.plus(values[j + 1]) : result.minus(values[j + 1]);
    }

    if (!result.isFinite()) return null;
    const rounded = result.toDecimalPlaces(2);
    return rounded.isInteger() ? rounded.toFixed(0) : rounded.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");
  } catch {
    return null;
  }
}

interface AmountCalculatorProps {
  initialValue?: string;
  onApply: (amount: string) => void;
}

const KEYS = [
  ["C", "⌫", "÷", "×"],
  ["7", "8", "9", "-"],
  ["4", "5", "6", "+"],
  ["1", "2", "3", "="],
  ["0", "00", "."],
] as const;

export function AmountCalculator({
  initialValue = "",
  onApply,
}: AmountCalculatorProps) {
  const [expr, setExpr] = React.useState(() =>
    initialValue && !Number.isNaN(Number(initialValue)) ? initialValue : ""
  );

  const preview = React.useMemo(() => evaluateExpression(expr), [expr]);

  function handleKey(key: string) {
    if (key === "C") {
      setExpr("");
      return;
    }
    if (key === "⌫") {
      setExpr((prev) => prev.slice(0, -1));
      return;
    }
    if (key === "=") {
      if (preview !== null) {
        setExpr(preview);
      }
      return;
    }

    const isOp = /[+\-×÷]/.test(key);
    setExpr((prev) => {
      if (isOp) {
        if (!prev) return key === "-" ? "-" : "";
        if (/[+\-×÷]$/.test(prev)) {
          return prev.slice(0, -1) + key;
        }
        return prev + key;
      }
      if (key === ".") {
        const lastSegment = prev.split(/[+\-×÷]/).pop() ?? "";
        if (lastSegment.includes(".")) return prev;
        return prev ? prev + "." : "0.";
      }
      return prev + key;
    });
  }

  function handleApply() {
    const finalVal = preview ?? expr;
    if (!finalVal || Number.isNaN(Number(finalVal)) || Number(finalVal) <= 0) {
      return;
    }
    onApply(finalVal);
  }

  const canApply =
    preview !== null && !Number.isNaN(Number(preview)) && Number(preview) > 0;

  return (
    <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2.5">
      {/* Display */}
      <div className="rounded-lg bg-background border border-border px-3 py-2 text-right">
        <div className="text-xs text-muted-foreground min-h-4 font-mono truncate">
          {expr || "0"}
        </div>
        <div className="text-lg font-bold tabular-nums text-foreground">
          {preview !== null ? `= ${Number(preview).toLocaleString("th-TH", { maximumFractionDigits: 2 })}` : "0"}
        </div>
      </div>

      {/* Keypad */}
      <div className="space-y-1.5">
        {KEYS.slice(0, 4).map((row, rowIdx) => (
          <div key={rowIdx} className="grid grid-cols-4 gap-1.5">
            {row.map((k) => {
              const isAction = /[+\-×÷=]/.test(k);
              const isDanger = k === "C";
              return (
                <Button
                  key={k}
                  type="button"
                  variant={
                    k === "="
                      ? "default"
                      : isAction
                        ? "secondary"
                        : "outline"
                  }
                  className={`h-10 text-base font-medium ${
                    isDanger ? "text-destructive" : ""
                  }`}
                  onClick={() => handleKey(k)}
                >
                  {k === "⌫" ? <Delete className="size-4" /> : k}
                </Button>
              );
            })}
          </div>
        ))}

        {/* Bottom row: 0, 00, ., Apply */}
        <div className="grid grid-cols-4 gap-1.5">
          {KEYS[4].map((k) => (
            <Button
              key={k}
              type="button"
              variant="outline"
              className="h-10 text-base font-medium"
              onClick={() => handleKey(k)}
            >
              {k}
            </Button>
          ))}
          <Button
            type="button"
            className="h-10 gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-2"
            disabled={!canApply}
            onClick={handleApply}
          >
            <Check className="size-3.5" />
            ใช้ยอดนี้
          </Button>
        </div>
      </div>
    </div>
  );
}
