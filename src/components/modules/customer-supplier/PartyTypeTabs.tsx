import { ClientType } from '../../utils/fields/DataConstant';
import { TabLabel, tabPill } from '../../utils/others/RouteTabs';

const TYPES = ClientType.filter((type) => type.id !== '') as { id: number; name: string; name_local: string }[];

/** The type's name in the language on screen, for the Save button. */
export const partyTypeName = (id: unknown) => TYPES.find((type) => String(type.id) === String(id))?.name_local ?? '';

/** Customer / Supplier / Both / Advance: what the party will be saved as. */
const PartyTypeTabs = ({ value, onChange }: { value: unknown; onChange: (id: string) => void }) => (
  <div className="mb-3 flex flex-wrap justify-center gap-2" role="tablist">
    {TYPES.map((type) => {
      const active = String(type.id) === String(value);
      return (
        <button
          key={type.id}
          type="button"
          role="tab"
          aria-selected={active}
          className={tabPill(active)}
          onClick={() => onChange(String(type.id))}
        >
          <TabLabel>{type.name_local}</TabLabel>
        </button>
      );
    })}
  </div>
);

export default PartyTypeTabs;
