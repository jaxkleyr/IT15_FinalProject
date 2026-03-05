/**
 * Accounting role API client. Uses the same backend as manager/cashier (poseraApiService);
 * company scope is applied via X-Company-Id from auth.
 * Re-exports managerApi so accounting modules stay connected to the same backend and database.
 */
import { managerApi } from './managerApi'

export const accountingApi = {
  getRefundVoidRequests: managerApi.getRefundVoidRequests,
  approveRefundVoid: managerApi.approveRefundVoid,
  approveRefundDisbursement: managerApi.approveRefundDisbursement,
  rejectRefundVoid: managerApi.rejectRefundVoid,
  getPurchaseOrders: managerApi.getPurchaseOrders,
  receivePurchaseOrder: managerApi.receivePurchaseOrder,
  cancelPurchaseOrder: managerApi.cancelPurchaseOrder,
  getTransactions: managerApi.getTransactions,
  getAuditLogs: managerApi.getAuditLogs,
  getDailySalesVerification: managerApi.getDailySalesVerification,
  verifyDailySales: managerApi.verifyDailySales,
  getExpenses: managerApi.getExpenses,
  createExpense: managerApi.createExpense,
  updateExpense: managerApi.updateExpense,
  deleteExpense: managerApi.deleteExpense,
  getSupplierPayments: managerApi.getSupplierPayments,
  markSupplierPaymentPaid: managerApi.markSupplierPaymentPaid,
  getIncomeBreakdown: managerApi.getIncomeBreakdown,
  getDailySalesReport: managerApi.getDailySalesReport,
  getSalesReport: managerApi.getSalesReport,
  getExpenseReport: managerApi.getExpenseReport,
  getProfitLossReport: managerApi.getProfitLossReport,
  getTaxReport: managerApi.getTaxReport,
  getCashFlowAudit: managerApi.getCashFlowAudit,
  createCashFlowAuditEntry: managerApi.createCashFlowAuditEntry,
  approveCashFlowAuditEntry: managerApi.approveCashFlowAuditEntry,
  getPettyCash: managerApi.getPettyCash,
  getPettyCashBalance: managerApi.getPettyCashBalance,
  createPettyCashEntry: managerApi.createPettyCashEntry,
  approvePettyCashEntry: managerApi.approvePettyCashEntry,
}
