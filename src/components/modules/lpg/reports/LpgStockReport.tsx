import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { API_LPG_REPORT_STOCK_URL } from '../../../services/apiRoutes';
import { LpgReport, cylinderName } from '../lpgShared';

/** Brand x size: fulls and empties in the godown, damaged, at customers and with the company. */
export default function LpgStockReport() {
  const { t } = useTranslation();

  return (
    <>
      <HelmetTitle title={t('lpg:report.stock.title')} />
      <LpgReport
        title={t('lpg:report.stock.title')}
        docType="lpg_stock"
        url={API_LPG_REPORT_STOCK_URL}
        autoLoad
        landscape
        columns={[
          {
            key: 'cylinder',
            header: t('lpg:col.cylinder'),
            render: (r) => cylinderName(r),
          },
          { key: 'full', header: t('lpg:col.full'), num: 'qty' },
          { key: 'empty', header: t('lpg:col.empty'), num: 'qty' },
          { key: 'damaged', header: t('lpg:col.damaged'), num: 'qty' },
          { key: 'at_customers', header: t('lpg:col.atCustomers'), num: 'qty' },
          { key: 'at_company', header: t('lpg:col.atCompany'), num: 'qty' },
          { key: 'full_value', header: t('lpg:col.fullValue'), num: 'money' },
          { key: 'empty_value', header: t('lpg:col.emptyValue'), num: 'money' },
        ]}
      />
    </>
  );
}
