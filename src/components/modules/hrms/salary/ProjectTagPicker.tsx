import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import httpService from '../../../services/httpService';
import {
  API_PROJECT_EXPENSE_BUILDINGS_DDL_URL,
  API_PROJECT_EXPENSE_PROJECTS_DDL_URL,
} from '../../../services/apiRoutes';
import DropdownCommon from '../../../utils/utils-functions/DropdownCommon';

export type ProjectTag = { projectId: string; buildingId: string };
export const NO_PROJECT_TAG: ProjectTag = { projectId: '', buildingId: '' };

const payloadOf = (response: any) => response?.data?.data?.data;

/**
 * Which real-estate project (and, optionally, building) a salary sheet is charged
 * to. Both are optional: empty means the sheet carries no project, as before.
 * REAL ESTATE ONLY: shown when the branch's business type is Real Estate (9, as the
 * Sidebar reads it) and there are projects; nothing at all for any other business.
 * A cost with a project and no building is a cost the whole project carries.
 */
const ProjectTagPicker = ({
  value,
  onChange,
  emptyLabel = 'No project',
}: {
  value: ProjectTag;
  onChange: (next: ProjectTag) => void;
  emptyLabel?: string;
}) => {
  const isRealEstate = useSelector((state: any) => Number(state.settings?.data?.branch?.business_type_id) === 9);
  const [projects, setProjects] = useState<any[]>([]);
  const [buildings, setBuildings] = useState<any[]>([]);

  useEffect(() => {
    if (!isRealEstate) return;
    httpService
      .get(API_PROJECT_EXPENSE_PROJECTS_DDL_URL)
      .then((response) => setProjects(payloadOf(response) || []))
      .catch(() => setProjects([]));
  }, [isRealEstate]);

  useEffect(() => {
    if (!value.projectId) {
      setBuildings([]);
      return;
    }
    httpService
      .get(API_PROJECT_EXPENSE_BUILDINGS_DDL_URL, { params: { project_id: value.projectId } })
      .then((response) => setBuildings(payloadOf(response) || []))
      .catch(() => setBuildings([]));
  }, [value.projectId]);

  if (!isRealEstate || !projects.length) return null;

  return (
    <>
      <div>
        <DropdownCommon
          id="salary_project_id"
          name="salary_project_id"
          value={value.projectId}
          data={[{ id: '', name: emptyLabel }, ...projects.map((p) => ({ id: p.value, name: p.label }))]}
          // A building belongs to one project: changing the project clears it.
          onChange={(e) => onChange({ projectId: e.target.value, buildingId: '' })}
          className="w-full bg-transparent"
        />
      </div>
      {value.projectId ? (
        <div>
          <DropdownCommon
            id="salary_building_id"
            name="salary_building_id"
            value={value.buildingId}
            data={[{ id: '', name: 'Whole project (no building)' }, ...buildings.map((b) => ({ id: b.value, name: b.label }))]}
            onChange={(e) => onChange({ ...value, buildingId: e.target.value })}
            className="w-full bg-transparent"
          />
        </div>
      ) : null}
    </>
  );
};

export default ProjectTagPicker;
