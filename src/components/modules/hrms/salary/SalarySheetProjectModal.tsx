import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import httpService from '../../../services/httpService';
import {
  API_SALARY_SHEET_PROJECT_SHOW_URL,
  API_SALARY_SHEET_PROJECT_TAG_URL,
} from '../../../services/apiRoutes';
import ConfirmModal from '../../../utils/components/ConfirmModalProps';
import ProjectTagPicker, { NO_PROJECT_TAG, type ProjectTag } from './ProjectTagPicker';

const payloadOf = (response: any) => response?.data?.data?.data;

/**
 * Charge a salary sheet to a real-estate project / building, or take the tag off.
 * Works on a PAID sheet too -- the tag is only a label on the Salary expense line;
 * no amount, voucher or payment changes. Real estate only (the caller shows it for
 * a Real Estate branch, and the server refuses any other).
 */
const SalarySheetProjectModal = ({
  row,
  onClose,
  onSaved,
}: {
  row: any | null;
  onClose: () => void;
  onSaved?: () => void;
}) => {
  const [tag, setTag] = useState<ProjectTag>(NO_PROJECT_TAG);
  const [current, setCurrent] = useState<string>('');
  const [taggable, setTaggable] = useState(true);
  const [saving, setSaving] = useState(false);

  const request = (extra: Record<string, unknown> = {}) => ({
    row: { main_trx: { mtmId: row?.main_trx?.mtmId, branch_id: row?.main_trx?.branch_id } },
    ...extra,
  });

  useEffect(() => {
    if (!row) return;
    setTag(NO_PROJECT_TAG);
    setCurrent('');
    setTaggable(true);
    httpService
      .post(API_SALARY_SHEET_PROJECT_SHOW_URL, request())
      .then((response) => {
        const data = payloadOf(response);
        if (!data) return;
        setTaggable(Boolean(data.taggable));
        setTag({
          projectId: data.project_id ? String(data.project_id) : '',
          buildingId: data.building_id ? String(data.building_id) : '',
        });
        setCurrent(data.project_name ? `${data.project_name}${data.building_name ? ' / ' + data.building_name : ''}` : '');
      })
      .catch(() => {
        /* the interceptor already said what went wrong */
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row]);

  const save = async () => {
    setSaving(true);
    try {
      const response = await httpService.post(
        API_SALARY_SHEET_PROJECT_TAG_URL,
        request({
          project_id: tag.projectId ? Number(tag.projectId) : null,
          building_id: tag.buildingId ? Number(tag.buildingId) : null,
        }),
      );
      if (response?.data?.success === false) throw new Error(response?.data?.message || 'failed');
      toast.success(response?.data?.message || 'Saved.');
      onSaved?.();
      onClose();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || error?.message || 'The project could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ConfirmModal
      show={row !== null}
      title="Project for this salary sheet"
      message={
        <div className="space-y-3 text-sm">
          <p>
            Charges this sheet's Salary cost to a project / building, so Project Cost counts it. No amount or payment
            changes. Choose "No project" to take the tag off.
          </p>
          {current ? <p className="font-semibold">Now: {current}</p> : <p className="text-slate-500">Now: no project</p>}
          {taggable ? (
            <div className="grid grid-cols-1 gap-2">
              <ProjectTagPicker value={tag} onChange={setTag} emptyLabel="No project (take the tag off)" />
            </div>
          ) : (
            <p className="text-amber-700">This sheet has no Salary cost line to tag.</p>
          )}
        </div>
      }
      confirmLabel="Save"
      loading={saving}
      disabled={!taggable}
      className="bg-success hover:opacity-90"
      onCancel={onClose}
      onConfirm={save}
    />
  );
};

export default SalarySheetProjectModal;
