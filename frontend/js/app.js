const FenmoApp = (() => {
  const state = {
    expenses: [],
    total: 0,
    summary: {},
    filter: { category: "", timeframe: "all" },
    sort: "date_desc",
    page: 1,
    limit: 10,
    isSubmitting: false,
    categories: [],
  };

  function init() {
    document.getElementById("expense-date").value = FenmoUtils.getTodayISO();

    document
      .getElementById("expense-form")
      .addEventListener("submit", handleFormSubmit);
    document
      .getElementById("filter-category")
      .addEventListener("change", handleFilterChange);
    document
      .getElementById("filter-timeframe")
      .addEventListener("change", handleTimeframeChange);
    document
      .getElementById("sort-order")
      .addEventListener("change", handleSortChange);
    document
      .getElementById("retry-btn")
      .addEventListener("click", fetchExpenses);
    document
      .getElementById("expense-table")
      .addEventListener("click", handleDeleteClick);
    document
      .getElementById("prev-page-btn")
      .addEventListener("click", handlePrevPage);
    document
      .getElementById("next-page-btn")
      .addEventListener("click", handleNextPage);

    fetchExpenses();
  }

  async function fetchExpenses() {
    FenmoComponents.showLoading();

    let startDate = undefined;
    let endDate = undefined;

    const today = new Date();

    if (state.filter.timeframe === "this_month") {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      startDate = firstDay.toISOString().split("T")[0];
      // endDate can be open or today
    } else if (state.filter.timeframe === "last_30") {
      const past = new Date();
      past.setDate(today.getDate() - 30);
      startDate = past.toISOString().split("T")[0];
    }

    const { data, error } = await FenmoAPI.getExpenses({
      category: state.filter.category || undefined,
      sort: state.sort || undefined,
      startDate,
      endDate,
      page: state.page,
      limit: state.limit,
    });

    if (error) {
      FenmoComponents.showError(error);
      return;
    }

    if (
      data.pagination &&
      state.page > data.pagination.totalPages &&
      data.pagination.totalPages > 0
    ) {
      state.page = data.pagination.totalPages;
      return fetchExpenses();
    }

    state.expenses = data.expenses;
    state.total = data.total;
    state.summary = data.summary;

    if (!state.filter.category) {
      state.categories = [...new Set(data.expenses.map((e) => e.category))];
    }

    FenmoComponents.renderExpenseList(state.expenses);
    FenmoComponents.renderTotal(state.total);
    FenmoComponents.renderCount(
      data.pagination ? data.pagination.totalItems : state.expenses.length,
    );
    FenmoComponents.renderCategoryFilter(
      state.categories,
      state.filter.category,
    );
    FenmoComponents.renderCategorySummary(state.summary);
    FenmoComponents.renderPagination(data.pagination);
  }

  async function handleFormSubmit(e) {
    e.preventDefault();

    if (state.isSubmitting) return;

    clearFormErrors();

    const amountInput = document.getElementById("expense-amount");
    const categoryInput = document.getElementById("expense-category");
    const descriptionInput = document.getElementById("expense-description");
    const dateInput = document.getElementById("expense-date");

    const formData = {
      amount: parseFloat(amountInput.value),
      category: categoryInput.value.trim(),
      description: descriptionInput.value.trim(),
      date: dateInput.value,
    };

    let hasError = false;

    if (isNaN(formData.amount) || formData.amount < 0) {
      showFieldError("amount", "Please enter a valid amount (≥ 0)");
      hasError = true;
    }

    if (!formData.category) {
      showFieldError("category", "Category is required");
      hasError = true;
    }

    if (!formData.date) {
      showFieldError("date", "Date is required");
      hasError = true;
    }

    if (hasError) return;

    state.isSubmitting = true;
    FenmoComponents.setSubmitLoading(true);

    const { data, error } = await FenmoAPI.createExpense(formData);

    state.isSubmitting = false;
    FenmoComponents.setSubmitLoading(false);

    if (error) {
      FenmoComponents.showToast(error, "error");
      return;
    }

    FenmoComponents.showToast("Expense added successfully!", "success");
    resetForm();
    state.page = 1;
    await fetchExpenses();
  }

  function handleFilterChange(e) {
    state.filter.category = e.target.value;
    state.page = 1;
    fetchExpenses();
  }

  function handleTimeframeChange(e) {
    state.filter.timeframe = e.target.value;
    state.page = 1;
    fetchExpenses();
  }

  function handleSortChange(e) {
    state.sort = e.target.value;
    state.page = 1;
    fetchExpenses();
  }

  function handlePrevPage() {
    if (state.page > 1) {
      state.page -= 1;
      fetchExpenses();
    }
  }

  function handleNextPage() {
    state.page += 1;
    fetchExpenses();
  }

  function showFieldError(field, message) {
    const errorEl = document.getElementById(`${field}-error`);
    const inputEl = document.getElementById(`expense-${field}`);
    if (errorEl) errorEl.textContent = message;
    if (inputEl) inputEl.classList.add("has-error");
  }

  function clearFormErrors() {
    ["amount", "category", "date"].forEach((field) => {
      const errorEl = document.getElementById(`${field}-error`);
      const inputEl = document.getElementById(`expense-${field}`);
      if (errorEl) errorEl.textContent = "";
      if (inputEl) inputEl.classList.remove("has-error");
    });
  }

  function resetForm() {
    document.getElementById("expense-form").reset();
    document.getElementById("expense-date").value = FenmoUtils.getTodayISO();
    clearFormErrors();
  }

  async function handleDeleteClick(e) {
    const btn = e.target.closest(".delete-btn");
    if (!btn) return;

    const id = btn.dataset.id;
    if (!id || !confirm("Are you sure you want to delete this expense?"))
      return;

    btn.disabled = true;
    btn.innerHTML =
      '<span class="btn__loader" style="display:block;width:14px;height:14px;border-width:2px;"></span>';

    const { error } = await FenmoAPI.deleteExpense(id);

    if (error) {
      FenmoComponents.showToast(error, "error");
      btn.disabled = false;
      // Re-render to restore button icon
      fetchExpenses();
      return;
    }

    FenmoComponents.showToast("Expense deleted", "success");
    fetchExpenses();
  }

  return { init };
})();

document.addEventListener("DOMContentLoaded", FenmoApp.init);
