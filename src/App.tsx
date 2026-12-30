import React, { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import SignIn from './pages/Authentication/SignIn';
import ForgotPassword from './pages/Authentication/ForgotPassword';
import PublicRegistration from './pages/Authentication/PublicRegistration';
import PublicRegistrationOtp from './pages/Authentication/PublicRegistrationOtp';
import OnboardingBusiness from './pages/Authentication/OnboardingBusiness';
import Calendar from './pages/Calendar';
import FormElements from './pages/Form/FormElements';
import FormLayout from './pages/Form/FormLayout';
import Profile from './pages/Profile';
import MyDevices from './components/modules/devices/MyDevices';
import ChangePassword from './components/modules/user/ChangePassword';
import Alerts from './pages/UiElements/Alerts';
import Buttons from './pages/UiElements/Buttons';
import DefaultLayout from './layout/DefaultLayout';
import { authCheck } from './features/authReducer';
import { useDispatch, useSelector } from 'react-redux';
import routes from './components/services/appRoutes';
import BranchList from './components/modules/branch/BranchList';
import UserList from './components/modules/user/UserList';
import OnlineUsers from './components/modules/user/OnlineUsers';
import LoginLogReport from './components/modules/user/LoginLogReport';
import CompanyUsers from './components/modules/user/CompanyUsers';
import CompanyList from './components/modules/company/CompanyList';
import EditCompany from './components/modules/company/EditCompany';
import SoftwareInfo from './components/modules/settings/SoftwareInfo';
import MenuArrangement from './components/modules/settings/MenuArrangement';
import PrintTemplateDesigner from './components/modules/settings/print-designer/PrintTemplateDesigner';
import ProductTrackingSettings from './components/modules/product-tracking/ProductTrackingSettings';
import ProductFinancialStatement from './components/modules/product-tracking/ProductFinancialStatement';
import ProductTrackingSummary from './components/modules/product-tracking/ProductTrackingSummary';
import CompanySchemeReceivable from './components/modules/company-scheme/CompanySchemeReceivable';
import CompanySchemeReceipts from './components/modules/company-scheme/CompanySchemeReceipts';
import AddUser from './components/modules/user/AddUser';
import Product from './components/modules/product/Product';
import LowStockProducts from './components/modules/product/LowStockProducts';
import NegativeStockProducts from './components/modules/product/NegativeStockProducts';
import SlowMovingProducts from './components/modules/product/SlowMovingProducts';
import WarehouseDifferenceProducts from './components/modules/product/WarehouseDifferenceProducts';
import DateWiseData from './components/modules/reports/datewisedata/DateWiseData';
import AddProduct from './components/modules/product/AddProduct';
import ProductOpeningImport from './components/modules/product/ProductOpeningImport';
import Category from './components/modules/category/Category';
import AddCategory from './components/modules/category/AddCategory';
import EditCategory from './components/modules/category/EditCategory';
import ProductGroup from './components/modules/productgroup/ProductGroup';
import PackSize from './components/modules/packsize/PackSize';
import LegacyRecordSearch from './components/modules/legacy/LegacyRecordSearch';
import LegacyOldRecordSearch from './components/modules/legacy/LegacyOldRecordSearch';
import LegacyAccounts from './components/modules/legacy/LegacyAccounts';
import CashBook from './components/modules/reports/cashbook/CashBook';
import CashBookTwoColumn from './components/modules/reports/cash-book-two-column/CashBookTwoColumn';
import DailyAccountBook from './components/modules/reports/daily-account-book/DailyAccountBook';
import VoucherRegister from './components/modules/reports/voucher-register/VoucherRegister';
import SalesReferrer from './components/modules/reports/sales-referrer/SalesReferrer';
import BankBook from './components/modules/reports/bankbook/BankBook';
import CashBankReceivedPayment from './components/modules/reports/cash-bank-received-payment/CashBankReceivedPayment';
import Ledger from './components/modules/reports/ledger/Ledger';
import CoaL4 from './components/modules/chartofaccounts/levelfour/CoaL4';
import AddCoaL4 from './components/modules/chartofaccounts/levelfour/AddCoaL4';
import AccountOpeningBalance from './components/modules/chartofaccounts/opening-balance/AccountOpeningBalance';
import CoaL3 from './components/modules/chartofaccounts/levelthree/CoaL3';
import AddCoaL3 from './components/modules/chartofaccounts/levelthree/AddCoaL3';
import CoaL2 from './components/modules/chartofaccounts/leveltwo/CoaL2';
import CoaL1 from './components/modules/chartofaccounts/levelone/CoaL1';
import DueList from './components/modules/reports/duelist/DueList';
import CatWiseInOut from './components/modules/reports/catwiseinout/CatWiseInOut';
import EditUser from './components/modules/user/EditUser';
import PurchaseLedger from './components/modules/reports/purchaseledger/PurchaseLedger';
import TilesPurchaseReport from './components/modules/reports/tiles-purchase/TilesPurchaseReport';
import SalesLedger from './components/modules/reports/salesledger/SalesLedger';
import ReturnLedger from './components/modules/reports/returnledger/ReturnLedger';
import CustomerSalesReport from './components/modules/reports/customer-sales/CustomerSalesReport';
import BankReceivedIndex from './components/modules/transactions/bankreceived/BankReceivedIndex';
import BankPaymentIndex from './components/modules/transactions/bankpayment/BankPaymentIndex';
import Journal from './components/modules/transactions/journal/Journal';
import InterBranchTransfers from './components/modules/inter-branch-transfer/InterBranchTransfers';
import Dayclose from './components/modules/dayclose/Dayclose';
import Orders from './components/modules/orders/Orders';
import AddOrder from './components/modules/orders/AddOrder';
import AveragePrice from './components/modules/orders/AveragePrice';
import OrderWithProduct from './components/modules/orders/OrderWithProduct';
import OrdersUndelivery from './components/modules/orders/OrdersUndelivery';
import OrdersDeliveryHistory from './components/modules/orders/OrdersDeliveryHistory';
import MitchMatch from './components/modules/reports/mitchmatch/MitchMatch';
import HrmMismatchPayment from './components/modules/reports/hrm-mismatch-payment/HrmMismatchPayment';
import AddBranch from './components/modules/branch/AddBranch';
import Roles from './components/modules/user-management/Roles';
import RoleDashboardCards from './components/modules/user-management/RoleDashboardCards';
import AddRole from './components/modules/user-management/AddRole';
import AddPermission from './components/modules/user-management/AddPermission';
import JumpDate from './components/modules/dayclose/JumpDate';
import VoucherApproval from './components/modules/voucher_approval/VoucherApproval';
import ApprovalCenter from './components/modules/approval-center/ApprovalCenter';
import ApprovalAudit from './components/modules/approval-center/ApprovalAudit';
import PurchaseIndex from './components/modules/invoices/purchase/PurchaseIndex';
import TradingPurchaseImport from './components/modules/invoices/purchase/TradingPurchaseImport';
import ConstructionBusinessPurchaseReturn from './components/modules/invoices/purchase/ConstructionBusinessPurchaseReturn';
import SalesIndex from './components/modules/invoices/sales/SalesIndex';
import Delivery from './components/modules/delivery/Delivery';
import DeliveryReport from './components/modules/delivery/DeliveryReport';
import DeliveryDashboard from './components/modules/delivery/DeliveryDashboard';
import TradingSalesImport from './components/modules/invoices/sales/TradingSalesImport';
import GeneralBusinessSalesReturn from './components/modules/invoices/sales/GeneralBusinessSalesReturn';
import TradingCombinedEntry from './components/modules/invoices/trading/TradingCombinedEntry';
import TilesCombinedEntry from './components/modules/invoices/tiles/TilesCombinedEntry';
import CashReceivedIndex from './components/modules/transactions/cashreceived/CashReceivedIndex';
import DueCollection from './components/modules/customer-supplier/DueCollection';
import CashPaymentIndex from './components/modules/transactions/cashpayment/CashPaymentIndex';
import ChangeVoucherType from './components/modules/change_voucher_type/ChangeVoucherType';
import CustomerSupplier from './components/modules/customer-supplier/CustomerSupplier';
import MultipleImageUpload from './components/modules/image-upload/MultipleImageUpload';
import InstallmentDetails from './components/modules/installment/InstallmentDetails';
import DueInstallment from './components/modules/installment/DueInstallment';
import CustomerDashboard from './components/modules/Customers/Dashboard/CustomerDashboard';
import CustomerLogin from './pages/CustomerAuth/CustomerLogin';
import CustomerChangePassword from './pages/CustomerAuth/CustomerChangePassword';
import CustomerLayout from './layout/CustomerLayout';
import AddCustomerSupplier from './components/modules/customer-supplier/AddCustomerSupplier';
import ChangeDate from './components/modules/change_date/ChangeDate';
import SwitchBranch from './components/modules/branch/SwitchBranch';
import OfficeHours from './components/modules/settings/OfficeHours';
import ReportComponent from './components/modules/reports/test/ReportComponent';
import StaffWiseDueInstallment from './components/modules/installment/StaffWiseDueInstallment';
import LabourLedger from './components/modules/reports/ledger-labour/LabourLedger';
import ConstructionLabourInvoice from './components/modules/invoices/labour/ConstructionLabourInvoice';
import RemoveApproval from './components/modules/voucher_approval/RemoveApproval';
import FaviconUpdater from './components/utils/components/FaviconUpdater';
import { useUserTheme } from './theme/userTheme';
import { useFontScale } from './theme/fontScale';
import { useLanguage } from './i18n/useLanguage';
import BulkImageUpload from './components/modules/image-upload/BulkImageUpload';
import GroupPurchaseSales from './components/modules/reports/group-report/GroupPurchaseSales';
import GroupReportSetup from './components/modules/reports/group-report/GroupReportSetup';
import RequisitionForm from './components/modules/Requisition/RequisitionForm';
import VoucherDelete from './components/modules/vr_settings/VoucherDelete';
import Comparison from './components/modules/Requisition/Comparison';
import Requisitions from './components/modules/Requisition/Requisitions';
import AreaAdd from './components/modules/real-estate/area/AreaAdd';
import AreaList from './components/modules/real-estate/area/AreaList';
import DashboardIndex from './components/modules/dashboard/DashboardIndex';
import ItemChart from './components/modules/charts/item-char/ItemChart';
import InstallmentDelete from './components/modules/vr_settings/InstallmentDelete';
import Recyclebin from './components/modules/vr_settings/Recyclebin';
import ReportMismatch from './components/modules/vr_settings/ReportMismatch';
import DemoData from './components/modules/vr_settings/DemoData';
import ChangeHistory from './components/modules/history/ChangeHistory';
import EmployeeCreate from './components/modules/hrms/employee/EmployeeCreate';
import Employees from './components/modules/hrms/employee/Employees';
import EmployeeImport from './components/modules/hrms/employee/EmployeeImport';
import HrmDashboard from './components/modules/hrms/dashboard/HrmDashboard';
import EmployeeProfile from './components/modules/hrms/employee/EmployeeProfile';
import Separations from './components/modules/hrms/separation/Separations';
import SeparationForm from './components/modules/hrms/separation/SeparationForm';
import EmployeeLetters from './components/modules/hrms/employee/EmployeeLetters';
import EmployeeEdit from './components/modules/hrms/employee/EmployeeEdit';
import DesignationLevels from './components/modules/hrms/designation-level/DesignationLevels';
import AddDesignationLevel from './components/modules/hrms/designation-level/AddDesignationLevel';
import Departments from './components/modules/hrms/department/Departments';
import AddDepartment from './components/modules/hrms/department/AddDepartment';
import Grades from './components/modules/hrms/grade/Grades';
import AddGrade from './components/modules/hrms/grade/AddGrade';
import SalaryComponents from './components/modules/hrms/salary-component/SalaryComponents';
import SalaryComponentForm from './components/modules/hrms/salary-component/SalaryComponentForm';
import SalaryStructures from './components/modules/hrms/salary-structure/SalaryStructures';
import SalaryStructureForm from './components/modules/hrms/salary-structure/SalaryStructureForm';
import HrmDesignations from './components/modules/hrms/designation/HrmDesignations';
import AddHrmDesignation from './components/modules/hrms/designation/AddHrmDesignation';
import SalarySheetGenerate from './components/modules/hrms/salary/SalarySheetGenerate';
import SalarySheet from './components/modules/hrms/salary/SalarySheet';
import WageSheet from './components/modules/hrms/salary/WageSheet';
import DepartmentSalaryCost from './components/modules/hrms/salary/DepartmentSalaryCost';
import SalarySheetUpdate from './components/modules/hrms/salary/SalarySheetUpdate';
import FestivalBonusGenerate from './components/modules/hrms/bonus/FestivalBonusGenerate';
import FestivalBonus from './components/modules/hrms/bonus/FestivalBonus';
import FestivalBonusUpdate from './components/modules/hrms/bonus/FestivalBonusUpdate';
import EmployeeLoan from './components/modules/hrms/loan/EmployeeLoan';
import LabourCategoryList from './components/modules/labour/LabourCategoryList';
import LabourCategoryAdd from './components/modules/labour/LabourCategoryAdd';
import LabourItemList from './components/modules/labour/LabourItemList';
import LabourItemAdd from './components/modules/labour/LabourItemAdd';
import AssetSetup from './components/modules/asset/AssetSetup';
import BankReconciliation from './components/modules/bank/BankReconciliation';
import ChequeRegister from './components/modules/bank/ChequeRegister';
import AgeingReport from './components/modules/accounts/AgeingReport';
import YearClosing from './components/modules/accounts/YearClosing';
import BudgetScreen from './components/modules/accounts/BudgetScreen';
import AuditTrail from './components/modules/accounts/AuditTrail';
import HotelSetup from './components/modules/hotel/HotelSetup';
import BookingsScreen from './components/modules/hotel/booking/BookingsScreen';
import BookingFormScreen from './components/modules/hotel/booking/BookingFormScreen';
import HallBookingScreen from './components/modules/hotel/booking/HallBookingScreen';
import AllotmentScreen from './components/modules/hotel/booking/AllotmentScreen';
import FolioScreen from './components/modules/hotel/booking/FolioScreen';
import CheckOutScreen from './components/modules/hotel/booking/CheckOutScreen';
import HotelReports from './components/modules/hotel/reports/HotelReports';
import BookingDueReport from './components/modules/hotel/reports/BookingDueReport';
import HotelCalendar from './components/modules/hotel/calendar/HotelCalendar';
import HousekeepingBoard from './components/modules/hotel/housekeeping/HousekeepingBoard';
import AmenityIssue from './components/modules/hotel/amenity/AmenityIssue';
import AmenityIssueForm from './components/modules/hotel/amenity/AmenityIssueForm';
import HotelAssetPurchase from './components/modules/hotel/assets/HotelAssetPurchase';
import HotelPaymentEntry from './components/modules/hotel/payments/HotelPaymentEntry';
import HotelReceivedEntry from './components/modules/hotel/payments/HotelReceivedEntry';
import AttendanceSetup from './components/modules/hrms/attendance/AttendanceSetup';
import AttendanceEntries from './components/modules/hrms/attendance/AttendanceEntries';
import AttendanceReport from './components/modules/hrms/attendance/AttendanceReport';
import RouteTabs from './components/utils/others/RouteTabs';
import ChartOfAccounts from './components/modules/chartofaccounts/ChartOfAccounts';
import { ATTENDANCE_REPORT_TABS, ATTENDANCE_SETTINGS_TABS, ATTENDANCE_TABS, DESIGNATION_TABS, LOAN_TABS, SALARY_GENERATE_TABS, SALARY_REPORT_TABS, SALARY_SETUP_TABS, DAILY_CONTROL_TABS, ORDER_TABS, UPLOAD_TABS, COMPANY_BRANCH_TABS, USER_TABS, ROLE_TABS, ADMIN_SETTINGS_TABS, PLATFORM_TABS, SMS_TABS, PRODUCT_TABS, CLASSIFICATION_TABS, STOCK_ALERT_TABS, VR_CORRECTION_TABS, VR_AUDIT_TABS, PARTY_TABS, COA_TABS, REPORT_CASH_BANK_TABS, REPORT_LEDGER_TABS, REPORT_SALES_TABS, REPORT_STOCK_TABS, REPORT_INSTALLMENT_TABS, FIN_PROFIT_TABS, FIN_PERIODIC_TABS, FIN_TRIAL_BALANCE_TABS, FIN_FINAL_ACCOUNTS_TABS, RE_SETUP_TABS, RE_SALES_TABS, RE_PROJECT_ENTRY_TABS, RE_PROJECT_REPORT_TABS, BT_TRANSFER_TABS, BT_REPORT_TABS, BT_PRODUCT_OUT_TABS, BT_PRODUCT_IN_TABS, HOTEL_BOOKING_TABS, QUOTATION_REPORT_TABS, LPG_REPORT_TABS, LPG_SETUP_TABS, LPG_TRX_TABS, PRODUCTION_TRX_TABS, PRODUCTION_SETUP_TABS, PRODUCTION_REPORT_TABS } from './components/services/tabGroups';
import AttendanceAuditHistory from './components/modules/hrms/attendance/AttendanceAuditHistory';
import AttendanceDevices from './components/modules/hrms/attendance/AttendanceDevices';
import UnmatchedPunches from './components/modules/hrms/attendance/UnmatchedPunches';
import AttendanceExceptionReports from './components/modules/hrms/attendance/AttendanceExceptionReports';
import EmployeeAttendanceReport from './components/modules/hrms/attendance/EmployeeAttendanceReport';
import BranchAttendanceSummaryReport from './components/modules/hrms/attendance/BranchAttendanceSummaryReport';
import HolidayCalendarReport from './components/modules/hrms/attendance/HolidayCalendarReport';
import AttendanceMonthlyMatrixReport from './components/modules/hrms/attendance/AttendanceMonthlyMatrixReport';
import LeaveApplications from './components/modules/hrms/attendance/LeaveApplications';
import LeaveBalance from './components/modules/hrms/attendance/LeaveBalance';
import ChangeList from './components/modules/history/ChangeList';
import AddEditProject from './components/modules/real-estate/project/AddEditProject';
import FlatLayout from './components/modules/real-estate/building-flat/FlatLayout';
import AddEditBuilding from './components/modules/real-estate/buildings/AddEditBuilding';
import AddEditFlat from './components/modules/real-estate/building-flat/AddEditFlat';
import AddEditUnit from './components/modules/real-estate/units/AddEditUnit';
import ProjectsList from './components/modules/real-estate/project/ProjectsList';
import BuildingList from './components/modules/real-estate/buildings/BuildingList';
import BuildingUnitsList from './components/modules/real-estate/units/BuildingUnitsList';
import FloorList from './components/modules/real-estate/building-flat/FloorList';
import AddEditUnitChargeType from './components/modules/real-estate/units/AddEditUnitChargeType';
import ChargeTypeList from './components/modules/real-estate/charge-types/ChargeTypeList';
import AddBranding from './components/modules/product/brand/AddBranding';
import Brands from './components/modules/product/brand/Brands';
import AddProductUnit from './components/modules/product/unit/AddProductUnit';
import ProductUnits from './components/modules/product/unit/ProductUnits';
import EditCustomerSupplier from './components/modules/customer-supplier/EditCustomerSupplier';
import CustomerOpeningImport from './components/modules/customer-supplier/CustomerOpeningImport';
import AreaInformation from './components/modules/customer-supplier/area/AreaInformation';
import AreaBalance from './components/modules/customer-supplier/area/AreaBalance';
import AreaCollection from './components/modules/customer-supplier/area/AreaCollection';
import AreaCollectionDate from './components/modules/customer-supplier/area/AreaCollectionDate';
import UnitSalePage from './components/modules/real-estate/sales/UnitSalePage';
import ProjectExpense from './components/modules/real-estate/project-expense/ProjectExpense';
import ProjectIncome from './components/modules/real-estate/project-income/ProjectIncome';
import ProjectPurchase from './components/modules/real-estate/project-purchase/ProjectPurchase';
import ProjectLabour from './components/modules/real-estate/project-labour/ProjectLabour';
import UnitHandover from './components/modules/real-estate/unit-handover/UnitHandover';
import FittingsSetup from './components/modules/real-estate/fittings/FittingsSetup';
import UnitFittings from './components/modules/real-estate/fittings/UnitFittings';
import BuyerDuesReport from './components/modules/real-estate/buyer-dues/BuyerDuesReport';
import ProjectCostReport from './components/modules/reports/project-cost/ProjectCostReport';
import ProjectIncomeReport from './components/modules/reports/project-income/ProjectIncomeReport';
import ProjectSummaryReport from './components/modules/reports/project-summary/ProjectSummaryReport';
import MyTasks from './components/modules/user/my-tasks/MyTasks';
import SoldUnitList from './components/modules/real-estate/sales/SoldUnitList';
import RequirePermission from "./components/auth/RequirePermission";
import NoAccess from './components/modules/pages/NoAccess';
import NotFound from './components/modules/pages/NotFound';
import LoanLedger from './components/modules/hrms/loan/LoanLedger';
import LoanBalance from './components/modules/hrms/loan/LoanBalance';
import UnitSalePaymentList from './components/modules/real-estate/checks/UnitSalePaymentList';
import UnitSalePaymentEdit from './components/modules/real-estate/checks/UnitSalePaymentEdit';
import UnitSalePaymentEntry from './components/modules/real-estate/checks/UnitSalePaymentEntry';
import RealEstateInstallmentCreate from './components/modules/real-estate/installments/RealEstateInstallmentCreate';
import ProductStockIndex from './components/modules/reports/productstock/ProductStockIndex';
import ClosingStockReport from './components/modules/reports/closing-stock/ClosingStockReport';
import ImeiStock from './components/modules/reports/imei-stock/ImeiStock';
import ProfitLoss from './components/modules/reports/profit-loss/ProfitLoss';
import ProfitLossDateWise from './components/modules/reports/profit-loss/ProfitLossDateWise';
import MonthlyStatement from './components/modules/reports/monthly-statement/MonthlyStatement';
import ProductProfitLoss from './components/modules/reports/product-profit-loss/ProductProfitLoss';
import ProductProfitSummary from './components/modules/reports/product-profit-summary/ProductProfitSummary';
import InvoiceWiseProfit from './components/modules/reports/invoice-wise-profit/InvoiceWiseProfit';
import BusinessSummary from './components/modules/reports/business-summary/BusinessSummary';
import ProductLedgerData from './components/modules/reports/product-ledger-data/ProductLedgerData';
import ProductStatement from './components/modules/reports/product-statement/ProductStatement';
import DateWiseInOut from './components/modules/reports/date-wise-in-out/DateWiseInOut';
import BankInformation from './components/modules/reports/bank-information/BankInformation';
import ConnectedMember from './components/modules/reports/connected-member/ConnectedMember';
import BalanceSheet from './components/modules/reports/balance-sheet/BalanceSheet';
import TrialBalanceLevel3 from './components/modules/reports/trial-balance-level3/TrialBalanceLevel3';
import TrialBalanceLevel4 from './components/modules/reports/trial-balance-level4/TrialBalanceLevel4';
import CashFlowStatement from './components/modules/reports/cash-flow-statement/CashFlowStatement';
import GeneralLedger from './components/modules/reports/general-ledger/GeneralLedger';
import ExpenseReport from './components/modules/reports/expense-report/ExpenseReport';
import GodownStockReport from './components/modules/reports/godown-stock/GodownStockReport';
import SalesSummaryReport from './components/modules/reports/sales-summary/SalesSummaryReport';
import LedgerWithProduct from './components/modules/reports/ledger-with-product/LedgerWithProduct';
import CollectionSheet from './components/modules/reports/somity/CollectionSheet';
import MonthlyReport from './components/modules/reports/somity/MonthlyReport';
import EmployeeCollection from './components/modules/reports/somity/EmployeeCollection';
import BranchTransfer from './components/modules/warehouse-transfer/WarehouseTransfer';
import WarehouseReceived from './components/modules/warehouse-received/WarehouseReceived';
import BranchTransferReport from './components/modules/reports/branch-transfer-report/BranchTransferReport';
import BranchReceiveReport from './components/modules/reports/branch-receive-report/BranchReceiveReport';
import BranchTransferListReport from './components/modules/reports/branch-transfer-list/BranchTransferListReport';
import BranchReceiveListReport from './components/modules/reports/branch-receive-list/BranchReceiveListReport';
import BranchStockReport from './components/modules/reports/branch-stock-report/BranchStockReport';
import MaterialIssue from './components/modules/material-issue/MaterialIssue';
import MaterialIssueListPage from './components/modules/material-issue/MaterialIssueListPage';
import MaterialIssueProductWiseReport from './components/modules/material-issue/MaterialIssueProductWiseReport';
import MaterialIssueSummaryReport from './components/modules/material-issue/MaterialIssueSummaryReport';
import ProductOut from './components/modules/product-out/ProductOut';
import ProductOutReason from './components/modules/product-out/ProductOutReason';
import ProductOutReport from './components/modules/product-out/ProductOutReport';
import ProductIn from './components/modules/product-in/ProductIn';
import ProductInReason from './components/modules/product-in/ProductInReason';
import ProductInReport from './components/modules/product-in/ProductInReport';
import ProductionEntry from './components/modules/production/ProductionEntry';
import Recipe from './components/modules/production/Recipe';
import ProductionSales from './components/modules/production/ProductionSales';
import ProductionPurchase from './components/modules/production/ProductionPurchase';
import ProductionSalesReturn from './components/modules/production/ProductionSalesReturn';
import ProductionScheme from './components/modules/production/ProductionScheme';
import FreeGoodsReport from './components/modules/production/FreeGoodsReport';
import ExpiryReport from './components/modules/production/ExpiryReport';
import PurchaseAdvance from './components/modules/purchase-advance/PurchaseAdvance';
import ProductionRegister from './components/modules/production/ProductionRegister';
import BatchCosting from './components/modules/production/BatchCosting';
import ImportFiles from './components/modules/import/ImportFiles';
import ImportFile from './components/modules/import/ImportFile';
import ImportDashboard from './components/modules/import/ImportDashboard';
import ImportHsCodes from './components/modules/import/ImportHsCodes';
import ImportSettings from './components/modules/import/ImportSettings';
import ImportRegisterReport from './components/modules/import/reports/ImportRegisterReport';
import LandedCostSheet from './components/modules/import/reports/LandedCostSheet';
import ImportDueReport from './components/modules/import/reports/ImportDueReport';
import ImportLcStatusReport from './components/modules/import/reports/ImportLcStatusReport';
import ImportEstimateVsActualReport from './components/modules/import/reports/ImportEstimateVsActualReport';
import ImportProductHistoryReport from './components/modules/import/reports/ImportProductHistoryReport';
import ImportSupplierLeadTimeReport from './components/modules/import/reports/ImportSupplierLeadTimeReport';
import QuotationList from './components/modules/quotation/QuotationList';
import QuotationForm from './components/modules/quotation/QuotationForm';
import QuotationView from './components/modules/quotation/QuotationView';
import QuotationSettings from './components/modules/quotation/QuotationSettings';
import QuotationRegister from './components/modules/quotation/reports/QuotationRegister';
import ConversionSummary from './components/modules/quotation/reports/ConversionSummary';
import ExpiringSoon from './components/modules/quotation/reports/ExpiringSoon';
import HalkhataList from './components/modules/halkhata/HalkhataList';
import HalkhataForm from './components/modules/halkhata/HalkhataForm';
import HalkhataInvite from './components/modules/halkhata/HalkhataInvite';
import HalkhataReport from './components/modules/halkhata/HalkhataReport';
import ZakatReport from './components/modules/zakat/ZakatReport';
import LpgDashboard from './components/modules/lpg/LpgDashboard';
import LpgCylinders from './components/modules/lpg/LpgCylinders';
import LpgExchangeSettings from './components/modules/lpg/LpgExchangeSettings';
import LpgOpeningStock from './components/modules/lpg/LpgOpeningStock';
import LpgOwedOpening from './components/modules/lpg/LpgOwedOpening';
import LpgSaleForm from './components/modules/lpg/LpgSaleForm';
import LpgPurchaseForm from './components/modules/lpg/LpgPurchaseForm';
import LpgAdjustForm from './components/modules/lpg/LpgAdjustForm';
import LpgVoucherList from './components/modules/lpg/LpgVoucherList';
import LpgVoucherView from './components/modules/lpg/LpgVoucherView';
import LpgStockReport from './components/modules/lpg/reports/LpgStockReport';
import LpgOtherBrandEmpties from './components/modules/lpg/reports/LpgOtherBrandEmpties';
import LpgOwedReport from './components/modules/lpg/reports/LpgOwedReport';
import LpgDailySales from './components/modules/lpg/reports/LpgDailySales';
import LpgCylinderLedger from './components/modules/lpg/reports/LpgCylinderLedger';
import SendSms from './components/modules/sms/SendSms';
import SmsTemplateList from './components/modules/sms/SmsTemplateList';
import SmsTemplateCreate from './components/modules/sms/SmsTemplateCreate';
import SmsTemplateEdit from './components/modules/sms/SmsTemplateEdit';
import RequireSubscription from './components/auth/RequireSubscription';
import Pricing from './components/modules/subscription/Pricing';
import MySubscription from './components/modules/subscription/MySubscription';
import PaymentSubmit from './components/modules/subscription/PaymentSubmit';
import BillingHistory from './components/modules/subscription/BillingHistory';
import SubscriptionAdmin from './components/modules/subscription/SubscriptionAdmin';
import OnboardingIncomplete from './components/modules/subscription/OnboardingIncomplete';
import ProblemReports from './components/modules/support/ProblemReports';
import AdminNotifications from './components/modules/admin-notifications/AdminNotifications';
import AdminInAppMessages from './components/modules/in-app-messages/AdminInAppMessages';
import AdminInAppMessageForm from './components/modules/in-app-messages/AdminInAppMessageForm';
import BusinessType from './components/modules/business-type/BusinessType';
import Tenants from './components/modules/server-management/Tenants';
import UserActivity from './components/modules/server-management/UserActivity';
import Billing from './components/modules/server-management/Billing';
import Announcements from './components/modules/server-management/Announcements';
import ServerHealthPage from './components/modules/server-management/ServerHealthPage';
import InventorySystem from './components/modules/inventory-system/InventorySystem';
import TutorialVideos from './components/modules/tutorial-videos/TutorialVideos';
import WebsiteTemplates from './components/modules/website-templates/WebsiteTemplates';
import WebsiteTemplateEditor from './components/modules/website-templates/WebsiteTemplateEditor';
import AppVersions from './components/modules/app-version/AppVersions';
import HighlightRules from './components/modules/highlight-rules/HighlightRules';
import SubscriptionPlanList from './components/modules/subscription/SubscriptionPlanList';
import SubscriptionPlanForm from './components/modules/subscription/SubscriptionPlanForm';
import RequireUserQuota from './components/auth/RequireUserQuota';
import RequireBranchQuota from './components/auth/RequireBranchQuota';
import ResellerAdmin from './components/modules/reseller/ResellerAdmin';
import ResellerDashboard from './components/modules/reseller/ResellerDashboard';
import BusinessInsights from './components/modules/insights/BusinessInsights';
import AccountDeletionRequest from './pages/AccountDeletion/AccountDeletionRequest';
import AccountDeletionList from './components/modules/account-deletion/AccountDeletionList';
import AccountDeletionDetail from './components/modules/account-deletion/AccountDeletionDetail';
import HelpPage from './components/help/HelpPage';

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
                  <Route path={routes.hrms_attendance_entries} element={<AttendanceEntries user={me} />} />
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
      </BrowserRouter>
    </>
  );
}

export default App;




