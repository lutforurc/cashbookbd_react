import { useRef, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { FiToggleLeft, FiToggleRight } from 'react-icons/fi';
import { RowAction, RowActions, RowMenuItem, useRowMenu } from './RowActions';
import { Button } from '../../../pages/UiElements/CustomButtons';

type ActionButtonsProps = {
  row: { id: number; [key: string]: any };
  showEdit?: boolean;
  showDelete?: boolean;
  showToggle?: boolean;
  handleEdit?: (id: number) => void;
  handleDelete?: (id: number) => void;
  handleToggle?: (id: number, enabled: boolean) => void;
  showConfirmId?: number | null;
  setShowConfirmId?: React.Dispatch<React.SetStateAction<number | null>>;
  initialEnabled?: boolean;
};

const ActionButtons: React.FC<ActionButtonsProps> = ({
  row,
  showEdit = false,
  showDelete = false,
  showToggle = false,
  handleEdit,
  handleDelete,
  handleToggle,
  showConfirmId,
  setShowConfirmId,
}) => {
  const { t } = useTranslation();
  const menu = useRowMenu();
  // Where Delete was pressed: the ⋮ list it sat on is gone by the time the confirm opens.
  const deleteRectRef = useRef<DOMRect | null>(null);
  // `fixed` so the confirm box escapes the table cell's overflow and sits
  // right under the delete button.
  const [popupPos, setPopupPos] = useState<{ top: number; left: number } | null>(null);
  const [enabled, setEnabled] = useState(row.status === 1);
  const yesRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (showConfirmId === row.id && deleteRectRef.current) {
      const rect = deleteRectRef.current;
      setPopupPos({
        top: rect.bottom + 10,        // just below the button
        left: rect.left + rect.width / 2, // centre of the button
      });
    } else {
      setPopupPos(null);
    }
  }, [showConfirmId, row.id]);

  // Focus the "Yes" button when the confirm opens, so Enter executes it.
  useEffect(() => {
    if (showConfirmId === row.id && popupPos) {
      yesRef.current?.focus();
    }
  }, [showConfirmId, row.id, popupPos]);

  useEffect(() => {
    setEnabled(row.status === 1);
  }, [row.status]);

  const handleToggleClick = () => {
    const newState = !enabled;
    setEnabled(newState);
    handleToggle && handleToggle(row.id, newState);
  };

  const content = (
    // Lines of the row's ⋮ list (RowActions); standing alone, it opens its own.
    <>
      {/* Edit Button */}
      {showEdit && handleEdit && (
        // ⚠️ handleEdit has always been handed the whole row, whatever its type says.
        <RowAction kind="edit" onClick={() => handleEdit(row as any)} />
      )}

      {/* Delete -- where it was pressed is kept, so the confirm can sit under it. */}
      {showDelete && handleDelete && (
        <RowAction
          kind="delete"
          onClick={(event) => {
            deleteRectRef.current = event.currentTarget.getBoundingClientRect();
            setShowConfirmId?.(row.id);
          }}
        />
      )}

      {/* Delete Confirmation Popup — box right below the delete button */}
      {showDelete && showConfirmId === row.id && popupPos && createPortal(
        <div
          className="fixed z-50"
          style={{
            top: popupPos.top,
            left: popupPos.left,
            transform: 'translateX(-50%)',
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              handleDelete?.(row.id);
              setShowConfirmId?.(null);
            } else if (event.key === 'Escape') {
              event.preventDefault();
              setShowConfirmId?.(null);
            }
          }}
        >
          <div className="relative bg-[rgb(var(--c-surface))] border border-[rgb(var(--c-border))] shadow-md rounded-md px-4 py-3">
            <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-[rgb(var(--c-surface))] border-l border-t border-[rgb(var(--c-border))] rotate-45"></div>
            <p className="text-sm text-[rgb(var(--c-text))] mb-3 text-center whitespace-nowrap">
              Are you sure?
            </p>
            <div className="flex justify-center gap-3">
              <Button
                ref={yesRef}
                onClick={() => {
                  handleDelete?.(row.id);
                  setShowConfirmId?.(null);
                }}
                variant="danger"
                className="px-4 py-1.5 text-sm rounded"
              >
                Yes
              </Button>
              <Button
                onClick={() => setShowConfirmId?.(null)}
                variant="outline"
                className="px-4 py-1.5 text-sm rounded"
              >
                No
              </Button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Enable/Disable Toggle -- a line that says what pressing it does. */}
      {showToggle && handleToggle && (
        <RowMenuItem
          icon={enabled ? FiToggleRight : FiToggleLeft}
          tone={enabled ? 'primary' : 'default'}
          label={enabled ? t('uiLabel.Turn off') : t('uiLabel.Turn on')}
          onClick={handleToggleClick}
        />
      )}
    </>
  );

  return menu ? content : <RowActions>{content}</RowActions>;
};

export default ActionButtons;
