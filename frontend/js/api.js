const FenmoAPI = (() => {
  const BASE_URL = "/expenses";
  const MAX_RETRIES = 3;
  const TIMEOUT_MS = 10000;
  const RETRY_DELAYS = [500, 1000, 2000];

  async function fetchWithTimeout(url, options = {}) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        cache: "no-store",
        ...options,
        signal: controller.signal,
      });
      return response;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function createExpense(data) {
    const idempotencyKey = FenmoUtils.generateUUID();

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await fetchWithTimeout(BASE_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": idempotencyKey,
          },
          body: JSON.stringify(data),
        });

        const body = await response.json();

        if (response.ok) {
          return { data: body, error: null };
        }

        if (response.status >= 400 && response.status < 500) {
          const message = body.error?.details
            ? body.error.details
                .map((d) => `${d.field}: ${d.message}`)
                .join(", ")
            : body.error?.message || "Validation failed";
          return { data: null, error: message };
        }

        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAYS[attempt] || 2000);
          continue;
        }

        return { data: null, error: body.error?.message || "Server error" };
      } catch (err) {
        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAYS[attempt] || 2000);
          continue;
        }

        const message =
          err.name === "AbortError"
            ? "Request timed out. Please try again."
            : "Network error. Please check your connection.";
        return { data: null, error: message };
      }
    }

    return { data: null, error: "Failed after multiple retries" };
  }

  async function getExpenses({
    category,
    sort,
    startDate,
    endDate,
    page,
    limit,
  } = {}) {
    try {
      const params = new URLSearchParams();
      if (category) params.set("category", category);
      if (sort) params.set("sort", sort);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      if (page) params.set("page", page);
      if (limit) params.set("limit", limit);

      const url = params.toString() ? `${BASE_URL}?${params}` : BASE_URL;
      const response = await fetchWithTimeout(url);
      const body = await response.json();

      if (response.ok) {
        return { data: body, error: null };
      }

      return {
        data: null,
        error: body.error?.message || "Failed to fetch expenses",
      };
    } catch (err) {
      const message =
        err.name === "AbortError"
          ? "Request timed out."
          : "Network error. Please check your connection.";
      return { data: null, error: message };
    }
  }

  async function deleteExpense(id) {
    try {
      const response = await fetchWithTimeout(`${BASE_URL}/${id}`, {
        method: "DELETE",
      });

      if (response.ok || response.status === 204) {
        return { data: true, error: null };
      }

      const body = await response.json().catch(() => ({}));
      return {
        data: null,
        error: body.error?.message || "Failed to delete expense",
      };
    } catch (err) {
      const message =
        err.name === "AbortError"
          ? "Request timed out."
          : "Network error. Please check your connection.";
      return { data: null, error: message };
    }
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  return { createExpense, getExpenses, deleteExpense };
})();
