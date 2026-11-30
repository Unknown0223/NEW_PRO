export async function getExpensesPivotFilterOptions() {
  return {
    statuses: [
      { value: "draft", label: "Черновик" },
      { value: "approved", label: "Утверждён" },
      { value: "rejected", label: "Отклонён" }
    ]
  };
}