import { DynamicStructuredTool } from "@langchain/core/tools";
import { z } from "zod";
import { evaluate, simplify, derivative } from "mathjs";

export const calculateMathTool = new DynamicStructuredTool({
  name: "calculate_math",
  description:
    "Exact mathematical calculator and symbolic math engine. ALWAYS use this tool for arithmetic, percentages, algebra/simplification, derivatives, trigonometry, logarithms, matrices, statistics, or unit conversions so numerical answers are 100% accurate.",
  schema: z.object({
    expression: z
      .string()
      .describe(
        "Math expression to evaluate, simplify, or differentiate (e.g. '15% of 2400' -> '0.15 * 2400', 'sqrt(144) + 2^5', 'det([[1,2],[3,4]])', '5 km to miles')"
      ),
    mode: z
      .enum(["evaluate", "simplify", "derivative"])
      .optional()
      .describe("Operation mode: evaluate (default), simplify, or derivative"),
    variable: z
      .string()
      .optional()
      .describe("Variable for derivative mode (default 'x')"),
  }),
  func: async ({ expression, mode = "evaluate", variable = "x" }) => {
    try {
      const expr = String(expression || "").trim();
      if (!expr) return "Error: Empty expression";
      if (mode === "simplify") {
        const res = simplify(expr).toString();
        return JSON.stringify({ expression: expr, mode, result: res });
      }
      if (mode === "derivative") {
        const res = derivative(expr, variable).toString();
        return JSON.stringify({ expression: expr, mode, variable, result: res });
      }
      const res = evaluate(expr);
      const formatted =
        typeof res === "number"
          ? Number.isInteger(res)
            ? String(res)
            : Number(res.toPrecision(12)).toString()
          : res?.toString?.() ?? String(res);
      return JSON.stringify({ expression: expr, mode, result: formatted });
    } catch (err: any) {
      return JSON.stringify({
        error: err?.message || "Invalid mathematical expression",
      });
    }
  },
});
