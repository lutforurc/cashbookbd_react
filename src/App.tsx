import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
const SignIn = lazy(() => import('./pages/Authentication/SignIn'));
const ForgotPassword = lazy(() => import('./pages/Authentication/ForgotPassword'));
const PublicRegistration = lazy(() => import('./pages/Authentication/PublicRegistration'));
const PublicRegistrationOtp = lazy(() => import('./pages/Authentication/PublicRegistrationOtp'));
const OnboardingBusiness = lazy(() => import('./pages/Authentication/OnboardingBusiness'));
const Calendar = lazy(() => import('./pages/Calendar'));
const FormElements = lazy(() => import('./pages/Form/FormElements'));
const FormLayout = lazy(() => import('./pages/Form/FormLayout'));
const Profile = lazy(() => import('./pages/Profile'));
const MyDevices = lazy(() => import('./components/modules/devices/MyDevices'));
const ChangePassword = lazy(() => import('./components/modules/user/ChangePassword'));
const Alerts = lazy(() => import('./pages/UiElements/Alerts'));
const Buttons = lazy(() => import('./pages/UiElements/Buttons'));
import DefaultLayout from './layout/DefaultLayout';
import { authCheck } from './features/authReducer';
import { useDispatch, useSelector } from 'react-redux';
import routes from './components/services/appRoutes';
import Loader from './common/Loader';
const BranchList = lazy(() => import('./components/modules/branch/BranchList'));
const UserList = lazy(() => import('./components/modules/user/UserList'));
const OnlineUsers = lazy(() => import('./components/modules/user/OnlineUsers'));
const LoginLogReport = lazy(() => import('./components/modules/user/LoginLogReport'));
const CompanyUsers = lazy(() => import('./components/modules/user/CompanyUsers'));
const CompanyList = lazy(() => import('./components/modules/company/CompanyList'));
const EditCompany = lazy(() => import('./components/modules/company/EditCompany'));
const SoftwareInfo = lazy(() => import('./components/modules/settings/SoftwareInfo'));
const MenuArrangement = lazy(() => import('./components/modules/settings/MenuArrangement'));
const PrintTemplateDesigner = lazy(() => import('./components/modules/settings/print-designer/PrintTemplateDesigner'));
const ProductTrackingSettings = lazy(() => import('./components/modules/product-tracking/ProductTrackingSettings'));
const ProductFinancialStatement = lazy(() => import('./components/modules/product-tracking/ProductFinancialStatement'));
const ProductTrackingSummary = lazy(() => import('./components/modules/product-tracking/ProductTrackingSummary'));
const CompanySchemeReceivable = lazy(() => import('./components/modules/company-scheme/CompanySchemeReceivable'));
const CompanySchemeReceipts = lazy(() => import('./components/modules/company-scheme/CompanySchemeReceipts'));
const AddUser = lazy(() => import('./components/modules/user/AddUser'));
import Product from './components/modules/product/Product';
const LowStockProducts = lazy(() => import('./components/modules/product/LowStockProducts'));
const NegativeStockProducts = lazy(() => import('./components/modules/product/NegativeStockProducts'));
const SlowMovingProducts = lazy(() => import('./components/modules/product/SlowMovingProducts'));
const WarehouseDifferenceProducts = lazy(() => import('./components/modules/product/WarehouseDifferenceProducts'));
const DateWiseData = lazy(() => import('./components/modules/reports/datewisedata/DateWiseData'));
const AddProduct = lazy(() => import('./components/modules/product/AddProduct'));
const ProductOpeningImport = lazy(() => import('./components/modules/product/ProductOpeningImport'));
import Category from './components/modules/category/Category';
const AddCategory = lazy(() => import('./components/modules/category/AddCategory'));
const EditCategory = lazy(() => import('./components/modules/category/EditCategory'));
const ProductGroup = lazy(() => import('./components/modules/productgroup/ProductGroup'));
const PackSize = lazy(() => import('./components/modules/packsize/PackSize'));
const LegacyRecordSearch = lazy(() => import('./components/modules/legacy/LegacyRecordSearch'));
const LegacyOldRecordSearch = lazy(() => import('./components/modules/legacy/LegacyOldRecordSearch'));
const LegacyAccounts = lazy(() => import('./components/modules/legacy/LegacyAccounts'));
const CashBook = lazy(() => import('./components/modules/reports/cashbook/CashBook'));
const CashBookTwoColumn = lazy(() => import('./components/modules/reports/cash-book-two-column/CashBookTwoColumn'));
const DailyAccountBook = lazy(() => import('./components/modules/reports/daily-account-book/DailyAccountBook'));
const VoucherRegister = lazy(() => import('./components/modules/reports/voucher-register/VoucherRegister'));
const SalesReferrer = lazy(() => import('./components/modules/reports/sales-referrer/SalesReferrer'));
const BankBook = lazy(() => import('./components/modules/reports/bankbook/BankBook'));
const CashBankReceivedPayment = lazy(() => import('./components/modules/reports/cash-bank-received-payment/CashBankReceivedPayment'));
import Ledger from './components/modules/reports/ledger/Ledger';
const CoaL4 = lazy(() => import('./components/modules/chartofaccounts/levelfour/CoaL4'));
const AddCoaL4 = lazy(() => import('./components/modules/chartofaccounts/levelfour/AddCoaL4'));
const AccountOpeningBalance = lazy(() => import('./components/modules/chartofaccounts/opening-balance/AccountOpeningBalance'));
const CoaL3 = lazy(() => import('./components/modules/chartofaccounts/levelthree/CoaL3'));
const AddCoaL3 = lazy(() => import('./components/modules/chartofaccounts/levelthree/AddCoaL3'));
const CoaL2 = lazy(() => import('./components/modules/chartofaccounts/leveltwo/CoaL2'));
const CoaL1 = lazy(() => import('./components/modules/chartofaccounts/levelone/CoaL1'));
const DueList = lazy(() => import('./components/modules/reports/duelist/DueList'));
const CatWiseInOut = lazy(() => import('./components/modules/reports/catwiseinout/CatWiseInOut'));
const EditUser = lazy(() => import('./components/modules/user/EditUser'));
const PurchaseLedger = lazy(() => import('./components/modules/reports/purchaseledger/PurchaseLedger'));
const TilesPurchaseReport = lazy(() => import('./components/modules/reports/tiles-purchase/TilesPurchaseReport'));
const SalesLedger = lazy(() => import('./components/modules/reports/salesledger/SalesLedger'));
const ReturnLedger = lazy(() => import('./components/modules/reports/returnledger/ReturnLedger'));
const CustomerSalesReport = lazy(() => import('./components/modules/reports/customer-sales/CustomerSalesReport'));
const BankReceivedIndex = lazy(() => import('./components/modules/transactions/bankreceived/BankReceivedIndex'));
const BankPaymentIndex = lazy(() => import('./components/modules/transactions/bankpayment/BankPaymentIndex'));
const Journal = lazy(() => import('./components/modules/transactions/journal/Journal'));
const InterBranchTransfers = lazy(() => import('./components/modules/inter-branch-transfer/InterBranchTransfers'));
const Dayclose = lazy(() => import('./components/modules/dayclose/Dayclose'));
import Orders from './components/modules/orders/Orders';
const AddOrder = lazy(() => import('./components/modules/orders/AddOrder'));
const AveragePrice = lazy(() => import('./components/modules/orders/AveragePrice'));
const OrderWithProduct = lazy(() => import('./components/modules/orders/OrderWithProduct'));
const OrdersUndelivery = lazy(() => import('./components/modules/orders/OrdersUndelivery'));
const OrdersDeliveryHistory = lazy(() => import('./components/modules/orders/OrdersDeliveryHistory'));
const MitchMatch = lazy(() => import('./components/modules/reports/mitchmatch/MitchMatch'));
const HrmMismatchPayment = lazy(() => import('./components/modules/reports/hrm-mismatch-payment/HrmMismatchPayment'));
const AddBranch = lazy(() => import('./components/modules/branch/AddBranch'));
import Roles from './components/modules/user-management/Roles';
const RoleDashboardCards = lazy(() => import('./components/modules/user-management/RoleDashboardCards'));
const AddRole = lazy(() => import('./components/modules/user-management/AddRole'));
const AddPermission = lazy(() => import('./components/modules/user-management/AddPermission'));
const JumpDate = lazy(() => import('./components/modules/dayclose/JumpDate'));
const VoucherApproval = lazy(() => import('./components/modules/voucher_approval/VoucherApproval'));
const ApprovalCenter = lazy(() => import('./components/modules/approval-center/ApprovalCenter'));
const ApprovalAudit = lazy(() => import('./components/modules/approval-center/ApprovalAudit'));
const PurchaseIndex = lazy(() => import('./components/modules/invoices/purchase/PurchaseIndex'));
const TradingPurchaseImport = lazy(() => import('./components/modules/invoices/purchase/TradingPurchaseImport'));
const ConstructionBusinessPurchaseReturn = lazy(() => import('./components/modules/invoices/purchase/ConstructionBusinessPurchaseReturn'));
const SalesIndex = lazy(() => import('./components/modules/invoices/sales/SalesIndex'));
const Delivery = lazy(() => import('./components/modules/delivery/Delivery'));
const DeliveryReport = lazy(() => import('./components/modules/delivery/DeliveryReport'));
const DeliveryDashboard = lazy(() => import('./components/modules/delivery/DeliveryDashboard'));
const TradingSalesImport = lazy(() => import('./components/modules/invoices/sales/TradingSalesImport'));
const GeneralBusinessSalesReturn = lazy(() => import('./components/modules/invoices/sales/GeneralBusinessSalesReturn'));
const TradingCombinedEntry = lazy(() => import('./components/modules/invoices/trading/TradingCombinedEntry'));
const TilesCombinedEntry = lazy(() => import('./components/modules/invoices/tiles/TilesCombinedEntry'));
const CashReceivedIndex = lazy(() => import('./components/modules/transactions/cashreceived/CashReceivedIndex'));
const DueCollection = lazy(() => import('./components/modules/customer-supplier/DueCollection'));
const CashPaymentIndex = lazy(() => import('./components/modules/transactions/cashpayment/CashPaymentIndex'));
const ChangeVoucherType = lazy(() => import('./components/modules/change_voucher_type/ChangeVoucherType'));
const CustomerSupplier = lazy(() => import('./components/modules/customer-supplier/CustomerSupplier'));
const MultipleImageUpload = lazy(() => import('./components/modules/image-upload/MultipleImageUpload'));
const InstallmentDetails = lazy(() => import('./components/modules/installment/InstallmentDetails'));
const DueInstallment = lazy(() => import('./components/modules/installment/DueInstallment'));
const CustomerDashboard = lazy(() => import('./components/modules/Customers/Dashboard/CustomerDashboard'));
const CustomerLogin = lazy(() => import('./pages/CustomerAuth/CustomerLogin'));
const CustomerChangePassword = lazy(() => import('./pages/CustomerAuth/CustomerChangePassword'));
import CustomerLayout from './layout/CustomerLayout';
const AddCustomerSupplier = lazy(() => import('./components/modules/customer-supplier/AddCustomerSupplier'));
const ChangeDate = lazy(() => import('./components/modules/change_date/ChangeDate'));
const SwitchBranch = lazy(() => import('./components/modules/branch/SwitchBranch'));
const OfficeHours = lazy(() => import('./components/modules/settings/OfficeHours'));
const ReportComponent = lazy(() => import('./components/modules/reports/test/ReportComponent'));
const StaffWiseDueInstallment = lazy(() => import('./components/modules/installment/StaffWiseDueInstallment'));
const LabourLedger = lazy(() => import('./components/modules/reports/ledger-labour/LabourLedger'));
const ConstructionLabourInvoice = lazy(() => import('./components/modules/invoices/labour/ConstructionLabourInvoice'));
const RemoveApproval = lazy(() => import('./components/modules/voucher_approval/RemoveApproval'));
import FaviconUpdater from './components/utils/components/FaviconUpdater';
import { useUserTheme } from './theme/userTheme';
import { useFontScale } from './theme/fontScale';
import { useLanguage } from './i18n/useLanguage';
const BulkImageUpload = lazy(() => import('./components/modules/image-upload/BulkImageUpload'));
const GroupPurchaseSales = lazy(() => import('./components/modules/reports/group-report/GroupPurchaseSales'));
const GroupReportSetup = lazy(() => import('./components/modules/reports/group-report/GroupReportSetup'));
const RequisitionForm = lazy(() => import('./components/modules/Requisition/RequisitionForm'));
const VoucherDelete = lazy(() => import('./components/modules/vr_settings/VoucherDelete'));
const Comparison = lazy(() => import('./components/modules/Requisition/Comparison'));
const Requisitions = lazy(() => import('./components/modules/Requisition/Requisitions'));
const AreaAdd = lazy(() => import('./components/modules/real-estate/area/AreaAdd'));
const AreaList = lazy(() => import('./components/modules/real-estate/area/AreaList'));
const DashboardIndex = lazy(() => import('./components/modules/dashboard/DashboardIndex'));
const ItemChart = lazy(() => import('./components/modules/charts/item-char/ItemChart'));
const InstallmentDelete = lazy(() => import('./components/modules/vr_settings/InstallmentDelete'));
const Recyclebin = lazy(() => import('./components/modules/vr_settings/Recyclebin'));
const ReportMismatch = lazy(() => import('./components/modules/vr_settings/ReportMismatch'));
import DemoData from './components/modules/vr_settings/DemoData';
const ChangeHistory = lazy(() => import('./components/modules/history/ChangeHistory'));
const EmployeeCreate = lazy(() => import('./components/modules/hrms/employee/EmployeeCreate'));
const Employees = lazy(() => import('./components/modules/hrms/employee/Employees'));
const EmployeeImport = lazy(() => import('./components/modules/hrms/employee/EmployeeImport'));
const HrmDashboard = lazy(() => import('./components/modules/hrms/dashboard/HrmDashboard'));
const EmployeeProfile = lazy(() => import('./components/modules/hrms/employee/EmployeeProfile'));
const Separations = lazy(() => import('./components/modules/hrms/separation/Separations'));
const SeparationForm = lazy(() => import('./components/modules/hrms/separation/SeparationForm'));
const EmployeeLetters = lazy(() => import('./components/modules/hrms/employee/EmployeeLetters'));
const EmployeeEdit = lazy(() => import('./components/modules/hrms/employee/EmployeeEdit'));
const DesignationLevels = lazy(() => import('./components/modules/hrms/designation-level/DesignationLevels'));
const AddDesignationLevel = lazy(() => import('./components/modules/hrms/designation-level/AddDesignationLevel'));
const Departments = lazy(() => import('./components/modules/hrms/department/Departments'));
const AddDepartment = lazy(() => import('./components/modules/hrms/department/AddDepartment'));
const Grades = lazy(() => import('./components/modules/hrms/grade/Grades'));
const AddGrade = lazy(() => import('./components/modules/hrms/grade/AddGrade'));
const SalaryComponents = lazy(() => import('./components/modules/hrms/salary-component/SalaryComponents'));
const SalaryComponentForm = lazy(() => import('./components/modules/hrms/salary-component/SalaryComponentForm'));
const SalaryStructures = lazy(() => import('./components/modules/hrms/salary-structure/SalaryStructures'));
const SalaryStructureForm = lazy(() => import('./components/modules/hrms/salary-structure/SalaryStructureForm'));
const HrmDesignations = lazy(() => import('./components/modules/hrms/designation/HrmDesignations'));
const AddHrmDesignation = lazy(() => import('./components/modules/hrms/designation/AddHrmDesignation'));
const SalarySheetGenerate = lazy(() => import('./components/modules/hrms/salary/SalarySheetGenerate'));
const SalarySheet = lazy(() => import('./components/modules/hrms/salary/SalarySheet'));
const WageSheet = lazy(() => import('./components/modules/hrms/salary/WageSheet'));
const DepartmentSalaryCost = lazy(() => import('./components/modules/hrms/salary/DepartmentSalaryCost'));
const DailyCostVsProduction = lazy(() => import('./components/modules/hrms/salary/DailyCostVsProduction'));
const SalarySheetUpdate = lazy(() => import('./components/modules/hrms/salary/SalarySheetUpdate'));
const FestivalBonusGenerate = lazy(() => import('./components/modules/hrms/bonus/FestivalBonusGenerate'));
const FestivalBonus = lazy(() => import('./components/modules/hrms/bonus/FestivalBonus'));
const FestivalBonusUpdate = lazy(() => import('./components/modules/hrms/bonus/FestivalBonusUpdate'));
const EmployeeLoan = lazy(() => import('./components/modules/hrms/loan/EmployeeLoan'));
const LabourCategoryList = lazy(() => import('./components/modules/labour/LabourCategoryList'));
const LabourCategoryAdd = lazy(() => import('./components/modules/labour/LabourCategoryAdd'));
const LabourItemList = lazy(() => import('./components/modules/labour/LabourItemList'));
const LabourItemAdd = lazy(() => import('./components/modules/labour/LabourItemAdd'));
const AssetSetup = lazy(() => import('./components/modules/asset/AssetSetup'));
const BankReconciliation = lazy(() => import('./components/modules/bank/BankReconciliation'));
const ChequeRegister = lazy(() => import('./components/modules/bank/ChequeRegister'));
const AgeingReport = lazy(() => import('./components/modules/accounts/AgeingReport'));
const YearClosing = lazy(() => import('./components/modules/accounts/YearClosing'));
const BudgetScreen = lazy(() => import('./components/modules/accounts/BudgetScreen'));
const AuditTrail = lazy(() => import('./components/modules/accounts/AuditTrail'));
const HotelSetup = lazy(() => import('./components/modules/hotel/HotelSetup'));
const BookingsScreen = lazy(() => import('./components/modules/hotel/booking/BookingsScreen'));
const BookingFormScreen = lazy(() => import('./components/modules/hotel/booking/BookingFormScreen'));
const HallBookingScreen = lazy(() => import('./components/modules/hotel/booking/HallBookingScreen'));
const AllotmentScreen = lazy(() => import('./components/modules/hotel/booking/AllotmentScreen'));
const FolioScreen = lazy(() => import('./components/modules/hotel/booking/FolioScreen'));
const CheckOutScreen = lazy(() => import('./components/modules/hotel/booking/CheckOutScreen'));
const HotelReports = lazy(() => import('./components/modules/hotel/reports/HotelReports'));
const BookingDueReport = lazy(() => import('./components/modules/hotel/reports/BookingDueReport'));
const HotelCalendar = lazy(() => import('./components/modules/hotel/calendar/HotelCalendar'));
const HousekeepingBoard = lazy(() => import('./components/modules/hotel/housekeeping/HousekeepingBoard'));
const AmenityIssue = lazy(() => import('./components/modules/hotel/amenity/AmenityIssue'));
const AmenityIssueForm = lazy(() => import('./components/modules/hotel/amenity/AmenityIssueForm'));
const HotelAssetPurchase = lazy(() => import('./components/modules/hotel/assets/HotelAssetPurchase'));
const HotelPaymentEntry = lazy(() => import('./components/modules/hotel/payments/HotelPaymentEntry'));
const HotelReceivedEntry = lazy(() => import('./components/modules/hotel/payments/HotelReceivedEntry'));
const AttendanceSetup = lazy(() => import('./components/modules/hrms/attendance/AttendanceSetup'));
const AttendanceEntries = lazy(() => import('./components/modules/hrms/attendance/AttendanceEntries'));
const AttendanceReport = lazy(() => import('./components/modules/hrms/attendance/AttendanceReport'));
import RouteTabs from './components/utils/others/RouteTabs';
const ChartOfAccounts = lazy(() => import('./components/modules/chartofaccounts/ChartOfAccounts'));
import { ATTENDANCE_REPORT_TABS, ATTENDANCE_SETTINGS_TABS, ATTENDANCE_TABS, DESIGNATION_TABS, LOAN_TABS, SALARY_GENERATE_TABS, SALARY_REPORT_TABS, SALARY_SETUP_TABS, DAILY_CONTROL_TABS, ORDER_TABS, UPLOAD_TABS, COMPANY_BRANCH_TABS, USER_TABS, ROLE_TABS, ADMIN_SETTINGS_TABS, PLATFORM_TABS, SMS_TABS, PRODUCT_TABS, CLASSIFICATION_TABS, STOCK_ALERT_TABS, VR_CORRECTION_TABS, VR_AUDIT_TABS, PARTY_TABS, COA_TABS, REPORT_CASH_BANK_TABS, REPORT_LEDGER_TABS, REPORT_SALES_TABS, REPORT_STOCK_TABS, REPORT_INSTALLMENT_TABS, FIN_PROFIT_TABS, FIN_PERIODIC_TABS, FIN_TRIAL_BALANCE_TABS, FIN_FINAL_ACCOUNTS_TABS, RE_SETUP_TABS, RE_SALES_TABS, RE_PROJECT_ENTRY_TABS, RE_PROJECT_REPORT_TABS, BT_TRANSFER_TABS, BT_REPORT_TABS, BT_PRODUCT_OUT_TABS, BT_PRODUCT_IN_TABS, HOTEL_BOOKING_TABS, QUOTATION_REPORT_TABS, LPG_REPORT_TABS, LPG_SETUP_TABS, LPG_TRX_TABS, PRODUCTION_TRX_TABS, PRODUCTION_SETUP_TABS, PRODUCTION_REPORT_TABS } from './components/services/tabGroups';
const AttendanceAuditHistory = lazy(() => import('./components/modules/hrms/attendance/AttendanceAuditHistory'));
const AttendanceDevices = lazy(() => import('./components/modules/hrms/attendance/AttendanceDevices'));
const UnmatchedPunches = lazy(() => import('./components/modules/hrms/attendance/UnmatchedPunches'));
const AttendanceExceptionReports = lazy(() => import('./components/modules/hrms/attendance/AttendanceExceptionReports'));
const EmployeeAttendanceReport = lazy(() => import('./components/modules/hrms/attendance/EmployeeAttendanceReport'));
const BranchAttendanceSummaryReport = lazy(() => import('./components/modules/hrms/attendance/BranchAttendanceSummaryReport'));
const HolidayCalendarReport = lazy(() => import('./components/modules/hrms/attendance/HolidayCalendarReport'));
const GeneralDutyBalance = lazy(() => import('./components/modules/hrms/attendance/GeneralDutyBalance'));
const AttendanceMonthlyMatrixReport = lazy(() => import('./components/modules/hrms/attendance/AttendanceMonthlyMatrixReport'));
const LeaveApplications = lazy(() => import('./components/modules/hrms/attendance/LeaveApplications'));
const LeaveBalance = lazy(() => import('./components/modules/hrms/attendance/LeaveBalance'));
const ChangeList = lazy(() => import('./components/modules/history/ChangeList'));
const AddEditProject = lazy(() => import('./components/modules/real-estate/project/AddEditProject'));
const FlatLayout = lazy(() => import('./components/modules/real-estate/building-flat/FlatLayout'));
const AddEditBuilding = lazy(() => import('./components/modules/real-estate/buildings/AddEditBuilding'));
const AddEditFlat = lazy(() => import('./components/modules/real-estate/building-flat/AddEditFlat'));
const AddEditUnit = lazy(() => import('./components/modules/real-estate/units/AddEditUnit'));
const ProjectsList = lazy(() => import('./components/modules/real-estate/project/ProjectsList'));
const BuildingList = lazy(() => import('./components/modules/real-estate/buildings/BuildingList'));
const BuildingUnitsList = lazy(() => import('./components/modules/real-estate/units/BuildingUnitsList'));
const FloorList = lazy(() => import('./components/modules/real-estate/building-flat/FloorList'));
const AddEditUnitChargeType = lazy(() => import('./components/modules/real-estate/units/AddEditUnitChargeType'));
const ChargeTypeList = lazy(() => import('./components/modules/real-estate/charge-types/ChargeTypeList'));
const AddBranding = lazy(() => import('./components/modules/product/brand/AddBranding'));
const Brands = lazy(() => import('./components/modules/product/brand/Brands'));
const AddProductUnit = lazy(() => import('./components/modules/product/unit/AddProductUnit'));
const ProductUnits = lazy(() => import('./components/modules/product/unit/ProductUnits'));
const EditCustomerSupplier = lazy(() => import('./components/modules/customer-supplier/EditCustomerSupplier'));
const CustomerOpeningImport = lazy(() => import('./components/modules/customer-supplier/CustomerOpeningImport'));
const AreaInformation = lazy(() => import('./components/modules/customer-supplier/area/AreaInformation'));
const AreaBalance = lazy(() => import('./components/modules/customer-supplier/area/AreaBalance'));
const AreaCollection = lazy(() => import('./components/modules/customer-supplier/area/AreaCollection'));
const AreaCollectionDate = lazy(() => import('./components/modules/customer-supplier/area/AreaCollectionDate'));
const UnitSalePage = lazy(() => import('./components/modules/real-estate/sales/UnitSalePage'));
const ProjectExpense = lazy(() => import('./components/modules/real-estate/project-expense/ProjectExpense'));
const ProjectIncome = lazy(() => import('./components/modules/real-estate/project-income/ProjectIncome'));
const ProjectPurchase = lazy(() => import('./components/modules/real-estate/project-purchase/ProjectPurchase'));
const ProjectLabour = lazy(() => import('./components/modules/real-estate/project-labour/ProjectLabour'));
const UnitHandover = lazy(() => import('./components/modules/real-estate/unit-handover/UnitHandover'));
const FittingsSetup = lazy(() => import('./components/modules/real-estate/fittings/FittingsSetup'));
const UnitFittings = lazy(() => import('./components/modules/real-estate/fittings/UnitFittings'));
const BuyerDuesReport = lazy(() => import('./components/modules/real-estate/buyer-dues/BuyerDuesReport'));
const ProjectCostReport = lazy(() => import('./components/modules/reports/project-cost/ProjectCostReport'));
const ProjectIncomeReport = lazy(() => import('./components/modules/reports/project-income/ProjectIncomeReport'));
const ProjectSummaryReport = lazy(() => import('./components/modules/reports/project-summary/ProjectSummaryReport'));
const MyTasks = lazy(() => import('./components/modules/user/my-tasks/MyTasks'));
const SoldUnitList = lazy(() => import('./components/modules/real-estate/sales/SoldUnitList'));
import RequirePermission from "./components/auth/RequirePermission";
const NoAccess = lazy(() => import('./components/modules/pages/NoAccess'));
const NotFound = lazy(() => import('./components/modules/pages/NotFound'));
const LoanLedger = lazy(() => import('./components/modules/hrms/loan/LoanLedger'));
const LoanBalance = lazy(() => import('./components/modules/hrms/loan/LoanBalance'));
const UnitSalePaymentList = lazy(() => import('./components/modules/real-estate/checks/UnitSalePaymentList'));
const UnitSalePaymentEdit = lazy(() => import('./components/modules/real-estate/checks/UnitSalePaymentEdit'));
const UnitSalePaymentEntry = lazy(() => import('./components/modules/real-estate/checks/UnitSalePaymentEntry'));
const RealEstateInstallmentCreate = lazy(() => import('./components/modules/real-estate/installments/RealEstateInstallmentCreate'));
const ProductStockIndex = lazy(() => import('./components/modules/reports/productstock/ProductStockIndex'));
const ClosingStockReport = lazy(() => import('./components/modules/reports/closing-stock/ClosingStockReport'));
const ImeiStock = lazy(() => import('./components/modules/reports/imei-stock/ImeiStock'));
const ProfitLoss = lazy(() => import('./components/modules/reports/profit-loss/ProfitLoss'));
const ProfitLossDateWise = lazy(() => import('./components/modules/reports/profit-loss/ProfitLossDateWise'));
const MonthlyStatement = lazy(() => import('./components/modules/reports/monthly-statement/MonthlyStatement'));
const ProductProfitLoss = lazy(() => import('./components/modules/reports/product-profit-loss/ProductProfitLoss'));
const ProductProfitSummary = lazy(() => import('./components/modules/reports/product-profit-summary/ProductProfitSummary'));
const InvoiceWiseProfit = lazy(() => import('./components/modules/reports/invoice-wise-profit/InvoiceWiseProfit'));
const BusinessSummary = lazy(() => import('./components/modules/reports/business-summary/BusinessSummary'));
const ProductLedgerData = lazy(() => import('./components/modules/reports/product-ledger-data/ProductLedgerData'));
const ProductStatement = lazy(() => import('./components/modules/reports/product-statement/ProductStatement'));
const DateWiseInOut = lazy(() => import('./components/modules/reports/date-wise-in-out/DateWiseInOut'));
const BankInformation = lazy(() => import('./components/modules/reports/bank-information/BankInformation'));
const ConnectedMember = lazy(() => import('./components/modules/reports/connected-member/ConnectedMember'));
const BalanceSheet = lazy(() => import('./components/modules/reports/balance-sheet/BalanceSheet'));
const TrialBalanceLevel3 = lazy(() => import('./components/modules/reports/trial-balance-level3/TrialBalanceLevel3'));
const TrialBalanceLevel4 = lazy(() => import('./components/modules/reports/trial-balance-level4/TrialBalanceLevel4'));
const CashFlowStatement = lazy(() => import('./components/modules/reports/cash-flow-statement/CashFlowStatement'));
const GeneralLedger = lazy(() => import('./components/modules/reports/general-ledger/GeneralLedger'));
const ExpenseReport = lazy(() => import('./components/modules/reports/expense-report/ExpenseReport'));
const GodownStockReport = lazy(() => import('./components/modules/reports/godown-stock/GodownStockReport'));
const SalesSummaryReport = lazy(() => import('./components/modules/reports/sales-summary/SalesSummaryReport'));
const LedgerWithProduct = lazy(() => import('./components/modules/reports/ledger-with-product/LedgerWithProduct'));
const CollectionSheet = lazy(() => import('./components/modules/reports/somity/CollectionSheet'));
const MonthlyReport = lazy(() => import('./components/modules/reports/somity/MonthlyReport'));
const EmployeeCollection = lazy(() => import('./components/modules/reports/somity/EmployeeCollection'));
const BranchTransfer = lazy(() => import('./components/modules/warehouse-transfer/WarehouseTransfer'));
const WarehouseReceived = lazy(() => import('./components/modules/warehouse-received/WarehouseReceived'));
const BranchTransferReport = lazy(() => import('./components/modules/reports/branch-transfer-report/BranchTransferReport'));
const BranchReceiveReport = lazy(() => import('./components/modules/reports/branch-receive-report/BranchReceiveReport'));
const BranchTransferListReport = lazy(() => import('./components/modules/reports/branch-transfer-list/BranchTransferListReport'));
const BranchReceiveListReport = lazy(() => import('./components/modules/reports/branch-receive-list/BranchReceiveListReport'));
const BranchStockReport = lazy(() => import('./components/modules/reports/branch-stock-report/BranchStockReport'));
const MaterialIssue = lazy(() => import('./components/modules/material-issue/MaterialIssue'));
const MaterialIssueListPage = lazy(() => import('./components/modules/material-issue/MaterialIssueListPage'));
const MaterialIssueProductWiseReport = lazy(() => import('./components/modules/material-issue/MaterialIssueProductWiseReport'));
const MaterialIssueSummaryReport = lazy(() => import('./components/modules/material-issue/MaterialIssueSummaryReport'));
const ProductOut = lazy(() => import('./components/modules/product-out/ProductOut'));
const ProductOutReason = lazy(() => import('./components/modules/product-out/ProductOutReason'));
const ProductOutReport = lazy(() => import('./components/modules/product-out/ProductOutReport'));
const ProductIn = lazy(() => import('./components/modules/product-in/ProductIn'));
const ProductInReason = lazy(() => import('./components/modules/product-in/ProductInReason'));
const ProductInReport = lazy(() => import('./components/modules/product-in/ProductInReport'));
const ProductionEntry = lazy(() => import('./components/modules/production/ProductionEntry'));
const Recipe = lazy(() => import('./components/modules/production/Recipe'));
const ProductionSales = lazy(() => import('./components/modules/production/ProductionSales'));
const ProductionPurchase = lazy(() => import('./components/modules/production/ProductionPurchase'));
const ProductionSalesReturn = lazy(() => import('./components/modules/production/ProductionSalesReturn'));
const ProductionScheme = lazy(() => import('./components/modules/production/ProductionScheme'));
const FreeGoodsReport = lazy(() => import('./components/modules/production/FreeGoodsReport'));
const ExpiryReport = lazy(() => import('./components/modules/production/ExpiryReport'));
const PurchaseAdvance = lazy(() => import('./components/modules/purchase-advance/PurchaseAdvance'));
const ProductionRegister = lazy(() => import('./components/modules/production/ProductionRegister'));
const BatchCosting = lazy(() => import('./components/modules/production/BatchCosting'));
const ImportFiles = lazy(() => import('./components/modules/import/ImportFiles'));
const ImportFile = lazy(() => import('./components/modules/import/ImportFile'));
const ImportDashboard = lazy(() => import('./components/modules/import/ImportDashboard'));
const ImportHsCodes = lazy(() => import('./components/modules/import/ImportHsCodes'));
const ImportSettings = lazy(() => import('./components/modules/import/ImportSettings'));
const ImportRegisterReport = lazy(() => import('./components/modules/import/reports/ImportRegisterReport'));
const LandedCostSheet = lazy(() => import('./components/modules/import/reports/LandedCostSheet'));
const ImportDueReport = lazy(() => import('./components/modules/import/reports/ImportDueReport'));
const ImportLcStatusReport = lazy(() => import('./components/modules/import/reports/ImportLcStatusReport'));
const ImportEstimateVsActualReport = lazy(() => import('./components/modules/import/reports/ImportEstimateVsActualReport'));
const ImportProductHistoryReport = lazy(() => import('./components/modules/import/reports/ImportProductHistoryReport'));
const ImportSupplierLeadTimeReport = lazy(() => import('./components/modules/import/reports/ImportSupplierLeadTimeReport'));
const QuotationList = lazy(() => import('./components/modules/quotation/QuotationList'));
const QuotationForm = lazy(() => import('./components/modules/quotation/QuotationForm'));
const QuotationView = lazy(() => import('./components/modules/quotation/QuotationView'));
const QuotationSettings = lazy(() => import('./components/modules/quotation/QuotationSettings'));
const QuotationRegister = lazy(() => import('./components/modules/quotation/reports/QuotationRegister'));
const ConversionSummary = lazy(() => import('./components/modules/quotation/reports/ConversionSummary'));
const ExpiringSoon = lazy(() => import('./components/modules/quotation/reports/ExpiringSoon'));
const HalkhataList = lazy(() => import('./components/modules/halkhata/HalkhataList'));
const HalkhataForm = lazy(() => import('./components/modules/halkhata/HalkhataForm'));
const HalkhataInvite = lazy(() => import('./components/modules/halkhata/HalkhataInvite'));
const HalkhataReport = lazy(() => import('./components/modules/halkhata/HalkhataReport'));
const ZakatReport = lazy(() => import('./components/modules/zakat/ZakatReport'));
const LpgDashboard = lazy(() => import('./components/modules/lpg/LpgDashboard'));
const LpgCylinders = lazy(() => import('./components/modules/lpg/LpgCylinders'));
const LpgExchangeSettings = lazy(() => import('./components/modules/lpg/LpgExchangeSettings'));
const LpgOpeningStock = lazy(() => import('./components/modules/lpg/LpgOpeningStock'));
const LpgOwedOpening = lazy(() => import('./components/modules/lpg/LpgOwedOpening'));
const LpgSaleForm = lazy(() => import('./components/modules/lpg/LpgSaleForm'));
const LpgPurchaseForm = lazy(() => import('./components/modules/lpg/LpgPurchaseForm'));
const LpgAdjustForm = lazy(() => import('./components/modules/lpg/LpgAdjustForm'));
const LpgVoucherList = lazy(() => import('./components/modules/lpg/LpgVoucherList'));
const LpgVoucherView = lazy(() => import('./components/modules/lpg/LpgVoucherView'));
const LpgStockReport = lazy(() => import('./components/modules/lpg/reports/LpgStockReport'));
const LpgOtherBrandEmpties = lazy(() => import('./components/modules/lpg/reports/LpgOtherBrandEmpties'));
const LpgOwedReport = lazy(() => import('./components/modules/lpg/reports/LpgOwedReport'));
const LpgDailySales = lazy(() => import('./components/modules/lpg/reports/LpgDailySales'));
const LpgCylinderLedger = lazy(() => import('./components/modules/lpg/reports/LpgCylinderLedger'));
const SendSms = lazy(() => import('./components/modules/sms/SendSms'));
const SmsTemplateList = lazy(() => import('./components/modules/sms/SmsTemplateList'));
const SmsTemplateCreate = lazy(() => import('./components/modules/sms/SmsTemplateCreate'));
const SmsTemplateEdit = lazy(() => import('./components/modules/sms/SmsTemplateEdit'));
import RequireSubscription from './components/auth/RequireSubscription';
const Pricing = lazy(() => import('./components/modules/subscription/Pricing'));
const MySubscription = lazy(() => import('./components/modules/subscription/MySubscription'));
const PaymentSubmit = lazy(() => import('./components/modules/subscription/PaymentSubmit'));
const BillingHistory = lazy(() => import('./components/modules/subscription/BillingHistory'));
const SubscriptionAdmin = lazy(() => import('./components/modules/subscription/SubscriptionAdmin'));
const OnboardingIncomplete = lazy(() => import('./components/modules/subscription/OnboardingIncomplete'));
const ProblemReports = lazy(() => import('./components/modules/support/ProblemReports'));
const AdminNotifications = lazy(() => import('./components/modules/admin-notifications/AdminNotifications'));
const AdminInAppMessages = lazy(() => import('./components/modules/in-app-messages/AdminInAppMessages'));
const AdminInAppMessageForm = lazy(() => import('./components/modules/in-app-messages/AdminInAppMessageForm'));
const BusinessType = lazy(() => import('./components/modules/business-type/BusinessType'));
const Tenants = lazy(() => import('./components/modules/server-management/Tenants'));
const UserActivity = lazy(() => import('./components/modules/server-management/UserActivity'));
const Billing = lazy(() => import('./components/modules/server-management/Billing'));
const Announcements = lazy(() => import('./components/modules/server-management/Announcements'));
const ServerHealthPage = lazy(() => import('./components/modules/server-management/ServerHealthPage'));
const InventorySystem = lazy(() => import('./components/modules/inventory-system/InventorySystem'));
const TutorialVideos = lazy(() => import('./components/modules/tutorial-videos/TutorialVideos'));
const WebsiteTemplates = lazy(() => import('./components/modules/website-templates/WebsiteTemplates'));
const WebsiteTemplateEditor = lazy(() => import('./components/modules/website-templates/WebsiteTemplateEditor'));
const AppVersions = lazy(() => import('./components/modules/app-version/AppVersions'));
const HighlightRules = lazy(() => import('./components/modules/highlight-rules/HighlightRules'));
const SubscriptionPlanList = lazy(() => import('./components/modules/subscription/SubscriptionPlanList'));
const SubscriptionPlanForm = lazy(() => import('./components/modules/subscription/SubscriptionPlanForm'));
import RequireUserQuota from './components/auth/RequireUserQuota';
import RequireBranchQuota from './components/auth/RequireBranchQuota';
const ResellerAdmin = lazy(() => import('./components/modules/reseller/ResellerAdmin'));
const ResellerDashboard = lazy(() => import('./components/modules/reseller/ResellerDashboard'));
const BusinessInsights = lazy(() => import('./components/modules/insights/BusinessInsights'));
const AccountDeletionRequest = lazy(() => import('./pages/AccountDeletion/AccountDeletionRequest'));
const AccountDeletionList = lazy(() => import('./components/modules/account-deletion/AccountDeletionList'));
const AccountDeletionDetail = lazy(() => import('./components/modules/account-deletion/AccountDeletionDetail'));
const HelpPage = lazy(() => import('./components/help/HelpPage'));

/*
 * There is no exempt-company list here any more, and its absence is the point.
 *
 * It used to be `new Set([1])`, mirroring PLATFORM_COMPANY_IDS on the API. But
 * every tenant has its own database -- aftradingdb, krfdb, sonycybernetdb, a
 * dozen more -- and inside each one the customer IS company 1. So the list that
 * was meant to exempt the platform exempted every customer there is, and no
 * company was ever stopped for not paying.
 *
 * Whether a company is metered is now decided in one place, SubscriptionGate on
 * the API, and set per deployment with SUBSCRIPTION_EXEMPT_COMPANY_IDS in .env.
 * The browser reads the verdict; it does not hold an opinion of its own.
 */




function App() {
  const dispatch = useDispatch();

  const { isLoggedIn, isLoading, me } = useSelector((s: any) => s.auth);
  const currentBranch = useSelector((s: any) => s.branchList);
  const companyName = currentBranch?.currentBranch?.company?.name;
  const settings = useSelector((s: any) => s.settings);
  // Same sources, same order as the sidebar logo, so the tab shows what it shows.
  const companyLogo =
    settings?.data?.company?.company_logo || currentBranch?.currentBranch?.company?.company_logo;
  const companyLogoDark =
    settings?.data?.company?.company_logo_dark ||
    currentBranch?.currentBranch?.company?.company_logo_dark;
  const subscription = useSelector((s: any) => s.subscription);

  const userPermissions = settings?.data?.permissions ?? [];
  const permissionsLoading = settings?.loading ?? false;
  const userCreatePermissions = ['all.user.create', 'user.create', 'user.store', 'all.user.add'];
  const subscriptionSafeRoutes = [
    routes.my_subscription,
    routes.subscription_pricing,
    routes.subscription_payment_submit,
    routes.subscription_billing_history,
  ];


  useEffect(() => {
    dispatch(authCheck());
  }, []);

  // The colours and the control height this user chose for themselves, put on
  // the root element as soon as the session settings arrive. Everything below
  // is already reading those variables, so nothing else has to know about it.
  useUserTheme(settings?.data?.user);

  // And the language: <html lang/dir/data-lang> and the i18n labels, from the
  // user's choice, the branch default and the company's local language. A
  // side effect only; the header pill reads the same hook on its own.
  useLanguage();

  // The size this branch reads at (Branch Settings -> Language Settings). One
  // root percentage, so every rem-based size in the app moves together.
  useFontScale(settings?.data?.branch?.id, settings?.data?.branch?.font_scale);



  return (
    <>
      <BrowserRouter>
        {/* You can show loader if needed: */}
        {/* {currentBranch.loading && <Loader />} */}
        {/* Favicon */}
        <FaviconUpdater
          companyName={companyName || settings?.data?.company?.name}
          companyLogo={companyLogo}
          companyLogoDark={companyLogoDark}
        />
        {/* Outermost: screens outside a layout (sign in, register) load lazily too. */}
        <Suspense fallback={<Loader />}>
        <Routes>
          {/* Customer Section */}
          {/* <Route path="/customer" element={<CustomerLayout isLoggedIn={isLoggedIn} isLoading={isLoading} />}> */}
          <Route path="/customer" element={<CustomerLayout />}>
            <Route path={routes.customerHome} element={<CustomerDashboard />} />
            <Route path={routes.customerChangePassword} element={<CustomerChangePassword />} />
          </Route>

          {/* Admin + Authenticated User Section */}
          <Route path="/" element={<DefaultLayout isLoggedIn={isLoggedIn} isLoading={isLoading} user={me} />}>
            <Route path={routes.subscription_pricing} element={<Pricing />} />
            <Route path={routes.my_subscription} element={<MySubscription />} />
            <Route path={routes.subscription_payment_submit} element={<PaymentSubmit />} />
            <Route path={routes.subscription_billing_history} element={<BillingHistory />} />

            <Route
              element={
                <RequireSubscription
                  loading={subscription.loadingCurrent}
                  initialized={subscription.initialized}
                  error={subscription.error}
                  current={subscription.current}
                  allowedPaths={subscriptionSafeRoutes}
                  // User 1 (the owner) is never locked out; the API agrees.
                  bypass={Number(me?.id) === 1}
                />
              }
            >
              <Route path={routes.main} element={<DashboardIndex />} />
              <Route path={routes.dashboard} element={<DashboardIndex />} />
              <Route path={routes.profile} element={<Profile />} />
              {/* One's own working branch, like the password below it:
                  personal, so it carries no permission. */}
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['switch.branch']} loading={permissionsLoading} />}>
                <Route path={routes.switch_branch} element={<SwitchBranch />} />
                <Route path={routes.office_hours} element={<OfficeHours />} />
              </Route>
              <Route path={routes.my_devices} element={<MyDevices />} />
              {/* The manual. Its own key, help.view (2026-11-11), seeded onto
                  every role by the patch. */}
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['help.view']} loading={permissionsLoading} />}>
                <Route path={routes.help} element={<HelpPage />} />
              </Route>
              {/* One's own password, like the devices above it: personal, so
                  it carries no permission. Another user's is on User Edit. */}
              <Route path={routes.change_password} element={<ChangePassword />} />
              <Route path={routes.my_tasks} element={<MyTasks />} />
              {/* Arranging one's own sidebar. Its own key, menu.arrangement
                  (2026-11-11), seeded onto every role by the patch. */}
              {/* Admin → Settings as tabs. */}
              <Route element={<RouteTabs tabs={ADMIN_SETTINGS_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['group.report.setup']} loading={permissionsLoading} />}>
                  <Route path={routes.group_report_setup} element={<GroupReportSetup />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['highlight.rules']} loading={permissionsLoading} />}>
                  <Route path={routes.highlight_rules} element={<HighlightRules />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['menu.arrangement']} loading={permissionsLoading} />}>
                  <Route path={routes.menu_arrangement} element={<MenuArrangement />} />
                </Route>
              </Route>
              {/* Platform operator (company 1) admin tools — gated to match sidebar/dropdown menus */}
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['subscription.history']} loading={permissionsLoading} />}>
                <Route path={routes.subscription_admin} element={<SubscriptionAdmin />} />
                <Route path={routes.subscription_onboarding_incomplete} element={<OnboardingIncomplete />} />
              </Route>
              {/* Deletion requests, on their own key account.deletion.manage
                  (2026-11-11). The API's platform.admin is what actually
                  protects the data. */}
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['account.deletion.manage']} loading={permissionsLoading} />}>
                <Route path={routes.account_deletion_admin} element={<AccountDeletionList />} />
                <Route path={routes.account_deletion_admin_detail} element={<AccountDeletionDetail />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['subscription.plans']} loading={permissionsLoading} />}>
                <Route path={routes.subscription_plan_list} element={<SubscriptionPlanList />} />
                <Route path={routes.subscription_plan_entry} element={<SubscriptionPlanForm />} />
                <Route path={routes.subscription_plan_edit} element={<SubscriptionPlanForm />} />
              </Route>
              {/* Its own key, admin.notifications.view (2026-11-11). The API's
                  platform.admin is what actually protects the data. */}
              {/* Admin → Platform as tabs; message and template editors stay full-page.
                  Website Templates' tab shows to the platform admin only (platformOnly). */}
              {/* Server Management: the sidebar is its menu, so no tab bar. */}
              <Route path={routes.tenants} element={<Tenants />} />
              <Route path={routes.user_activity} element={<UserActivity />} />
              <Route path={routes.billing} element={<Billing />} />
              <Route path={routes.announcements} element={<Announcements />} />
              <Route path={routes.server_health} element={<ServerHealthPage />} />
              <Route path={routes.refusal_counts} element={<ProblemReports key="counts" only="counts" />} />
              <Route element={<RouteTabs tabs={PLATFORM_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['reseller.view']} loading={permissionsLoading} />}>
                  <Route path={routes.reseller_admin} element={<ResellerAdmin />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['admin.notifications.view']} loading={permissionsLoading} />}>
                  <Route path={routes.admin_notifications} element={<AdminNotifications />} />
                </Route>
                {/* Same key as Admin Notifications: both are the platform admin's, and the API's platform.admin is what protects the data. */}
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['admin.notifications.view']} loading={permissionsLoading} />}>
                  <Route path={routes.admin_problem_reports} element={<ProblemReports />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['admin.in.app.messages.view']} loading={permissionsLoading} />}>
                  <Route path={routes.admin_in_app_messages} element={<AdminInAppMessages />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['business.create']} loading={permissionsLoading} />}>
                  <Route path={routes.business_types} element={<BusinessType />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['inventory.systems.view']} loading={permissionsLoading} />}>
                  <Route path={routes.inventory_systems} element={<InventorySystem />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['tutorial.videos.manage']} loading={permissionsLoading} />}>
                  <Route path={routes.tutorial_videos} element={<TutorialVideos />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['website.templates.manage']} loading={permissionsLoading} />}>
                  <Route path={routes.website_templates} element={<WebsiteTemplates />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['app.version.manage']} loading={permissionsLoading} />}>
                  <Route path={routes.app_versions} element={<AppVersions />} />
                </Route>
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['admin.in.app.messages.view']} loading={permissionsLoading} />}>
                <Route path={routes.admin_in_app_message_create} element={<AdminInAppMessageForm />} />
                <Route path={routes.admin_in_app_message_edit} element={<AdminInAppMessageForm />} />
              </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['reseller.view', 'subscription.view', 'all.user.view']} loading={permissionsLoading} />}>
                {/* Master website templates (platform admin). The route guard is
                    the same as its neighbours; the API's platform.admin
                    middleware is what actually protects the data. */}
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['website.templates.manage']} loading={permissionsLoading} />}>
                  <Route path={routes.website_template_editor} element={<WebsiteTemplateEditor />} />
                </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['reseller.dashboard.view']} loading={permissionsLoading} />}>
                <Route path={routes.reseller_dashboard} element={<ResellerDashboard />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['business.insights.view']} loading={permissionsLoading} />}>
                <Route path={routes.business_insights} element={<BusinessInsights />} />
              </Route>
              {/* Demo/reference pages — superadmin ('*') only via a sentinel permission nobody is granted */}
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['dev.tools']} loading={permissionsLoading} />}>
                <Route path={routes.calendar} element={<Calendar />} />
                <Route path={routes.formElements} element={<FormElements />} />
                <Route path={routes.formLayout} element={<FormLayout />} />
                <Route path={'hello-bangladesh'} element={<ReportComponent />} />
              </Route>

              {/* Chart of Accounts */}
              {/* Customer & Supplier → Chart of Accounts as tabs; Add/Edit forms stay full-page.
                  Bank Opening keeps its own permission -- it writes a journal voucher. */}
              <Route element={<RouteTabs tabs={COA_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['coa.l1.view']} loading={permissionsLoading} />}>
                  <Route path={routes.coal1_list} element={<CoaL1 />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['coa.l2.view']} loading={permissionsLoading} />}>
                  <Route path={routes.coal2_list} element={<CoaL2 />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['coa.l3.view']} loading={permissionsLoading} />}>
                  <Route path={routes.coal3_list} element={<CoaL3 />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['coa.l4.view']} loading={permissionsLoading} />}>
                  <Route path={routes.coal4_list} element={<CoaL4 />} />
                  <Route path={routes.chart_of_accounts} element={<ChartOfAccounts />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['bank.opening.view']} loading={permissionsLoading} />}>
                  <Route path={routes.account_opening_balance} element={<AccountOpeningBalance />} />
                </Route>
              </Route>
              {/* Customer & Supplier → Customers as tabs. */}
              <Route element={<RouteTabs tabs={PARTY_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['cs.view']} loading={permissionsLoading} />}>
                  <Route path={routes.supplier_customer_list} element={<CustomerSupplier />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['party.opening.edit']} loading={permissionsLoading} />}>
                  <Route path={routes.customer_opening_import} element={<CustomerOpeningImport />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['cs.view']} loading={permissionsLoading} />}>
                  <Route path={routes.area_information} element={<AreaInformation />} />
                  <Route path={routes.area_balance} element={<AreaBalance />} />
                  <Route path={routes.area_collection} element={<AreaCollection />} />
                  <Route path={routes.area_collection_date} element={<AreaCollectionDate />} />
                </Route>
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['coa.l3.view']} loading={permissionsLoading} />}>
                <Route path={routes.coal3_add} element={<AddCoaL3 />} />
                <Route path={routes.coal3_edit} element={<AddCoaL3 />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['coa.l4.view']} loading={permissionsLoading} />}>
                <Route path={routes.coal4_add} element={<AddCoaL4 />} />
                <Route path={routes.coal4_edit} element={<AddCoaL4 />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['cs.view']} loading={permissionsLoading} />}>
                <Route path={routes.supplier_customer_add} element={<AddCustomerSupplier />} />
                <Route path={routes.supplier_customer_edit} element={<EditCustomerSupplier />} />
              </Route>
              {/* party.opening.edit, or cs.edit -- the permission it is seeded
                  from, since the patch creates it without granting it. The
                  server accepts the same two. */}

              {/* UI demo — superadmin ('*') only via a sentinel permission nobody is granted */}
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['dev.tools']} loading={permissionsLoading} />}>
                <Route path={routes.buttons} element={<Buttons />} />
                <Route path={routes.alert} element={<Alerts />} />
              </Route>

              {/* Settings */}
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['branch.view']} loading={permissionsLoading} />}>
                {/* Only the ADD route is quota-checked -- editing an existing
                    branch creates nothing, so it has no seat to be short of. */}
                <Route element={<RequireBranchQuota />}>
                  <Route path={routes.branch_add} element={<AddBranch />} />
                </Route>
                <Route path={routes.branch_edit} element={<AddBranch />} />
                <Route path={routes.company_edit} element={<EditCompany />} />
                {/* The challan layout belongs to a branch, the same as its pad
                    heading and its paper size -- so whoever may see a branch may
                    lay out its paper. */}
                {/* One screen, two papers, a route each.
                    ⚠️ The `key` is what makes `paper` take effect. Both routes
                    render the same component at the same place in the tree, so
                    React reconciles rather than remounts and useState(paper)
                    -- which only runs on mount -- keeps whichever paper was
                    opened first. Going from one route to the other left the
                    heading and the fields on the previous paper. Keyed by the
                    paper, each is a fresh mount. */}
                </Route>
              {/* Admin → Company & Branch as tabs; company/branch Add/Edit forms stay full-page. */}
              <Route element={<RouteTabs tabs={COMPANY_BRANCH_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['company.view']} loading={permissionsLoading} />}>
                  <Route path={routes.company_list} element={<CompanyList />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['branch.view']} loading={permissionsLoading} />}>
                  <Route path={routes.branch_list} element={<BranchList />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['print.template.view']} loading={permissionsLoading} />}>
                  <Route path={routes.print_template_designer} element={<PrintTemplateDesigner key="sales_challan" paper="sales_challan" />} />
                  <Route path={routes.order_template_designer} element={<PrintTemplateDesigner key="sales_order" paper="sales_order" />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['software.information']} loading={permissionsLoading} />}>
                  <Route path={routes.software_info} element={<SoftwareInfo />} />
                </Route>
              </Route>
              {/* The sidebar offers these two on their own permissions, so the
                  guard has to take them or the menu entry only led to
                  /no-access. They are guarded apart from the branch screens
                  above rather than added to that list, which would have handed
                  'company.view' the branch editor as well. */}
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.tracking.settings.view']} loading={permissionsLoading} />}>
                <Route path={routes.product_tracking_settings} element={<ProductTrackingSettings />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.tracking.report.view']} loading={permissionsLoading} />}>
                <Route path={routes.product_financial_statement} element={<ProductFinancialStatement />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.tracking.summary.view']} loading={permissionsLoading} />}>
                  <Route path={routes.product_tracking_summary} element={<ProductTrackingSummary />} />
                </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['company.scheme.view']} loading={permissionsLoading} />}>
                <Route path={routes.company_scheme_receivable} element={<CompanySchemeReceivable />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['company.scheme.receipts.view']} loading={permissionsLoading} />}>
                  <Route path={routes.company_scheme_receipts} element={<CompanySchemeReceipts />} />
                </Route>
              {/* Admin → Users as tabs; Edit User stays full-page. */}
              <Route element={<RouteTabs tabs={USER_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['all.user.view']} loading={permissionsLoading} />}>
                  <Route path={routes.user_list} element={<UserList />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['company.user']} administratorOnly loading={permissionsLoading} />}>
                  <Route path={routes.company_user_list} element={<CompanyUsers />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['online.users']} administratorOnly loading={permissionsLoading} />}>
                  <Route path={routes.online_users} element={<OnlineUsers />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['user.login.log']} administratorOnly loading={permissionsLoading} />}>
                  <Route path={routes.user_login_log} element={<LoginLogReport />} />
                </Route>
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['all.user.view']} loading={permissionsLoading} />}>
                <Route path={routes.user_edit} element={<EditUser user={me} />} />
              </Route>
              {/* Read-only user reports, each on the permission its menu entry
                  checks. Kept out of the block above on purpose: that one also
                  holds user_edit, so widening it would have let somebody whose
                  only permission is 'online.users' edit accounts. */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={userCreatePermissions}
                  loading={permissionsLoading}
                />
              }
            >
              <Route element={<RequireUserQuota />}>
                <Route path={routes.user_add} element={<AddUser />} />
              </Route>
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['installment.create']} loading={permissionsLoading} />}>
              <Route path={routes.installment_list} element={<InstallmentDetails />} />
            </Route>
            {/* Admin → SMS as tabs; template create/edit stay full-page. */}
            <Route element={<RouteTabs tabs={SMS_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['sms.logs']} loading={permissionsLoading} />}>
                <Route path={routes.sms_send} element={<SendSms user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['sms.templates']} loading={permissionsLoading} />}>
                <Route path={routes.sms_template_list} element={<SmsTemplateList />} />
              </Route>
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['sms.templates']} loading={permissionsLoading} />}>
              <Route path={routes.sms_template_create} element={<SmsTemplateCreate />} />
              <Route path={routes.sms_template_edit} element={<SmsTemplateEdit />} />
            </Route>

            <Route element={<RequirePermission permissions={userPermissions} anyOf={['check.register.view']} loading={permissionsLoading} />}>
              <Route path={routes.unit_payment_edit} element={<UnitSalePaymentEdit />} />
              <Route path={routes.unit_payment_entry} element={<UnitSalePaymentEntry />} />
            </Route>

            {/* Day Close */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['dayclose.jumpdate']} loading={permissionsLoading} />}>
              <Route path={routes.day_jump} element={<JumpDate />} />
            </Route>

            {/* Category */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['category.view']} loading={permissionsLoading} />}>
              <Route path={routes.category_create} element={<AddCategory />} />
              <Route path={routes.category_edit} element={<EditCategory />} />
            </Route>


            {/* The archive of an old Old ERP, read-only: search a customer
                by name or mobile, open their card, open the bill, print it.
                Nothing on it writes and nothing of it reaches the ledger. */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['legacy.record.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.legacy_record} element={<LegacyRecordSearch />} />
            </Route>

            {/* The same client's older install. Its own permission, so access
                to one old system is not access to the other. */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['legacy.old.record.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.legacy_old_record} element={<LegacyOldRecordSearch />} />
            </Route>

            {/* The old shop's own 48 accounts, out of the same archive as the
                record above and on the same permission. Read-only: no form,
                no save, and an opening balance they must never carry. */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['legacy.accounts.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.legacy_accounts} element={<LegacyAccounts />} />
            </Route>

            {/* Transactions */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['cash.received.create']} loading={permissionsLoading} />}>
              <Route path={routes.cash_received} element={<CashReceivedIndex />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['due.collection']} loading={permissionsLoading} />}>
              <Route path={routes.due_collection} element={<DueCollection />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['cash.payment.create']} loading={permissionsLoading} />}>
              <Route path={routes.cash_payment} element={<CashPaymentIndex />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['bank.received.create']} loading={permissionsLoading} />}>
              <Route path={routes.bank_receive} element={<BankReceivedIndex />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['bank.payment.create']} loading={permissionsLoading} />}>
              <Route path={routes.bank_payment} element={<BankPaymentIndex />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.loan.create']} loading={permissionsLoading} />}>
              <Route path={routes.employee_loan} element={<EmployeeLoan />} />
            </Route>
            {/* Money handed to staff to buy goods with -- not a loan. */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['purchase.advance.view']} loading={permissionsLoading} />}>
              <Route path={routes.purchase_advance} element={<PurchaseAdvance />} />
            </Route>
            {/* HRM → Loan: balance and ledger as tabs. */}
            <Route element={<RouteTabs tabs={LOAN_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['employee.loan.balance.view']} loading={permissionsLoading} />}>
                <Route path={routes.employee_loan_balance} element={<LoanBalance user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['employee.loan.ledger.view']} loading={permissionsLoading} />}>
                <Route path={routes.employee_loan_ledger} element={<LoanLedger user={me} />} />
              </Route>
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['labour.category.view']} loading={permissionsLoading} />}>
              <Route path={routes.labour_category} element={<LabourCategoryList />} />
              <Route path={routes.labour_category_create} element={<LabourCategoryAdd />} />
              <Route path={`${routes.labour_category_edit}/:id`} element={<LabourCategoryAdd />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['labour.item.view']} loading={permissionsLoading} />}>
              <Route path={routes.labour_item} element={<LabourItemList />} />
              <Route path={routes.labour_item_create} element={<LabourItemAdd />} />
              <Route path={`${routes.labour_item_edit}/:id`} element={<LabourItemAdd />} />
            </Route>
            {/*
              Hotel setup. Any one of the four opens the screen, because the
              tabs inside it check nothing further -- holding only
              hotel.room.type.view has to be enough to reach the tab it gates,
              or that permission names a screen its holder can never see.
            */}
            {/*
              Fixed assets -- the categories and the register on one screen.
              Either permission opens it: whoever keeps the register needs to
              see the rates their assets wear out at, and whoever sets the rates
              needs to see what is filed under them. The screen itself draws
              only the tabs the holder can use.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['asset.category.view', 'asset.register.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.asset_setup} element={<AssetSetup user={me} />} />
            </Route>

            {/*
              Ticking the bank statement off against the books. Its own
              permission rather than the bank voucher ones: reconciling is a
              monthly checking job, and reaching it through the voucher
              permissions would mean giving whoever does it the right to write
              vouchers as well.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['bank.reconciliation.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.bank_reconciliation} element={<BankReconciliation />} />
            </Route>

            {/*
              The cheque register. ⚠️ cheque.register.view, NOT
              check.register.view -- the latter gates the real estate module's
              own instalment-cheque screen, and one key for both would open each
              to the other's holder.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['cheque.register.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.cheque_register} element={<ChequeRegister />} />
            </Route>

            {/* Who owes what, and for how long. Reading only. */}

            {/*
              Closing the year. Its own permission, and the heaviest of the four
              accounts keys: it empties every profit and loss head into capital
              and settles what the year earned.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['year.closing.run']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.year_closing} element={<YearClosing user={me} />} />
            </Route>

            {/* What was meant to be spent, against what was. */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['budget.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.budget} element={<BudgetScreen user={me} />} />
            </Route>

            {/* Who changed which voucher, and when. Reading only. */}

            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={[
                    'hotel.building.view',
                    'hotel.floor.view',
                    'hotel.room.type.view',
                    'hotel.resource.view',
                  ]}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.hotel_setup} element={<HotelSetup user={me} />} />
            </Route>
            {/*
              Bookings are gated on their own permission, not on the setup four.
              A front desk books rooms and has no business editing the building
              list, and the manager who describes the property may never take a
              booking. Two different jobs, two different permissions.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['hotel.booking.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route element={<RouteTabs tabs={HOTEL_BOOKING_TABS} />}>
                <Route path={routes.hotel_bookings} element={<BookingsScreen user={me} />} />
                <Route path={routes.hotel_settled_bookings} element={<BookingsScreen user={me} settled />} />
              </Route>
              {/*
                Taking a booking and changing one are the same page, told apart
                by whether an id is on the end -- the same shape as check-in,
                the bill and check-out, and under the same permission as the
                list it is reached from.
              */}
              <Route
                path={routes.hotel_booking_new}
                element={<BookingFormScreen user={me} />}
              />
              <Route
                path={`${routes.hotel_booking_edit}/:id`}
                element={<BookingFormScreen user={me} />}
              />
              <Route
                path={routes.hotel_hall_bookings}
                element={<HallBookingScreen user={me} />}
              />
            </Route>
            {/*
              Checking in is gated apart from taking a booking. Releasing and
              recording are different jobs at different hours -- the telephone is
              answered by one person, the desk manned by another.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['hotel.booking.allot']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route
                path={`${routes.hotel_booking_check_in}/:id`}
                element={<AllotmentScreen />}
              />
            </Route>
            {/*
              The bill is gated apart again. Reading what a guest owes is
              something anybody at the desk does; a property large enough to have
              a cashier keeps taking money to one person. hotel.folio.bill is
              checked separately by the server on every write.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['hotel.folio.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route
                path={`${routes.hotel_booking_folio}/:id`}
                element={<FolioScreen />}
              />
            </Route>
            {/*
              Ending a stay is gated apart from reading the bill, and apart from
              taking money for it. It is the one screen in the module that
              RELEASES INVENTORY -- a stay ended by mistake puts beds back on
              the market that somebody is still asleep in. A property where the
              cashier and the person handed the key are one grants both and
              loses nothing.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['hotel.booking.checkout']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route
                path={`${routes.hotel_booking_check_out}/:id`}
                element={<CheckOutScreen />}
              />
            </Route>
            {/*
              Hotel reports -- who was in the building, and what came in.

              Its own permission, and a READING one. A report is read by an
              owner, a manager or an auditor, none of whom needs to be able to
              take a booking -- and the register in particular names every guest
              with their NID against them, which a property may reasonably want
              in one person's hands and nobody else's.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['hotel.report.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.hotel_reports} element={<HotelReports />} />
            </Route>
            {/*
              Booking-wise due. On hotel.booking.view, like the API route it
              reads: the desk that can open a folio can see who is still owing.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['hotel.booking.due.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.hotel_booking_due} element={<BookingDueReport />} />
            </Route>
            {/*
              The property over time -- the month, and the tape chart.

              ⚠️ On hotel.booking.view, the SAME permission the availability
              grid reads under. Both show the same nights in a different shape,
              and gating them apart would pretend they reveal something the desk
              cannot already see -- while leaving a property having to grant two
              permissions to show somebody one fact.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['hotel.calendar.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.hotel_calendar} element={<HotelCalendar />} />
            </Route>
            {/*
              Housekeeping -- its own permission, because it is its own job. On
              a property large enough to have a housekeeper this is the ONLY
              hotel permission they need: they have no business in the folio,
              the till or the guest register.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['hotel.housekeeping.view']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.hotel_housekeeping} element={<HousekeepingBoard />} />
            </Route>
            {/* Amenity Issue & Stock, on its own key (2026-11-11). */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['hotel.amenity.issue.view']} loading={permissionsLoading} />}>
              <Route path={routes.hotel_amenity_issue} element={<AmenityIssue />} />
              <Route path={routes.hotel_amenity_issue_new} element={<AmenityIssueForm />} />
            </Route>
              <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['hotel.housekeeping.view']}
                  loading={permissionsLoading}
                />
              }
            >
            </Route>
            {/*
              Buying what the hotel is furnished with -- beds, chairs, a
              generator. It saves an ordinary cash payment voucher (see
              AssetPurchaseController); CASH only so far, with bank and credit
              still to come.

              Its own key, hotel.accounts.transaction.create -- the same one
              the menu entry and AssetPurchaseController ask for.
            */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['hotel.accounts.transaction.create']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.hotel_asset_purchase} element={<HotelAssetPurchase />} />
            </Route>
            {/* Received Entry and Payment Entry are general Transaction features
                now, each behind its own key. They keep their hotel URLs, but no
                Hotel permission is asked for: a shop that never ran a hotel can
                still be given the receipt and payment books. */}
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['payment.entry.create']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.hotel_payment_entry} element={<HotelPaymentEntry />} />
            </Route>
            <Route
              element={
                <RequirePermission
                  permissions={userPermissions}
                  anyOf={['received.entry.create']}
                  loading={permissionsLoading}
                />
              }
            >
              <Route path={routes.hotel_received_entry} element={<HotelReceivedEntry />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['journal.create']} loading={permissionsLoading} />}>
              <Route path={routes.journal} element={<Journal />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['interbranch.transfer.view']} loading={permissionsLoading} />}>
              <Route path={routes.inter_branch} element={<InterBranchTransfers user={me} />} />
            </Route>
            {/* Production (Manufacturing). The screens are additionally GATED
                BY THE BRANCH SERVER-SIDE -- the menu hides them off a
                non-manufacturing branch, and the API refuses them there too
                (ProductionController::ensureProductionBranch). */}
            <Route element={<RouteTabs tabs={PRODUCTION_TRX_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['production.create']} loading={permissionsLoading} />}>
                <Route path={routes.production_entry} element={<ProductionEntry />} />
                <Route path={routes.production_sales} element={<ProductionSales />} />
                <Route path={routes.production_purchase} element={<ProductionPurchase />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['production.sales.return.create']} loading={permissionsLoading} />}>
                <Route path={routes.production_sales_return} element={<ProductionSalesReturn />} />
              </Route>
            </Route>
            <Route element={<RouteTabs tabs={PRODUCTION_SETUP_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['production.view']} loading={permissionsLoading} />}>
                <Route path={routes.production_recipe} element={<Recipe />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['production.create']} loading={permissionsLoading} />}>
                <Route path={routes.production_scheme} element={<ProductionScheme />} />
              </Route>
            </Route>
            <Route element={<RouteTabs tabs={PRODUCTION_REPORT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['production.report.view']} loading={permissionsLoading} />}>
                <Route path={routes.production_register} element={<ProductionRegister />} />
                <Route path={routes.production_free_goods} element={<FreeGoodsReport />} />
                <Route path={routes.production_expiry} element={<ExpiryReport />} />
              </Route>
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['production.report.view']} loading={permissionsLoading} />}>
              <Route path={routes.production_costing} element={<BatchCosting />} />
            </Route>
            {/* Import Management. Gated by the branch's Import Module switch too:
                the menu hides it, and the API refuses it there. */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['import.file.view']} loading={permissionsLoading} />}>
              <Route path={routes.import_file_list} element={<ImportFiles />} />
              <Route path={routes.import_file_edit} element={<ImportFile />} />
              <Route path={routes.import_dashboard} element={<ImportDashboard />} />
              <Route path={routes.import_hs_code} element={<ImportHsCodes />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['import.file.create']} loading={permissionsLoading} />}>
              <Route path={routes.import_file_new} element={<ImportFile />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['import.setup']} loading={permissionsLoading} />}>
              <Route path={routes.import_settings} element={<ImportSettings />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['import.report']} loading={permissionsLoading} />}>
              <Route path={routes.import_report_register} element={<ImportRegisterReport />} />
              <Route path={routes.import_report_landed_cost} element={<LandedCostSheet />} />
              <Route path={routes.import_report_due} element={<ImportDueReport />} />
              <Route path={routes.import_report_lc_status} element={<ImportLcStatusReport />} />
              <Route path={routes.import_report_estimate_vs_actual} element={<ImportEstimateVsActualReport />} />
              <Route path={routes.import_report_product_history} element={<ImportProductHistoryReport />} />
              <Route path={routes.import_report_supplier_lead_time} element={<ImportSupplierLeadTimeReport />} />
            </Route>

            {/* Zakat: its own menu. Gated by the branch's Zakat module switch too
                (DefaultLayout via MENU_ROUTES; the API refuses it). */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['zakat.view']} loading={permissionsLoading} />}>
              <Route path={routes.zakat_report} element={<ZakatReport />} />
            </Route>

            {/* Digital Halkhata: its own menu. Gated by the branch's Halkhata module
                switch too (DefaultLayout via MENU_ROUTES; the API refuses it). */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['halkhata.view']} loading={permissionsLoading} />}>
              <Route path={routes.halkhata_list} element={<HalkhataList />} />
              <Route path={routes.halkhata_report} element={<HalkhataReport />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['halkhata.manage']} loading={permissionsLoading} />}>
              <Route path={routes.halkhata_new} element={<HalkhataForm />} />
              <Route path={routes.halkhata_edit} element={<HalkhataForm />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['halkhata.send']} loading={permissionsLoading} />}>
              <Route path={routes.halkhata_invite} element={<HalkhataInvite />} />
            </Route>

            {/* Quotation: its own menu. Gated by the branch's Quotation module
                switch too (DefaultLayout via MENU_ROUTES; the API refuses it). */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['quotation.view']} loading={permissionsLoading} />}>
              <Route path={routes.quotation_list} element={<QuotationList />} />
              <Route path={routes.quotation_view} element={<QuotationView />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['quotation.create']} loading={permissionsLoading} />}>
              <Route path={routes.quotation_new} element={<QuotationForm />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['quotation.edit']} loading={permissionsLoading} />}>
              <Route path={routes.quotation_edit} element={<QuotationForm />} />
              <Route path={routes.quotation_settings} element={<QuotationSettings />} />
              <Route path={routes.quotation_print_designer} element={<PrintTemplateDesigner key="quotation" paper="quotation" />} />
            </Route>
            <Route element={<RouteTabs tabs={QUOTATION_REPORT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['quotation.report']} loading={permissionsLoading} />}>
                <Route path={routes.quotation_report_register} element={<QuotationRegister />} />
                <Route path={routes.quotation_report_conversion} element={<ConversionSummary />} />
                <Route path={routes.quotation_report_expiring} element={<ExpiringSoon />} />
              </Route>
            </Route>

            {/* LPG Business: its own menu. Gated by the branch's LPG Business
                module switch too (DefaultLayout via MENU_ROUTES; the API refuses it). */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['lpg.view']} loading={permissionsLoading} />}>
              <Route path={routes.lpg_dashboard} element={<LpgDashboard />} />
            </Route>
            <Route element={<RouteTabs tabs={LPG_SETUP_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['lpg.setup']} loading={permissionsLoading} />}>
                <Route path={routes.lpg_cylinders} element={<LpgCylinders />} />
                <Route path={routes.lpg_exchange_settings} element={<LpgExchangeSettings />} />
                <Route path={routes.lpg_opening_stock} element={<LpgOpeningStock />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['lpg.adjust']} loading={permissionsLoading} />}>
                <Route path={routes.lpg_owed_opening} element={<LpgOwedOpening />} />
              </Route>
            </Route>
            <Route element={<RouteTabs tabs={LPG_TRX_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['lpg.sale']} loading={permissionsLoading} />}>
                <Route path={routes.lpg_sale} element={<LpgSaleForm />} />
                <Route path={routes.lpg_sale_edit} element={<LpgSaleForm />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['lpg.purchase']} loading={permissionsLoading} />}>
                <Route path={routes.lpg_purchase} element={<LpgPurchaseForm />} />
                <Route path={routes.lpg_purchase_edit} element={<LpgPurchaseForm />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['lpg.adjust']} loading={permissionsLoading} />}>
                <Route path={routes.lpg_empty_received} element={<LpgAdjustForm key="empty_received" kind="empty-received" />} />
                <Route path={routes.lpg_empty_received_edit} element={<LpgAdjustForm key="empty_received" kind="empty-received" />} />
                <Route path={routes.lpg_empty_returned} element={<LpgAdjustForm key="empty_returned" kind="empty-returned" />} />
                <Route path={routes.lpg_empty_returned_edit} element={<LpgAdjustForm key="empty_returned" kind="empty-returned" />} />
                <Route path={routes.lpg_damaged} element={<LpgAdjustForm key="damaged" kind="damaged" />} />
                <Route path={routes.lpg_damaged_edit} element={<LpgAdjustForm key="damaged" kind="damaged" />} />
                <Route path={routes.lpg_swap} element={<LpgAdjustForm key="swap" kind="swap" />} />
                <Route path={routes.lpg_swap_edit} element={<LpgAdjustForm key="swap" kind="swap" />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['lpg.view']} loading={permissionsLoading} />}>
                <Route path={routes.lpg_vouchers} element={<LpgVoucherList />} />
                <Route path={routes.lpg_voucher_view} element={<LpgVoucherView />} />
              </Route>
            </Route>
            <Route element={<RouteTabs tabs={LPG_REPORT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['lpg.report']} loading={permissionsLoading} />}>
                <Route path={routes.lpg_report_stock} element={<LpgStockReport />} />
                <Route path={routes.lpg_report_other_brand_empties} element={<LpgOtherBrandEmpties />} />
                <Route path={routes.lpg_report_customer_owed} element={<LpgOwedReport key="customer" side="customer" />} />
                <Route path={routes.lpg_report_company_owed} element={<LpgOwedReport key="company" side="company" />} />
                <Route path={routes.lpg_report_daily_sales} element={<LpgDailySales />} />
                <Route path={routes.lpg_report_cylinder_ledger} element={<LpgCylinderLedger />} />
              </Route>
            </Route>

            {/* Branch Transfer as four tab groups. */}
            <Route element={<RouteTabs tabs={BT_TRANSFER_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['branch.issue.create']} loading={permissionsLoading} />}>
                <Route path={routes.branch_transfer} element={<BranchTransfer user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['branch.received.create']} loading={permissionsLoading} />}>
                <Route path={routes.branch_received} element={<WarehouseReceived />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['branch.issue.list.view']} loading={permissionsLoading} />}>
                <Route path={routes.report_branch_transfer_list} element={<BranchTransferListReport />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['branch.received.list.view']} loading={permissionsLoading} />}>
                <Route path={routes.report_branch_receive_list} element={<BranchReceiveListReport />} />
              </Route>
            </Route>
            <Route element={<RouteTabs tabs={BT_REPORT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['branch.transfer.create']} loading={permissionsLoading} />}>
                <Route path={routes.report_branch_transfer} element={<BranchTransferReport user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['branch.received.report.view']} loading={permissionsLoading} />}>
                <Route path={routes.report_branch_receive} element={<BranchReceiveReport user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['branch.stock.view']} loading={permissionsLoading} />}>
                <Route path={routes.report_branch_stock} element={<BranchStockReport user={me} />} />
              </Route>
            </Route>
            <Route element={<RouteTabs tabs={BT_PRODUCT_OUT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['material.issue.create']} loading={permissionsLoading} />}>
                <Route path={routes.material_issue} element={<MaterialIssue />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['asset.issue.view']} loading={permissionsLoading} />}>
                <Route path={routes.material_issue_list} element={<MaterialIssueListPage />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['material.issue.create']} loading={permissionsLoading} />}>
                <Route path={routes.material_issue_product_wise_report} element={<MaterialIssueProductWiseReport />} />
                <Route path={routes.material_issue_summary_report} element={<MaterialIssueSummaryReport />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.out.create']} loading={permissionsLoading} />}>
                <Route path={routes.product_out} element={<ProductOut />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.out.report.view']} loading={permissionsLoading} />}>
                <Route path={routes.product_out_report} element={<ProductOutReport />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.out.reason.manage']} loading={permissionsLoading} />}>
                <Route path={routes.product_out_reason} element={<ProductOutReason />} />
              </Route>
            </Route>
            <Route element={<RouteTabs tabs={BT_PRODUCT_IN_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.in.create']} loading={permissionsLoading} />}>
                <Route path={routes.product_in} element={<ProductIn />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.in.report.view']} loading={permissionsLoading} />}>
                <Route path={routes.product_in_report} element={<ProductInReport />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.in.reason.manage']} loading={permissionsLoading} />}>
                <Route path={routes.product_in_reason} element={<ProductInReason />} />
              </Route>
            </Route>

            {/* Products */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['products.view']} loading={permissionsLoading} />}>
              <Route path={routes.product_create} element={<AddProduct />} />
              <Route path={routes.product_edit} element={<AddProduct />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['brand.list']} loading={permissionsLoading} />}>
                <Route path={routes.brand_create} element={<AddBranding />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.unit']} loading={permissionsLoading} />}>
                <Route path={routes.product_unit_create} element={<AddProductUnit />} />
                <Route path={routes.product_unit_edit} element={<AddProductUnit />} />
              </Route>
            {/* product.opening.edit, or products.edit -- the permission it is
                seeded from, since the patch creates it without granting it.
                The server accepts the same two. */}
            {/* The stock reports and the unit list are offered by the sidebar on
                a permission of their own. They are guarded one screen at a time
                rather than folded into the block above, which also creates and
                edits products -- 'low.stock' is meant to show a report, not to
                open the product editor. */}
            {/* Products menu: three tab pages. Add/Edit forms stay full-page. */}
            <Route element={<RouteTabs tabs={PRODUCT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['products.view']} loading={permissionsLoading} />}>
                <Route path={routes.product_list} element={<Product user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.statement.view']} loading={permissionsLoading} />}>
                <Route path={routes.product_statement} element={<ProductStatement user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.opening.edit']} loading={permissionsLoading} />}>
                <Route path={routes.product_opening_import} element={<ProductOpeningImport />} />
              </Route>
            </Route>
            <Route element={<RouteTabs tabs={CLASSIFICATION_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['category.view']} loading={permissionsLoading} />}>
                <Route path={routes.category_list} element={<Category />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['brand.list']} loading={permissionsLoading} />}>
                <Route path={routes.brand_list} element={<Brands />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product_group.view']} loading={permissionsLoading} />}>
                <Route path={routes.product_group_list} element={<ProductGroup />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['package.size.view']} loading={permissionsLoading} />}>
                <Route path={routes.pack_size_list} element={<PackSize />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.unit']} loading={permissionsLoading} />}>
                <Route path={routes.product_unit_list} element={<ProductUnits />} />
              </Route>
            </Route>
            <Route element={<RouteTabs tabs={STOCK_ALERT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['low.stock']} loading={permissionsLoading} />}>
                <Route path={routes.product_low_stock} element={<LowStockProducts />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['negative.stock']} loading={permissionsLoading} />}>
                <Route path={routes.product_negative_stock} element={<NegativeStockProducts />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['slow.moving']} loading={permissionsLoading} />}>
                <Route path={routes.product_slow_moving} element={<SlowMovingProducts />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['warehouse.difference']} loading={permissionsLoading} />}>
                <Route path={routes.product_warehouse_difference} element={<WarehouseDifferenceProducts />} />
              </Route>
            </Route>

            {/* Reports */}
            {/* The same money, laid out as the paper double-column book.
                Its own key, bankbook.view -- the one the menu asks for. */}
            {/* The day's paper day book. Its own key, daily.accounts.book. */}
            {/* Who recommended a sale. Its own permission, because the shop
                keeps this list and the customer is never shown it. */}
            {/* Financial Statement as four tab groups. Every statement keeps
                the route and the permission guard it had; each group's tab
                bar only puts its statements on one page. The order is the
                group's order in tabGroups, and the user's drag order overrides it. */}
            {/* Profit Analysis */}
            <Route element={<RouteTabs tabs={FIN_PROFIT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['productwise.profit']} loading={permissionsLoading} />}>
                <Route path={routes.product_profit_loss} element={<ProductProfitLoss user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['productwise.profit.summary']} loading={permissionsLoading} />}>
                <Route path={routes.product_profit_summary} element={<ProductProfitSummary user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['invoice.wise.profit']} loading={permissionsLoading} />}>
                <Route path={routes.invoice_wise_profit} element={<InvoiceWiseProfit user={me} />} />
              </Route>
            </Route>
            {/* Periodic Statements */}
            <Route element={<RouteTabs tabs={FIN_PERIODIC_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['profit.loss.date.wise']} loading={permissionsLoading} />}>
                <Route path={routes.profit_loss_date_wise} element={<ProfitLossDateWise user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['monthly.statement']} loading={permissionsLoading} />}>
                <Route path={routes.monthly_statement} element={<MonthlyStatement user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['expense.report']} loading={permissionsLoading} />}>
                <Route path={routes.expense_report} element={<ExpenseReport user={me} />} />
              </Route>
            </Route>
            {/* Trial Balance */}
            <Route element={<RouteTabs tabs={FIN_TRIAL_BALANCE_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['trial.balance.l4']} loading={permissionsLoading} />}>
                <Route path={routes.trial_balance_level4} element={<TrialBalanceLevel4 user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['trial.balance.l3']} loading={permissionsLoading} />}>
                <Route path={routes.trial_balance_level3} element={<TrialBalanceLevel3 user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['trial.balance']} loading={permissionsLoading} />}>
                <Route path={routes.trial_balance} element={<TrialBalanceLevel4 user={me} />} />
              </Route>
            </Route>
            {/* Final Accounts */}
            <Route element={<RouteTabs tabs={FIN_FINAL_ACCOUNTS_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['profit.loss']} loading={permissionsLoading} />}>
                <Route path={routes.profit_loss} element={<ProfitLoss user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['balancesheet.view']} loading={permissionsLoading} />}>
                <Route path={routes.balance_sheet} element={<BalanceSheet user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['business.summary']} loading={permissionsLoading} />}>
                <Route path={routes.business_summary} element={<BusinessSummary user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['cash.flow.statement']} loading={permissionsLoading} />}>
                <Route path={routes.cash_flow_statement} element={<CashFlowStatement user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['general.ledger']} loading={permissionsLoading} />}>
                <Route path={routes.general_ledger} element={<GeneralLedger user={me} />} />
              </Route>
            </Route>
            {/* Both names are real permissions. The sidebar offers this screen on
                'ledger.details' (the one named for it), so the guard has to admit
                it or that menu entry only ever led to /no-access. 'ledger.customer'
                stays alongside it so nobody who could open this loses it. */}
            {/* Product Statement sits under the Products menu, so it rides the
                same gate that menu does -- a product user need not hold any of
                the ledger permissions above. */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['purchase.ledger']} loading={permissionsLoading} />}>
              {/* Tiles purchase report: the purchase invoices read the way the
                  shop's Excel sheet reads them. Demo data for now. */}
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['purchase.ledger']} loading={permissionsLoading} />}>
              {/* The return ledger under the permission of the ledger it sits
                  beneath: it is the same book read the other way, and a role
                  that may open one may open both. Same rule on the sales side. */}
              </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['sales.ledger']} loading={permissionsLoading} />}>
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['sales.ledger']} loading={permissionsLoading} />}>
              {/* The same permission as the ledger: it is the sales book read
                  another way, and a role that may open one may open both. */}
              </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['group.report']} loading={permissionsLoading} />}>
              </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.stock.view']} loading={permissionsLoading} />}>
              <Route path={routes.report_closing_stock} element={<ClosingStockReport user={me} />} />
            </Route>

            {/* Orders */}
            {/* Reports → Cash & Bank as tabs; each keeps the guard it had. */}
            <Route element={<RouteTabs tabs={REPORT_CASH_BANK_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['cashbook.view']} loading={permissionsLoading} />}>
                <Route path={routes.report_cashbook} element={<CashBook user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['bankbook.view']} loading={permissionsLoading} />}>
                <Route path={routes.report_cashbook_two_column} element={<CashBookTwoColumn user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['daily.accounts.book']} loading={permissionsLoading} />}>
                <Route path={routes.report_daily_account_book} element={<DailyAccountBook user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['bank.book']} loading={permissionsLoading} />}>
                <Route path={routes.report_bankbook} element={<BankBook user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['cash.bank.summery']} loading={permissionsLoading} />}>
                <Route path={routes.cash_bank_received_payment} element={<CashBankReceivedPayment user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['bank.information']} loading={permissionsLoading} />}>
                <Route path={routes.bank_information} element={<BankInformation user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['date.wise.total']} loading={permissionsLoading} />}>
                <Route path={routes.report_date_wise_total} element={<DateWiseData user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['voucher.register']} loading={permissionsLoading} />}>
                <Route path={routes.report_voucher_register} element={<VoucherRegister user={me} />} />
              </Route>
            </Route>
            {/* Reports → Ledger & Due as tabs. */}
            <Route element={<RouteTabs tabs={REPORT_LEDGER_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['ledger.customer']} loading={permissionsLoading} />}>
                <Route path={routes.report_ledger} element={<Ledger user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['ledger.details']} loading={permissionsLoading} />}>
                <Route path={routes.customer_supplier_statement} element={<LedgerWithProduct user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['ledger.labour']} loading={permissionsLoading} />}>
                <Route path={routes.report_labour_ledger} element={<LabourLedger user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['due.list']} loading={permissionsLoading} />}>
                <Route path={routes.report_due_list} element={<DueList user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['ageing.report.view']} loading={permissionsLoading} />}>
                <Route path={routes.ageing_report} element={<AgeingReport />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['group.report']} loading={permissionsLoading} />}>
                <Route path={routes.group_report} element={<GroupPurchaseSales user={me} />} />
              </Route>
            </Route>
            {/* Reports → Purchase & Sales as tabs. */}
            <Route element={<RouteTabs tabs={REPORT_SALES_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['purchase.ledger']} loading={permissionsLoading} />}>
                <Route path={routes.purchase_ledger} element={<PurchaseLedger user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['tiles.purchase.report']} loading={permissionsLoading} />}>
                <Route path={routes.report_tiles_purchase} element={<TilesPurchaseReport />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['sales.ledger']} loading={permissionsLoading} />}>
                <Route path={routes.sales_ledger} element={<SalesLedger user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['purchase.return.ledger']} loading={permissionsLoading} />}>
                <Route path={routes.purchase_return_ledger} element={<ReturnLedger user={me} mode="purchase" />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['sales.return.ledger']} loading={permissionsLoading} />}>
                <Route path={routes.sales_return_ledger} element={<ReturnLedger user={me} mode="sales" />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['customer.sales.report']} loading={permissionsLoading} />}>
                <Route path={routes.report_customer_sales} element={<CustomerSalesReport user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['delivery.report.view']} loading={permissionsLoading} />}>
                <Route path={routes.report_delivery} element={<DeliveryReport />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['sales.referrer']} loading={permissionsLoading} />}>
                <Route path={routes.report_referrer} element={<SalesReferrer user={me} />} />
              </Route>
            </Route>
            {/* Reports → Stock as tabs. */}
            <Route element={<RouteTabs tabs={REPORT_STOCK_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.stock.view']} loading={permissionsLoading} />}>
                <Route path={routes.report_product_stock} element={<ProductStockIndex user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.stock.details']} loading={permissionsLoading} />}>
                <Route path={routes.somity_stock_details} element={<ClosingStockReport user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['godown.stock']} loading={permissionsLoading} />}>
                <Route path={routes.report_godown_stock} element={<GodownStockReport user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['imei.stock']} loading={permissionsLoading} />}>
                <Route path={routes.report_imei_stock} element={<ImeiStock />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.in.out']} loading={permissionsLoading} />}>
                <Route path={routes.product_ledger_data} element={<ProductLedgerData user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.in.out.datewise']} loading={permissionsLoading} />}>
                <Route path={routes.report_date_wise_in_out} element={<DateWiseInOut user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['product.in.out.catwise']} loading={permissionsLoading} />}>
                <Route path={routes.cat_wise_in_out} element={<CatWiseInOut user={me} />} />
              </Route>
            </Route>
            {/* Reports → Installment & Somity as tabs; the two installment reports show on business type 4 only. */}
            <Route element={<RouteTabs tabs={REPORT_INSTALLMENT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['installment.due.view']} loading={permissionsLoading} />}>
                <Route path={routes.due_installment_list} element={<DueInstallment user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['installment.employee.view']} loading={permissionsLoading} />}>
                <Route path={routes.employee_wise_installment} element={<StaffWiseDueInstallment user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['collection.sheet']} loading={permissionsLoading} />}>
                <Route path={routes.somity_collection_sheet} element={<CollectionSheet user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['connected.member.view']} loading={permissionsLoading} />}>
                <Route path={routes.connected_member} element={<ConnectedMember user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['monthly.report']} loading={permissionsLoading} />}>
                <Route path={routes.somity_monthly_report} element={<MonthlyReport user={me} />} />
                <Route path={routes.somity_employee_collection} element={<EmployeeCollection user={me} />} />
              </Route>
            </Route>
            {/* Audit Trail and Mismatch: tabs of VR Settings → Audit. */}
            <Route element={<RouteTabs tabs={VR_AUDIT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['audit.trail.view']} loading={permissionsLoading} />}>
                <Route path={routes.audit_trail} element={<AuditTrail />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['mitch.match']} loading={permissionsLoading} />}>
                <Route path={routes.mitch_match} element={<MitchMatch user={me} />} />
              </Route>
            </Route>
            {/* Admin → Orders: the three lists as tabs; Add/Edit Order stay full-page. */}
            <Route element={<RouteTabs tabs={ORDER_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['order.view']} loading={permissionsLoading} />}>
                <Route path={routes.order_list} element={<Orders />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['order.transaction.view']} loading={permissionsLoading} />}>
                <Route path={routes.order_with_transaction} element={<OrderWithProduct />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['order.avg.price']} loading={permissionsLoading} />}>
                <Route path={routes.order_avg_price} element={<AveragePrice user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['order.view']} loading={permissionsLoading} />}>
                <Route path={routes.order_undelivery} element={<OrdersUndelivery />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['order.transaction.view']} loading={permissionsLoading} />}>
                <Route path={routes.order_delivery_history} element={<OrdersDeliveryHistory />} />
              </Route>
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['order.view']} loading={permissionsLoading} />}>
              <Route path={routes.order_add} element={<AddOrder user={me} />} />
              <Route path={routes.order_edit} element={<AddOrder user={me} />} />
            </Route>

            {/* Utilities */}
            {/* Admin → Uploads as tabs. */}
            <Route element={<RouteTabs tabs={UPLOAD_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['voucher.photo.upload']} loading={permissionsLoading} />}>
                <Route path={routes.image_upload} element={<MultipleImageUpload user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['bulk.photo.upload']} loading={permissionsLoading} />}>
                <Route path={routes.bulk_upload} element={<BulkImageUpload user={me} />} />
              </Route>
            </Route>
            {/* Admin → Daily Control as tabs; the approval audit stays full-page. */}
            <Route element={<RouteTabs tabs={DAILY_CONTROL_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['dayclose.create']} loading={permissionsLoading} />}>
                <Route path={routes.day_close} element={<Dayclose />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['approval.center']} loading={permissionsLoading} />}>
                <Route path={routes.approval_center} element={<ApprovalCenter user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['voucher.approval']} loading={permissionsLoading} />}>
                <Route path={routes.admin_voucher_approval} element={<VoucherApproval />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['remove.approval']} loading={permissionsLoading} />}>
                <Route path={routes.admin_remove_approval} element={<RemoveApproval />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['change.vourcher.type']} loading={permissionsLoading} />}>
                <Route path={routes.admin_change_voucher_type} element={<ChangeVoucherType />} />
              </Route>
            </Route>
            {/* The audit trail stays on the original pair: 'approval.center' is
                what the menu grants for the centre itself, not for the log of
                everything that has been approved. */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['approval.center']} loading={permissionsLoading} />}>
              <Route path={routes.approval_center_audit} element={<ApprovalAudit user={me} />} />
            </Route>

            {/* Roles & Permissions */}
            {/* Fully menu protected, please implement for all menus */}
              <Route element={<RouteTabs tabs={ROLE_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['roles.view']} loading={permissionsLoading} />}>
                  <Route path={routes.roles} element={<Roles />} />
                  {/* The page checks can_manage_dashboard_cards itself. */}
                  <Route path={routes.role_dashboard_cards} element={<RoleDashboardCards />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['roles.create']} loading={permissionsLoading} />}>
                  <Route path={routes.add_role} element={<AddRole />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['permission.create']} loading={permissionsLoading} />}>
                  <Route path={routes.add_permission} element={<AddPermission />} />
                </Route>
              </Route>


            <Route element={<RequirePermission permissions={userPermissions} anyOf={['requisition.view']} loading={permissionsLoading} />}>
              <Route path={routes.requisition} element={<Requisitions user={me} />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['requisition.create']} loading={permissionsLoading} />}>
              <Route path={routes.requisition_create} element={<RequisitionForm />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['requisition.comparison']} loading={permissionsLoading} />}>
              <Route path={routes.requisition_comparison} element={<Comparison user={me} />} />
            </Route>


            {/* VR Settings → Corrections as tabs. */}
            <Route element={<RouteTabs tabs={VR_CORRECTION_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['voucher.date.change']} loading={permissionsLoading} />}>
                <Route path={routes.admin_change_date} element={<ChangeDate />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['voucher.delete']} loading={permissionsLoading} />}>
                <Route path={routes.voucher_delete} element={<VoucherDelete />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['installment.delete']} loading={permissionsLoading} />}>
                <Route path={routes.installment_delete} element={<InstallmentDelete />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['voucher.recycle']} loading={permissionsLoading} />}>
                <Route path={routes.recyclebin} element={<Recyclebin />} />
              </Route>
            </Route>
            {/* VR Settings → Audit as tabs. Report Mismatch is gated on the mismatch
                permission the backend already creates; a brand-new one would be
                granted to nobody. */}
            <Route element={<RouteTabs tabs={VR_AUDIT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['voucher.history']} loading={permissionsLoading} />}>
                <Route path={routes.voucher_history} element={<ChangeHistory user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['log.changes']} loading={permissionsLoading} />}>
                <Route path={routes.voucher_activity} element={<ChangeList user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['mitmatch.report']} loading={permissionsLoading} />}>
                <Route path={routes.report_mismatch} element={<ReportMismatch />} />
              </Route>
              {/* User 1 only; DemoData itself checks the id and the API every lock. */}
              <Route path={routes.demo_data} element={<DemoData />} />
            </Route>

            {/* Invoices */}
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['trading.combined.create']} loading={permissionsLoading} />}>
                <Route path={routes.inv_trading_combined} element={<TradingCombinedEntry />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['tiles.combined.create']} loading={permissionsLoading} />}>
                <Route path={routes.inv_tiles_combined} element={<TilesCombinedEntry />} />
              </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['purchase.create']} loading={permissionsLoading} />}>
              <Route path={routes.inv_purchase} element={<PurchaseIndex />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['purchase.import']} loading={permissionsLoading} />}>
              <Route path={routes.inv_purchase_import} element={<TradingPurchaseImport />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['purchase.return.view']} loading={permissionsLoading} />}>
              <Route path={routes.inv_purchase_return} element={<ConstructionBusinessPurchaseReturn />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['sales.create']} loading={permissionsLoading} />}>
              <Route path={routes.inv_sales} element={<SalesIndex />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['sales.import']} loading={permissionsLoading} />}>
              <Route path={routes.inv_sales_import} element={<TradingSalesImport />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['sales.return', 'sales.return.create', 'sales.return.view', 'sales.return.edit']} loading={permissionsLoading} />}>
              <Route path={routes.inv_sales_return} element={<GeneralBusinessSalesReturn />} />
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['delivery.view']} loading={permissionsLoading} />}>
              <Route path={routes.inv_delivery} element={<Delivery />} />
            </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['delivery.dashboard.view']} loading={permissionsLoading} />}>
                <Route path={routes.delivery_dashboard} element={<DeliveryDashboard />} />
              </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['labour.invoice.create']} loading={permissionsLoading} />}>
              <Route path={routes.inv_labour} element={<ConstructionLabourInvoice />} />
            </Route>

            {/* Also show customer dashboard if admin wants */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['customer.dashboard']} loading={permissionsLoading} />}>
              <Route path={routes.customer_dashboard} element={<CustomerDashboard />} />
            </Route>


            {/* Real Estate -- each screen on its own key, the one its sidebar
                entry checks; add/edit pages go with their list (2026-11-11). */}
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.area.view']} loading={permissionsLoading} />}>
                <Route path={routes.real_estate_area_add} element={<AreaAdd />} />
                <Route path={`${routes.real_estate_area_edit}/:id`} element={<AreaAdd />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.project.view']} loading={permissionsLoading} />}>
                <Route path={routes.real_estate_project_activities} element={<AddEditProject user={me} />} />
                <Route path={`${routes.real_estate_project_edit}/:id`} element={<AddEditProject user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.building.view']} loading={permissionsLoading} />}>
                <Route path={routes.real_estate_buildings} element={<AddEditBuilding />} />
                <Route path={`${routes.real_estate_building_edit}/:id`} element={<AddEditBuilding />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.floor.view']} loading={permissionsLoading} />}>
                <Route path={routes.real_estate_add_building_floor} element={<AddEditFlat />} />
                <Route path={`${routes.real_estate_floor_edit}/:id`} element={<AddEditFlat />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.unit.view']} loading={permissionsLoading} />}>
                <Route path={routes.real_estate_add_floor_unit} element={<AddEditUnit />} />
                <Route path={routes.real_estate_add_floor_unit_edit} element={<AddEditUnit />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.charge.view']} loading={permissionsLoading} />}>
                <Route path={routes.real_estate_unit_types_create} element={<AddEditUnitChargeType />} />
                <Route path={`${routes.real_estate_charge_type_edit}/:id`} element={<AddEditUnitChargeType />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.unit.sale.view']} loading={permissionsLoading} />}>
                <Route path={routes.real_estate_unit_sale_edit} element={<UnitSalePage />} />
              </Route>

              {/* Real Estate as four tab groups; add/edit forms stay full-page above. */}
              <Route element={<RouteTabs tabs={RE_SETUP_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.area.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_area_list} element={<AreaList />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.project.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_project_list} element={<ProjectsList user={me} />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.building.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_buildings_list} element={<BuildingList user={me} />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.floor.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_floor_list} element={<FloorList user={me} />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.unit.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_floor_unit_list} element={<BuildingUnitsList user={me} />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.charge.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_unit_types_list} element={<ChargeTypeList user={me} />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.layout.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_flat_layout} element={<FlatLayout />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.fittings.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_fittings} element={<FittingsSetup />} />
                </Route>
              </Route>
              <Route element={<RouteTabs tabs={RE_SALES_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.unit.handover.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_unit_handover} element={<UnitHandover />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.fittings.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_unit_fittings} element={<UnitFittings />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.sold.unit.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_buyer_dues} element={<BuyerDuesReport />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.unit.sale.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_unit_sales} element={<UnitSalePage />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.sold.unit.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_sold_units} element={<SoldUnitList />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.installment.create']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_installment_create} element={<RealEstateInstallmentCreate />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['check.register.view']} loading={permissionsLoading} />}>
                  <Route path={routes.unit_payment_list} element={<UnitSalePaymentList />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.sales.summary']} loading={permissionsLoading} />}>
                  <Route path={routes.report_sales_summary} element={<SalesSummaryReport />} />
                </Route>
              </Route>
              <Route element={<RouteTabs tabs={RE_PROJECT_ENTRY_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.project.expense.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_project_expense} element={<ProjectExpense />} />
                  <Route path={routes.real_estate_project_bank_expense} element={<ProjectExpense key="bank" bank />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.project.income.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_project_income} element={<ProjectIncome />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.project.purchase.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_project_purchase} element={<ProjectPurchase />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.project.labour.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_project_labour} element={<ProjectLabour />} />
                </Route>
              </Route>
              <Route element={<RouteTabs tabs={RE_PROJECT_REPORT_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.project.summary.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_project_summary_report} element={<ProjectSummaryReport user={me} />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.project.cost.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_project_cost_report} element={<ProjectCostReport user={me} />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['real.estate.project.income.report.view']} loading={permissionsLoading} />}>
                  <Route path={routes.real_estate_project_income_report} element={<ProjectIncomeReport user={me} />} />
                </Route>
              </Route>


            {/* HRM */}
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['employee.view']} loading={permissionsLoading} />}>
              <Route path={routes.hrms_employee_add} element={<EmployeeCreate user={me} />} />
              <Route path={routes.hrms_employee_list} element={<Employees user={me} />} />
              <Route path={routes.hrms_employee_import} element={<EmployeeImport user={me} />} />
              <Route path={routes.hrms_dashboard} element={<HrmDashboard user={me} />} />
              <Route path={routes.hrms_employee_profile} element={<EmployeeProfile user={me} />} />
              <Route path={routes.hrms_employee_letters} element={<EmployeeLetters user={me} />} />
              <Route path={routes.hrms_separation_list} element={<Separations user={me} />} />
              <Route path={routes.hrms_separation_new} element={<SeparationForm user={me} />} />
              <Route path={routes.hrms_separation_edit} element={<SeparationForm user={me} />} />
              </Route>
              {/* Designations: the two lists as tabs; their New/Edit forms stay full-page. */}
              <Route element={<RouteTabs tabs={DESIGNATION_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.designation.view']} loading={permissionsLoading} />}>
                  <Route path={routes.hrms_designation_list} element={<HrmDesignations />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.designation.level.view']} loading={permissionsLoading} />}>
                  <Route path={routes.hrms_designation_level_list} element={<DesignationLevels />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.department.view']} loading={permissionsLoading} />}>
                  <Route path={routes.hrms_department_list} element={<Departments />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.grade.view']} loading={permissionsLoading} />}>
                  <Route path={routes.hrms_grade_list} element={<Grades />} />
                </Route>
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.designation.level.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_designation_level_create} element={<AddDesignationLevel />} />
                <Route path={routes.hrms_designation_level_edit} element={<AddDesignationLevel />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.department.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_department_create} element={<AddDepartment />} />
                <Route path={routes.hrms_department_edit} element={<AddDepartment />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.grade.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_grade_create} element={<AddGrade />} />
                <Route path={routes.hrms_grade_edit} element={<AddGrade />} />
              </Route>
              {/* Salary Setup: the two lists as tabs; their New/Edit forms stay full-page. */}
              <Route element={<RouteTabs tabs={SALARY_SETUP_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['salary.component.manage']} loading={permissionsLoading} />}>
                  <Route path={routes.hrms_salary_component_list} element={<SalaryComponents />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['salary.structure.manage']} loading={permissionsLoading} />}>
                  <Route path={routes.hrms_salary_structure_list} element={<SalaryStructures />} />
                </Route>
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['salary.component.manage']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_salary_component_create} element={<SalaryComponentForm />} />
                <Route path={routes.hrms_salary_component_edit} element={<SalaryComponentForm />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['salary.structure.manage']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_salary_structure_create} element={<SalaryStructureForm />} />
                <Route path={routes.hrms_salary_structure_edit} element={<SalaryStructureForm />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.designation.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_designation_create} element={<AddHrmDesignation />} />
                <Route path={routes.hrms_designation_edit} element={<AddHrmDesignation />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['employee.view']} loading={permissionsLoading} />}>
              <Route path="/hrms/employee/edit/:id" element={<EmployeeEdit />} />
            </Route>
              {/* Attendance: entering attendance, leave and unmatched punches as tabs. */}
              <Route element={<RouteTabs tabs={ATTENDANCE_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.attendance.view']} loading={permissionsLoading} />}>
                  <Route path={routes.hrms_attendance_entry} element={<AttendanceEntries key="entry" user={me} entryOnly />} />
                  <Route path={routes.hrms_attendance_entries} element={<AttendanceEntries key="register" user={me} />} />
                  <Route path={routes.hrms_attendance_unmatched} element={<UnmatchedPunches user={me} />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.leave.view']} loading={permissionsLoading} />}>
                  <Route path={routes.hrms_leave_applications} element={<LeaveApplications user={me} />} />
                  <Route path={routes.hrms_leave_balance} element={<LeaveBalance user={me} />} />
                </Route>
              </Route>
              {/* Attendance Settings: setup, devices and the audit trail as tabs. */}
              <Route element={<RouteTabs tabs={ATTENDANCE_SETTINGS_TABS} />}>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.attendance.setup.view']} loading={permissionsLoading} />}>
                  <Route path={routes.hrms_attendance_setup} element={<AttendanceSetup user={me} />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.attendance.device.manage']} loading={permissionsLoading} />}>
                  <Route path={routes.hrms_attendance_devices} element={<AttendanceDevices user={me} />} />
                </Route>
                <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.attendance.audit.view']} loading={permissionsLoading} />}>
                  <Route path={routes.hrms_attendance_audit_history} element={<AttendanceAuditHistory user={me} />} />
                </Route>
              </Route>
              {/* Attendance Reports: one page, a tab per report, each still its own route and permission. */}
              <Route element={<RouteTabs tabs={ATTENDANCE_REPORT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.attendance.report.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_attendance_report} element={<AttendanceReport user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.overtime.report.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_overtime_report} element={<AttendanceReport user={me} reportTitle="Overtime Report" reportType="overtime" />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.attendance.exception.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_attendance_exception_reports} element={<AttendanceExceptionReports user={me} />} />
                <Route path={routes.hrms_absent_report} element={<AttendanceExceptionReports user={me} />} />
                <Route path={routes.hrms_late_report} element={<AttendanceExceptionReports user={me} />} />
                <Route path={routes.hrms_early_out_report} element={<AttendanceExceptionReports user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.attendance.employee.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_employee_attendance_report} element={<EmployeeAttendanceReport user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.attendance.branch.summary.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_branch_attendance_summary} element={<BranchAttendanceSummaryReport user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.holiday.calendar.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_holiday_calendar_report} element={<HolidayCalendarReport user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.attendance.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_general_duty_balance} element={<GeneralDutyBalance user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.attendance.monthly.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_attendance_monthly_report} element={<AttendanceMonthlyMatrixReport user={me} />} />
              </Route>
              </Route>
            {/* Salary & Bonus Generate as tabs; Bonus Update stays full-page. */}
            <Route element={<RouteTabs tabs={SALARY_GENERATE_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['salary.generate']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_salary_generate} element={<SalarySheetGenerate user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['festival.bonus.generate']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_festival_bonus_generate} element={<FestivalBonusGenerate user={me} />} />
              </Route>
            </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['festival.bonus.generate']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_festival_bonus_update} element={<FestivalBonusUpdate user={me} />} />
              </Route>
            {/* Salary Reports: salary sheets, bonus sheets and the mismatch check as tabs. */}
            <Route element={<RouteTabs tabs={SALARY_REPORT_TABS} />}>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['salary.sheet.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_salary_sheet_list} element={<SalarySheet user={me} />} />
                <Route path={routes.hrms_salary_department_cost} element={<DepartmentSalaryCost user={me} />} />
                <Route path={routes.hrms_daily_cost_vs_production} element={<DailyCostVsProduction user={me} />} />
                <Route path={routes.hrms_salary_wage_sheet} element={<WageSheet user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['festival.bonus.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrms_festival_bonus_list} element={<FestivalBonus user={me} />} />
              </Route>
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['hrm.mismatch.payment.view']} loading={permissionsLoading} />}>
                <Route path={routes.hrm_mismatch_payment} element={<HrmMismatchPayment user={me} />} />
              </Route>
            </Route>
            <Route element={<RequirePermission permissions={userPermissions} anyOf={['salary.sheet.view']} loading={permissionsLoading} />}>
              <Route path={routes.hrms_salary_sheet_update} element={<SalarySheetUpdate user={me} />} />
            </Route>

              {/* All Cart */}
              <Route element={<RequirePermission permissions={userPermissions} anyOf={['analytics.comparison']} loading={permissionsLoading} />}>
                <Route path={routes.item_chart} element={<ItemChart user={me} />} />
              </Route>
            </Route>

            {/* Anything no route claims: a page that says so, inside the layout. */}
            <Route path="*" element={<NotFound />} />
          </Route>

          {/* Public Routes */}
          <Route path={routes.login} element={<SignIn />} />
          {/* Public and app-install-free: reached with no token, and the entry
              point a store / website links to. */}
          <Route path={routes.account_deletion_request} element={<AccountDeletionRequest />} />
          <Route path={routes.forgot_password} element={<ForgotPassword />} />
          <Route path={routes.public_register} element={<PublicRegistration />} />
          <Route path={routes.public_register_otp} element={<PublicRegistrationOtp />} />
          {/* A signed-in account with no company yet. Outside DefaultLayout on
              purpose: no sidebar, no header, nothing to open but this form.
              The page checks the token itself. */}
          <Route path={routes.onboarding_business} element={<OnboardingBusiness />} />
          <Route path={routes.customerLogin} element={<CustomerLogin />} />

          {/* No Access Route */}
          <Route path="no-access" element={<NoAccess />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </>
  );
}

export default App;




