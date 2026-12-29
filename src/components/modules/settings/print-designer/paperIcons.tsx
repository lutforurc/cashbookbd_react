import type { IconType } from 'react-icons';
import {
  TbAlertTriangle,
  TbArrowsExchange,
  TbArrowsRightLeft,
  TbBed,
  TbBook,
  TbPercentage,
  TbBooks,
  TbBriefcase,
  TbBuildingBank,
  TbBuildingWarehouse,
  TbCalendar,
  TbCash,
  TbCashBanknote,
  TbChartBar,
  TbChartLine,
  TbClipboardList,
  TbClockExclamation,
  TbDeviceMobile,
  TbFileDescription,
  TbFileInvoice,
  TbFileText,
  TbFlame,
  TbGift,
  TbHistory,
  TbHourglass,
  TbLayoutGrid,
  TbListDetails,
  TbNotebook,
  TbPackage,
  TbPackageImport,
  TbReceipt2,
  TbReceiptRefund,
  TbReportMoney,
  TbScale,
  TbShoppingCart,
  TbTransfer,
  TbTrendingUp,
  TbTruckDelivery,
  TbUserCheck,
  TbUserShare,
  TbUsers,
  TbUsersGroup,
} from 'react-icons/tb';

/**
 * An icon for each paper in the Paper Layout's Paper picker, chosen from the
 * paper's NAME so the picture says what the name says: a truck for Delivery
 * Challan, a bed for Hotel — Bill, scales for Trial Balance.
 *
 * ⚠️ FIRST MATCH WINS, so the narrow rules sit above the broad ones: "Sales
 * Return" must meet /return/ before /invoice|sales/, "Pending Deliveries"
 * /pending/ before /deliver/, "Bank Book" /bank/ before /book/. A paper added
 * later whose name matches nothing gets the plain file icon, never a wrong one.
 */
const RULES: { test: RegExp; Icon: IconType; color: string }[] = [
  { test: /^lpg/i, Icon: TbFlame, color: 'text-orange-600' },
  { test: /^halkhata/i, Icon: TbBook, color: 'text-red-500' },
  { test: /^zakat/i, Icon: TbPercentage, color: 'text-emerald-600' },
  { test: /batch costing|production register/i, Icon: TbPackage, color: 'text-amber-600' },
  { test: /money receipt/i, Icon: TbCashBanknote, color: 'text-emerald-500' },
  { test: /hotel/i, Icon: TbBed, color: 'text-pink-500' },
  { test: /return/i, Icon: TbReceiptRefund, color: 'text-rose-500' },
  { test: /pending deliver/i, Icon: TbHourglass, color: 'text-amber-500' },
  { test: /delivery history/i, Icon: TbHistory, color: 'text-orange-500' },
  { test: /deliver|challan/i, Icon: TbTruckDelivery, color: 'text-orange-500' },
  { test: /quotation conversion/i, Icon: TbArrowsRightLeft, color: 'text-teal-600' },
  { test: /expiring/i, Icon: TbClockExclamation, color: 'text-amber-600' },
  { test: /quotation register|voucher register/i, Icon: TbClipboardList, color: 'text-teal-600' },
  { test: /quotation/i, Icon: TbFileDescription, color: 'text-teal-500' },
  { test: /order/i, Icon: TbShoppingCart, color: 'text-sky-500' },
  { test: /sales invoice/i, Icon: TbFileInvoice, color: 'text-blue-500' },
  { test: /tiles/i, Icon: TbLayoutGrid, color: 'text-violet-500' },
  { test: /purchase invoice/i, Icon: TbFileInvoice, color: 'text-violet-500' },
  { test: /trial balance/i, Icon: TbScale, color: 'text-indigo-500' },
  { test: /balance sheet/i, Icon: TbReportMoney, color: 'text-indigo-600' },
  { test: /profit/i, Icon: TbTrendingUp, color: 'text-green-600' },
  { test: /cash flow/i, Icon: TbArrowsExchange, color: 'text-cyan-600' },
  { test: /bank/i, Icon: TbBuildingBank, color: 'text-blue-600' },
  { test: /cash/i, Icon: TbCash, color: 'text-green-600' },
  { test: /daily account book/i, Icon: TbNotebook, color: 'text-indigo-500' },
  { test: /general ledger/i, Icon: TbBooks, color: 'text-indigo-600' },
  { test: /ledger/i, Icon: TbBook, color: 'text-indigo-500' },
  { test: /due/i, Icon: TbAlertTriangle, color: 'text-red-500' },
  { test: /scheme/i, Icon: TbGift, color: 'text-fuchsia-500' },
  { test: /imei/i, Icon: TbDeviceMobile, color: 'text-slate-600' },
  { test: /branch transfer/i, Icon: TbTransfer, color: 'text-cyan-600' },
  { test: /branch receive/i, Icon: TbPackageImport, color: 'text-cyan-600' },
  { test: /stock/i, Icon: TbBuildingWarehouse, color: 'text-amber-600' },
  { test: /in\/out/i, Icon: TbArrowsExchange, color: 'text-amber-500' },
  { test: /product/i, Icon: TbPackage, color: 'text-amber-500' },
  { test: /salary/i, Icon: TbReportMoney, color: 'text-purple-500' },
  { test: /connected member/i, Icon: TbUserCheck, color: 'text-sky-600' },
  { test: /somity/i, Icon: TbUsersGroup, color: 'text-purple-500' },
  { test: /referrer/i, Icon: TbUserShare, color: 'text-sky-600' },
  { test: /customer list/i, Icon: TbUsers, color: 'text-sky-500' },
  { test: /customer sales|sales summary/i, Icon: TbChartLine, color: 'text-blue-500' },
  { test: /project/i, Icon: TbBriefcase, color: 'text-cyan-600' },
  { test: /expense/i, Icon: TbReceipt2, color: 'text-red-500' },
  { test: /date-wise/i, Icon: TbCalendar, color: 'text-slate-500' },
  { test: /summary|monthly statement|group report/i, Icon: TbChartBar, color: 'text-emerald-600' },
  { test: /details|list/i, Icon: TbListDetails, color: 'text-slate-500' },
];

const PaperIcon = ({ name }: { name: string }) => {
  const rule = RULES.find((one) => one.test.test(name));
  const Icon = rule?.Icon ?? TbFileText;
  return <Icon className={`shrink-0 text-base ${rule?.color ?? 'text-gray-400'}`} aria-hidden />;
};

export default PaperIcon;
