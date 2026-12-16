import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FiBook, FiEdit2, FiSearch, FiTrash2, FiPlus } from 'react-icons/fi';
import Pagination from '../../../utils/utils-functions/Pagination';
import SelectOption from '../../../utils/utils-functions/SelectOption';
import HelmetTitle from '../../../utils/others/HelmetTitle';
import { Button, ButtonLoading } from '../../../../pages/UiElements/CustomButtons';
import Table from '../../../utils/others/Table';
import Loader from '../../../../common/Loader';
import { getCoal1 } from './coal1Sliders';
import SearchInput from '../../../utils/fields/SearchInput';
import LocalNameMissingFilter from '../../../utils/fields/LocalNameMissingFilter';
import { useLanguage } from '../../../../i18n/useLanguage';
import { displayName } from '../../../../i18n/displayName';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const CoaL1 = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { code } = useLanguage();
    const coal1 = useSelector((state) => state.coal1);
    const dispatch = useDispatch();
    const [search, setSearchValue] = useState('');
    const [missingLocal, setMissingLocal] = useState(false);
    const [page, setPage] = useState(0);
    const [perPage, setPerPage] = useState(10);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(0);
    const [buttonLoading, setButtonLoading] = useState(false);
    const [tableData, setTableData] = useState([]);


    useEffect(() => {
        dispatch(getCoal1({ page, perPage, search, missingLocal })); //.finally(() => setIsDataLoading(false));
        setTotalPages(Math.ceil(coal1?.data?.last_page) || 0);
        setTableData(coal1?.data?.data);
        setCurrentPage(page);
    }, [page, perPage, search, missingLocal]);

    useEffect(() => {
        if (coal1?.data?.data) {
            setTableData(coal1.data.data);
            setTotalPages(coal1?.data?.last_page || 0);
            setCurrentPage(coal1?.data?.current_page || 1);
        }
    }, [coal1]);

    const handleSearchButton = (e: any) => {
        setCurrentPage(1);
        setPage(1);
        dispatch(getCoal1({ page, perPage, search, missingLocal }));
        if (coal1?.data?.total >= 0) {
            setTotalPages(Math.ceil(coal1?.data?.total / perPage));
            setTableData(coal1?.data?.data);
        }
    };

    const handleSelectChange = (page: any) => {
        setPerPage(page.target.value);
        setPage(1);
        setCurrentPage(1);
        setTotalPages(Math.ceil(coal1.data.total / page.target.value));
        setTableData(coal1.data.data);
    };
    const handlePageChange = (page: any) => {
        setPerPage(perPage);
        setPage(page);
        setCurrentPage(page);
        setTotalPages(Math.ceil(coal1?.data?.last_page));
        setTableData(coal1.data.data);
    };

    const columns = [
        {
            key: 'serial',
            header: t('stockUi.coa.slNo'),
            headerClass: 'text-center',
            cellClass: 'text-center',
        },
        {
            key: 'name',
            header: t('stockUi.coa.chartOfAccountL1'),
            render: (row: any) => displayName(row, 'name', code),
        },
        {
            key: 'action',
            header: t('uiLabel.Action'),
            width: '180px',
            headerClass: 'text-center',
            cellClass: 'text-center',
            render: (data: any) => (
                <div className="flex justify-center items-center">
                    <>
                        {1 === 2 ? (
                            <>
                                <Button onClick={() => { }} className="text-blue-500">
                                    <FiBook className="cursor-pointer" />
                                </Button>
                                <Button onClick={() => { }} className="text-blue-500">
                                    <FiEdit2 className="cursor-pointer" />
                                </Button>
                                <Button onClick={() => { }} className="text-red-500">
                                    <FiTrash2 className="cursor-pointer" />
                                </Button>
                            </>
                        ) : 
                        <>
                        {t("uiLabel.Don't have permission")}
                        </>}
                    </>
                </div>
            ),
        },
    ];

    return (
        <div>
            <HelmetTitle title={t('uiLabel.Chart of Accounts L1')} />
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2 [&>:last-child]:ml-auto">
                {/* Grouped by kind: the filters together, then the search box
                    with its own button, then New. The search gives way down to 220px,
                    so all three share one line on a tablet and a 1024px screen. */}
                <div className="flex flex-wrap items-center gap-2">
                    <SelectOption
                        onChange={handleSelectChange}
                        className=""
                    />
                    <LocalNameMissingFilter
                        checked={missingLocal}
                        onChange={setMissingLocal}
                        className="ml-1"
                    />
                </div>
                <div className="flex min-w-[min(220px,100%)] flex-1 items-center gap-2">
                    <SearchInput
                        search={search}
                        setSearchValue={setSearchValue}
                        className="w-full text-nowrap"
                    />
                    <ButtonLoading
                        onClick={handleSearchButton}
                        buttonLoading={buttonLoading}
                        label={t('uiLabel.Search')}
                        className="whitespace-nowrap"
                        icon={<FiSearch size={15} />}
                    />
                </div>
                <ButtonLoading
                  onClick={() => navigate('/category/create')}
                  buttonLoading={false}
                  label={t('uiLabel.New COA L1')}
                  className="whitespace-nowrap text-center mr-0 hidden"
                  icon={<FiPlus className="text-lg mr-2" />}
                />
            </div>
            <div className="relative overflow-x-auto overflow-y-hidden">
                {coal1.isLoading == true ? <Loader /> : null}
                <Table columns={columns} data={tableData} className="" />

                {totalPages > 1 ? (
                    <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        handlePageChange={handlePageChange}
                    />
                ) : (
                    ''
                )}


            </div>
        </div>
    );
};

export default CoaL1;


