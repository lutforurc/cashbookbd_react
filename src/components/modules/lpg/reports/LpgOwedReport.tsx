import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import {
  API_LPG_REPORT_COMPANY_OWED_URL,
  API_LPG_REPORT_CUSTOMER_OWED_URL,
} from '../../../services/apiRoutes';
import DdlMultiline from '../../../utils/utils-functions/DdlMultiline';
import { FIELD_LABEL } from '../../../../theme/fieldStyles';
import { LpgReport } from '../lpgShared';

/**
 * Cylinders owed, by party and size. Customer: fulls taken without an empty
 * back, less empties brought later. Company: empties sent, less fulls received.
 */
export default function LpgOwedReport({
  side,
}: {
  side: 'customer' | 'company';
}) {
  const { t } = useTranslation();
  const [party, setParty] = useState<any>(null);
  const customer = side === 'customer';

  return (
    <>
      <HelmetTitle
        title={
          customer
            ? t('lpg:report.customerOwed.title')
            : t('lpg:report.companyOwed.title')
        }
      />
      <LpgReport
        docType={customer ? 'lpg_customer_owed' : 'lpg_company_owed'}
        title={
          customer
            ? t('lpg:report.customerOwed.title')
            : t('lpg:report.companyOwed.title')
        }
        url={
          customer
            ? API_LPG_REPORT_CUSTOMER_OWED_URL
            : API_LPG_REPORT_COMPANY_OWED_URL
        }
        params={{ party: party?.value || undefined }}
        subtitle={party?.label}
        autoLoad
        filters={
          <div className="min-w-[260px]">
            <label className={`${FIELD_LABEL} block text-sm`}>
              {customer ? t('lpg:col.customer') : t('lpg:col.supplier')}
            </label>
            <DdlMultiline
              acType={'3'}
              value={party}
              onSelect={(o: any) =>
                setParty(o ? { value: o.value, label: o.label } : null)
              }
              className="w-full"
            />
          </div>
        }
        columns={[
          {
            key: 'party_name',
            header: customer ? t('lpg:col.customer') : t('lpg:col.supplier'),
          },
          { key: 'size_name', header: t('lpg:col.size') },
          {
            key: 'out',
            header: customer
              ? t('lpg:col.fullsGiven')
              : t('lpg:col.emptiesSent'),
            num: 'qty',
          },
          {
            key: 'in',
            header: customer
              ? t('lpg:col.emptiesBack')
              : t('lpg:col.fullsReceived'),
            num: 'qty',
          },
          { key: 'owed', header: t('lpg:col.owed'), num: 'qty' },
        ]}
      />
    </>
  );
}
