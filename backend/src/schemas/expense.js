const { z } = require("zod");

const createExpenseSchema = z.object({
  amount: z
    .number({
      required_error: "Amount is required",
      invalid_type_error: "Amount must be a number",
    })
    .nonnegative("Amount must be >= 0"),

  category: z
    .string({
      required_error: "Category is required",
      invalid_type_error: "Category must be a string",
    })
    .trim()
    .min(1, "Category must not be empty"),

  description: z
    .string({ invalid_type_error: "Description must be a string" })
    .default(""),

  date: z
    .string({
      required_error: "Date is required",
      invalid_type_error: "Date must be a string",
    })
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format")
    .refine(
      (dateStr) => {
        const parsed = new Date(dateStr + "T00:00:00Z");
        if (isNaN(parsed.getTime())) return false;
        return parsed.toISOString().startsWith(dateStr);
      },
      { message: "Date is not a valid calendar date" },
    ),
});

const listExpensesQuerySchema = z.object({
  category: z.string().optional(),
  sort: z
    .enum(["date_desc", "date_asc"], {
      errorMap: () => ({
        message: "Sort must be 'date_desc' or 'date_asc' if provided",
      }),
    })
    .optional(),
  startDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
    .optional(),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date format")
    .optional(),
  page: z.string().regex(/^\d+$/).transform(Number).optional().default("1"),
  limit: z.string().regex(/^\d+$/).transform(Number).optional().default("10"),
});

module.exports = { createExpenseSchema, listExpensesQuerySchema };
