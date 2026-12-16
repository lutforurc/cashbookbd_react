import { confirmDialog } from '../../utils/components/confirmDialog';
import { ICON_BUTTON_QUIET, iconButtonQuiet } from '../../../theme/buttonStyles';
import { useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { FiCheck, FiDownload, FiEye, FiPaperclip, FiTrash2, FiUpload, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { ButtonLoading } from '../../../pages/UiElements/CustomButtons';
import InputElement from '../../utils/fields/InputElement';
import InputDatePicker from '../../utils/fields/DatePicker';
import DropdownCommon from '../../utils/utils-functions/DropdownCommon';
import { destroyImportDocument, fetchImportDocument, uploadImportDocument } from './importSlice';
import { IMPORT_DOC_ACCEPT, IMPORT_DOC_MAX_BYTES, IMPORT_DOC_TYPES, dateFromIso, fmt, fmtDate, fmtDay, isoFromDate } from './importConstants';
import type { ImportChecklistRow, ImportDocument, ImportShipment } from './importTypes';

interface Props {
  fileId?: string;
  documents: ImportDocument[];
  checklist: ImportChecklistRow[];
  shipments: ImportShipment[];
  canManage: boolean;
  onChanged: () => void;
}

const blankForm = { doc_type: 'proforma_invoice', doc_no: '', doc_date: '', expiry_date: '', shipment_id: '' };

/** The file's papers: upload, open, delete, and per stage which ones are still missing. */
const ImportDocumentsTab = ({ fileId, documents, checklist, shipments, canManage, onChanged }: Props) => {
  const { t } = useTranslation('common');
  const dispatch = useDispatch<any>();
  const [form, setForm] = useState(blankForm);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  if (!fileId) return <p className="py-6 text-center text-sm text-[rgb(var(--c-text-muted))]">{t('importFile.saveFirst')}</p>;

  const docLabel = (type: string, fallback?: string) => t(`importFile.docTypes.${type}`, fallback || type);
  const savedShipments = shipments.filter((s) => s.id);

  const pick = (chosen?: File | null) => {
    if (!chosen) return;
    const okType = /\.(pdf|jpe?g|png)$/i.test(chosen.name);
    if (!okType) {
      toast.error(t('importFile.docWrongType'));
    } else if (chosen.size > IMPORT_DOC_MAX_BYTES) {
      toast.error(t('importFile.docTooLarge'));
    } else {
      setFile(chosen);
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const upload = () => {
    if (!file) return;
    const body = new FormData();
    body.append('file', file);
    body.append('doc_type', form.doc_type);
    (['doc_no', 'doc_date', 'expiry_date', 'shipment_id'] as const).forEach((k) => form[k] && body.append(k, form[k]));
    setBusy('upload');
    dispatch(uploadImportDocument({ id: fileId, form: body }))
      .unwrap()
      .then(() => {
        toast.success(t('importFile.docUploaded'));
        setForm(blankForm);
        setFile(null);
        onChanged();
      })
      .catch((message: any) => message && toast.error(String(message)))
      .finally(() => setBusy(''));
  };

  // The blob lives as an object URL only as long as the browser needs it.
  const open = async (doc: ImportDocument, download: boolean) => {
    const tab = download ? null : window.open('', '_blank');
    setBusy(`${download ? 'd' : 'p'}${doc.id}`);
    try {
      const blob = await fetchImportDocument(doc.id);
      const url = URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement('a');
        a.href = url;
        a.download = doc.original_name || `${doc.doc_type}-${doc.id}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        if (tab) tab.location.href = url;
        else window.open(url, '_blank');
        // The new tab has loaded it by then; a later reload of that tab would not.
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
    } catch (message: any) {
      tab?.close();
      if (message) toast.error(String(message));
    } finally {
      setBusy('');
    }
  };

  const remove = async (doc: ImportDocument) => {
    if (!(await confirmDialog(t('importFile.confirmDeleteDoc')))) return;
    setBusy(`x${doc.id}`);
    dispatch(destroyImportDocument(doc.id))
      .unwrap()
      .then(() => {
        toast.success(t('importFile.docDeleted'));
        onChanged();
      })
      .catch((message: any) => message && toast.error(String(message)))
      .finally(() => setBusy(''));
  };

  const stages = Array.from(new Set(checklist.map((c) => c.stage)));
  const th = 'px-2 py-2 font-medium whitespace-nowrap';
  const td = 'px-2 py-2 text-[rgb(var(--c-text))]';
  const iconButton = `${ICON_BUTTON_QUIET} rounded`;

  return (
    <div className="space-y-4">
      {stages.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold text-[rgb(var(--c-text))]">{t('importFile.checklist')}</h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {stages.map((stage) => (
              <div key={stage} className="rounded-md border border-[rgb(var(--c-border))] p-3">
                <p className="mb-1 text-xs font-medium text-[rgb(var(--c-text-muted))]">{t(`importFile.status.${stage}`, stage)}</p>
                <ul className="space-y-1">
                  {checklist
                    .filter((c) => c.stage === stage)
                    .map((c) => (
                      <li key={c.doc_type} className="flex items-center gap-2 text-sm text-[rgb(var(--c-text))]">
                        {c.present ? (
                          <FiCheck className="shrink-0 text-[rgb(var(--c-success))]" aria-label={t('importFile.present')} />
                        ) : (
                          <FiX className="shrink-0 text-[rgb(var(--c-danger))]" aria-label={t('importFile.missing')} />
                        )}
                        {c.doc_type === 'bill_of_lading' ? t('importFile.blOrAwb') : docLabel(c.doc_type, c.label)}
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-1 text-xs text-[rgb(var(--c-text-muted))]">{t('importFile.checklistHint')}</p>
        </section>
      )}

      {canManage && (
        <section className="rounded-md border border-[rgb(var(--c-border))] p-3">
          <h3 className="mb-2 text-sm font-semibold text-[rgb(var(--c-text))]">{t('importFile.uploadDocument')}</h3>
          <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-2 lg:grid-cols-3">
            <DropdownCommon
              id="importDocType"
              name="doc_type"
              label={t('importFile.docType')}
              value={form.doc_type}
              onChange={(e) => setForm((f) => ({ ...f, doc_type: e.target.value }))}
              data={IMPORT_DOC_TYPES.map((d) => ({ id: d, name: docLabel(d) }))}
            />
            <InputElement
              id="importDocNo"
              name="doc_no"
              label={t('importFile.docNo')}
              placeholder=""
              value={form.doc_no}
              onChange={(e) => setForm((f) => ({ ...f, doc_no: e.target.value }))}
              className="w-full"
            />
            {savedShipments.length > 0 && (
              <DropdownCommon
                id="importDocShipment"
                name="shipment_id"
                label={t('importFile.docShipment')}
                value={form.shipment_id}
                onChange={(e) => setForm((f) => ({ ...f, shipment_id: e.target.value }))}
                data={[{ id: '', name: t('importFile.wholeFile') }, ...savedShipments.map((s, i) => ({ id: String(s.id), name: s.bl_no || t('importFile.shipmentNo', { n: i + 1 }) }))]}
              />
            )}
            <InputDatePicker
              id="importDocDate"
              name="doc_date"
              label={t('importFile.docDate')}
              selectedDate={dateFromIso(form.doc_date)}
              setSelectedDate={(d) => setForm((f) => ({ ...f, doc_date: isoFromDate(d) }))}
              setCurrentDate={() => undefined}
              isClearable
              className="w-full"
            />
            <InputDatePicker
              id="importDocExpiry"
              name="expiry_date"
              label={t('importFile.docExpiry')}
              selectedDate={dateFromIso(form.expiry_date)}
              setSelectedDate={(d) => setForm((f) => ({ ...f, expiry_date: isoFromDate(d) }))}
              setCurrentDate={() => undefined}
              isClearable
              className="w-full"
            />
            <div className="flex flex-wrap items-center gap-2">
              <input ref={inputRef} type="file" accept={IMPORT_DOC_ACCEPT} className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
              <ButtonLoading
                onClick={() => inputRef.current?.click()}
                buttonLoading={false}
                label={t('importFile.chooseFile')}
                className="whitespace-nowrap text-center mr-0"
                icon={<FiPaperclip className="text-lg" />}
              />
              <ButtonLoading
                onClick={upload}
                buttonLoading={busy === 'upload'}
                disabled={!file || !!busy}
                label={t('importFile.upload')}
                variant="primary"
                className="whitespace-nowrap text-center mr-0"
                icon={<FiUpload className="text-lg" />}
              />
            </div>
          </div>
          <p className="mt-2 truncate text-xs text-[rgb(var(--c-text-muted))]">{file ? `${file.name} · ${fmt(file.size / 1024, 0)} KB` : t('importFile.docRules')}</p>
        </section>
      )}

      <div className="overflow-x-auto rounded-md border border-[rgb(var(--c-border))]">
        <table className="w-full text-sm text-left">
          <thead className="bg-[rgb(var(--c-table-head))] text-xs text-[rgb(var(--c-text))]">
            <tr>
              <th className={th}>{t('importFile.docType')}</th>
              <th className={th}>{t('importFile.docNo')}</th>
              <th className={th}>{t('importFile.docDate')}</th>
              <th className={th}>{t('importFile.docExpiry')}</th>
              <th className={th}>{t('importFile.docFile')}</th>
              <th className={th}>{t('importFile.uploadedBy')}</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {documents.map((doc) => (
              <tr key={doc.id} className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td className={td}>{docLabel(doc.doc_type)}</td>
                <td className={td}>{doc.doc_no || '-'}</td>
                <td className={`${td} whitespace-nowrap`}>{fmtDay(doc.doc_date) || '-'}</td>
                <td className={`${td} whitespace-nowrap`}>{fmtDay(doc.expiry_date) || '-'}</td>
                <td className={`${td} max-w-[16rem] truncate`} title={doc.original_name}>
                  {doc.original_name || '-'}
                  {doc.size ? <span className="ml-1 text-xs text-[rgb(var(--c-text-muted))]">({fmt(Number(doc.size) / 1024, 0)} KB)</span> : null}
                </td>
                <td className={td}>
                  {doc.uploaded_by_name || '-'}
                  <span className="block text-xs text-[rgb(var(--c-text-muted))]">{fmtDate(doc.created_at)}</span>
                </td>
                <td className={`${td} whitespace-nowrap`}>
                  <button type="button" disabled={!!busy} onClick={() => open(doc, false)} className={iconButton} title={t('importFile.preview')} aria-label={t('importFile.preview')}>
                    <FiEye />
                  </button>
                  <button type="button" disabled={!!busy} onClick={() => open(doc, true)} className={iconButton} title={t('importFile.download')} aria-label={t('importFile.download')}>
                    <FiDownload />
                  </button>
                  {canManage && (
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => remove(doc)}
                      className={iconButtonQuiet('danger', 'rounded')}
                      title={t('importFile.delete')}
                      aria-label={t('importFile.delete')}
                    >
                      <FiTrash2 />
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {documents.length === 0 && (
              <tr className="border-t border-[rgb(var(--c-border))] bg-[rgb(var(--c-table-body))]">
                <td colSpan={7} className="px-3 py-6 text-center text-[rgb(var(--c-text-muted))]">
                  {t('importFile.noDocuments')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ImportDocumentsTab;
