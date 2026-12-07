import { useTranslation } from 'react-i18next';
import HelmetTitle from '../../utils/others/HelmetTitle';

const EditCategory = () => {
  const { t } = useTranslation();
  return (
    <div>
      <HelmetTitle title={t('uiLabel.Edit Category')} />

    </div>
  );
};

export default EditCategory;
