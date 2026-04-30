const FenmoComponents = (() => {
  function renderExpenseList(expenses) {
    const tbody = document.getElementById("expense-tbody");
    const container = document.getElementById("expense-list-container");
    const loading = document.getElementById("loading-state");
    const empty = document.getElementById("empty-state");
    const error = document.getElementById("error-state");
    const pagination = document.getElementById("pagination-controls");

    loading.style.display = "none";
    error.style.display = "none";

    if (expenses.length === 0) {
      container.style.display = "none";
      empty.style.display = "block";
      pagination.style.display = "none";
      return;
    }

    empty.style.display = "none";
    container.style.display = "block";
    pagination.style.display = "flex";

    tbody.innerHTML = expenses
      .map(
        (exp) => `
      <tr class="expense-row--new">
        <td class="date-cell">${FenmoUtils.formatDate(exp.date)}</td>
        <td><span class="category-badge">${escapeHtml(exp.category)}</span></td>
        <td>${escapeHtml(exp.description) || '<span style="color:var(--color-text-muted)">—</span>'}</td>
        <td class="text-right amount-cell">${FenmoUtils.formatCurrency(exp.amount)}</td>
        <td class="text-right actions-cell">
          <button type="button" class="btn-icon delete-btn" data-id="${exp.id}" aria-label="Delete expense">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>
          </button>
        </td>
      </tr>`,
      )
      .join("");
  }

  function renderTotal(total) {
    const el = document.getElementById("total-amount");
    el.textContent = FenmoUtils.formatCurrency(total);
    el.classList.remove("is-updating");
    void el.offsetWidth;
    el.classList.add("is-updating");
  }

  function renderCount(count) {
    const el = document.getElementById("expense-count");
    el.textContent = count;
    el.classList.remove("is-updating");
    void el.offsetWidth;
    el.classList.add("is-updating");
  }

  function renderCategoryFilter(categories, currentFilter) {
    const select = document.getElementById("filter-category");
    const datalist = document.getElementById("category-suggestions");

    const options = ['<option value="">All Categories</option>'];
    categories.sort().forEach((cat) => {
      const selected = cat === currentFilter ? " selected" : "";
      options.push(
        `<option value="${escapeHtml(cat)}"${selected}>${escapeHtml(cat)}</option>`,
      );
    });
    select.innerHTML = options.join("");

    datalist.innerHTML = categories
      .sort()
      .map((cat) => `<option value="${escapeHtml(cat)}">`)
      .join("");
  }

  let chartInstance = null;

  function renderCategorySummary(summary) {
    const section = document.getElementById("category-summary-section");
    const container = document.getElementById("category-summary");
    const canvas = document.getElementById("category-chart");

    const entries = Object.entries(summary);
    if (entries.length === 0) {
      section.style.display = "none";
      if (chartInstance) {
        chartInstance.destroy();
        chartInstance = null;
      }
      return;
    }

    section.style.display = "block";
    entries.sort((a, b) => b[1].total - a[1].total);

    container.innerHTML = entries
      .map(
        ([cat, data]) => `
      <div class="category-item">
        <span class="category-item__name">
          <span class="category-item__dot" style="background:${FenmoUtils.getCategoryColor(cat)}"></span>
          ${escapeHtml(cat)}
        </span>
        <span class="category-item__info">
          <span class="category-item__total">${FenmoUtils.formatCurrency(data.total)}</span>
          <span class="category-item__count">${data.count} expense${data.count !== 1 ? "s" : ""}</span>
        </span>
      </div>`,
      )
      .join("");

    const labels = entries.map((e) => e[0]);
    const totals = entries.map((e) => e[1].total);
    const colors = labels.map((l) => FenmoUtils.getCategoryColor(l));

    if (chartInstance) {
      chartInstance.data.labels = labels;
      chartInstance.data.datasets[0].data = totals;
      chartInstance.data.datasets[0].backgroundColor = colors;
      chartInstance.update();
    } else {
      chartInstance = new Chart(canvas, {
        type: "doughnut",
        data: {
          labels: labels,
          datasets: [
            {
              data: totals,
              backgroundColor: colors,
              borderWidth: 0,
              hoverOffset: 4,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "70%",
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: function (context) {
                  return FenmoUtils.formatCurrency(context.raw);
                },
              },
            },
          },
        },
      });
    }
  }

  function showLoading() {
    document.getElementById("loading-state").style.display = "flex";
    document.getElementById("expense-list-container").style.display = "none";
    document.getElementById("empty-state").style.display = "none";
    document.getElementById("error-state").style.display = "none";
  }

  function showError(message) {
    document.getElementById("loading-state").style.display = "none";
    document.getElementById("expense-list-container").style.display = "none";
    document.getElementById("empty-state").style.display = "none";

    const errorState = document.getElementById("error-state");
    document.getElementById("error-message").textContent = message;
    errorState.style.display = "flex";
  }

  function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => toast.remove(), 3000);
  }

  function setSubmitLoading(loading) {
    const btn = document.getElementById("submit-btn");
    if (loading) {
      btn.classList.add("is-loading");
      btn.disabled = true;
    } else {
      btn.classList.remove("is-loading");
      btn.disabled = false;
    }
  }

  function escapeHtml(str) {
    if (!str) return "";
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function renderPagination(pagination) {
    const controls = document.getElementById("pagination-controls");
    const prevBtn = document.getElementById("prev-page-btn");
    const nextBtn = document.getElementById("next-page-btn");
    const info = document.getElementById("page-info");

    if (!pagination || pagination.totalPages <= 1) {
      controls.style.display = "none";
      return;
    }

    controls.style.display = "flex";
    info.textContent = `Page ${pagination.page} of ${pagination.totalPages}`;

    prevBtn.disabled = pagination.page <= 1;
    nextBtn.disabled = pagination.page >= pagination.totalPages;
  }

  return {
    renderExpenseList,
    renderTotal,
    renderCount,
    renderCategoryFilter,
    renderCategorySummary,
    showLoading,
    showError,
    showToast,
    setSubmitLoading,
    renderPagination,
  };
})();
