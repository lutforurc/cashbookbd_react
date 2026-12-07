import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { API_LPG_REPORT_OTHER_BRAND_EMPTIES_URL } from '../../../services/apiRoutes';
import { LpgReport, cylinderName } from '../lpgShared';

/** Empties of brands the branch does not refill, held after exchanges -- what to swap or send back. */
export default function LpgOtherBrandEmpties() {
  const { t } = useTranslation();

  return (
    <>
      <HelmetTitle title={t('lpg:report.otherBrand.title')} />
      <LpgReport
        title={t('lpg:report.otherBrand.title')}
        docType="lpg_other_brand_empties"
        url={API_LPG_REPORT_OTHER_BRAND_EMPTIES_URL}
        autoLoad
        columns={[
          {
            key: 'cylinder',
            header: t('lpg:col.cylinder'),
            render: (r) => cylinderName(r),
          },
          { key: 'empty', header: t('lpg:col.emptyInHand'), num: 'qty' },
          {
            key: 'cylinder_cost',
            header: t('lpg:col.shellValue'),
            num: 'money',
          },
          { key: 'value', header: t('lpg:col.value'), num: 'money' },
        ]}
      />
    </>
  );
}
