import { CheckCircle2, Download, Droplets, IndianRupee, Pencil, Plus, Search, Settings2, Trash2, UserPlus, Users, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { WhatsAppIcon } from '../../components/ui/WhatsAppIcon';
import { api, getApiErrorMessage, getBlobApiErrorMessage } from '../../services/api';
import { useAppDispatch, useAppSelector } from '../../store/store';
import { addToast } from '../../store/uiSlice';
import { sanitizeName, sanitizePhone } from '../../utils/validators';
import { formatDate, formatDateTime, formatINR } from '../../utils/format';

function getDefaultShiftByTime(date = new Date()) {
  const hour = date.getHours();
  return hour >= 4 && hour < 14 ? 'MORNING' : 'EVENING';
}

function toLocalDateInputValue(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return toLocalDateInputValue(new Date());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function buildFarmerWhatsAppUrl({ farmer, summary, collections, locationName }) {
  const recent = (collections || []).slice(0, 10);
  const lines = recent.length
    ? recent.map(
        (c) =>
          `• ${formatDate(c.collectionDate)} (${c.shift}): ${c.quantityLitres}L @ ${c.fatPercent}% Fat = ₹${Number(c.totalAmount || 0).toFixed(2)}`
      )
    : ['• No entries found.'];
  const netPending = Number(summary.pendingBalance || 0);
  const balanceLine =
    netPending < 0
      ? `*Advance Paid (To Deduct Next): ₹${Math.abs(netPending).toFixed(2)}*`
      : `*Net Payable (Due): ₹${netPending.toFixed(2)}*`;
  const msg = [
    `*SUDDHANTA DAIRY - FARMER MILK LEDGER*`,
    ...(locationName ? [`Center: ${locationName}`] : []),
    `Farmer: ${farmer.farmerCode ? `[${farmer.farmerCode}] ` : ''}${farmer.name} (${farmer.phone})`,
    `--------------------------`,
    `Total Milk: ${Number(summary.totalLitres || 0)} L (Avg Fat: ${Number(summary.avgFat || 0)}%)`,
    `Total Earned: ₹${Number(summary.totalEarned || 0).toFixed(2)}`,
    `Total Paid: ₹${Number(summary.totalPaid || 0).toFixed(2)}`,
    balanceLine,
    `--------------------------`,
    `*Recent Entries:*`,
    ...lines,
    `--------------------------`,
    `Thank you! - Suddhanta Dairy`,
  ].join('\n');
  const cleanPhone = (farmer.phone || '').replace(/\D/g, '');
  if (cleanPhone.length === 10) return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(msg)}`;
  if (cleanPhone.length === 12 && cleanPhone.startsWith('91')) return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

function buildMilkEntryWhatsAppUrl({ farmer, entry, previousPending, locationName }) {
  const isRejected = entry.qualityStatus === 'REJECTED';
  const bill = isRejected ? 0 : Number(entry.totalAmount || 0);
  const paid = isRejected || entry.paymentMethod === 'CREDIT' ? 0 : Number(entry.paidAmount || 0);
  const prevBal = Number(previousPending || 0);
  const updatedPending = Number((prevBal + bill - paid).toFixed(2));
  const balanceLine =
    updatedPending < 0
      ? `*Remaining Advance Balance: ₹${Math.abs(updatedPending).toFixed(2)}*`
      : `*Updated Pending Balance: ₹${updatedPending.toFixed(2)}*`;
  const msg = [
    `*SUDDHANTA DAIRY - MILK COLLECTION RECEIPT*`,
    ...(locationName ? [`Center: ${locationName}`] : []),
    `Farmer: ${farmer.farmerCode ? `[${farmer.farmerCode}] ` : ''}${farmer.name} (${farmer.phone})`,
    `--------------------------`,
    `Date: ${formatDate(entry.collectionDate || new Date())} (${entry.shift})`,
    `Milk: ${entry.milkType}`,
    `Quantity: ${entry.quantityLitres} L`,
    `Fat: ${entry.fatPercent}% | SNF: ${entry.snfPercent ?? 8.5}%`,
    ...(isRejected
      ? [`Quality: REJECTED`, `*Today Bill: ₹0.00*`]
      : [
          `Rate: ₹${Number(entry.ratePerLitre || 0).toFixed(2)}/L`,
          `*Today Bill: ₹${bill.toFixed(2)}*`,
          ...(paid > 0
            ? [`Paid Now: ₹${paid.toFixed(2)} (${entry.paymentMethod})`]
            : [prevBal < 0 ? `Mode: Ledger (Advance Adjusted)` : `Mode: Credit (Ledger)`]),
        ]),
    `--------------------------`,
    balanceLine,
    `Thank you! - Suddhanta Dairy`,
  ].join('\n');
  const cleanPhone = (farmer.phone || '').replace(/\D/g, '');
  if (cleanPhone.length === 10) return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(msg)}`;
  if (cleanPhone.length === 12 && cleanPhone.startsWith('91')) return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export function MilkProcurementPage() {
  const { user } = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isShopUser = ['SHOP_ADMIN', 'SHOP_STAFF'].includes(user?.role || '');
  const isPlantUser = ['PLANT_ADMIN', 'PLANT_STAFF'].includes(user?.role || '');
  const canEditFatRates = ['SUPER_ADMIN', 'PLANT_ADMIN', 'SHOP_ADMIN'].includes(user?.role || '');
  const canEditCollectionDate = ['SUPER_ADMIN', 'PLANT_ADMIN', 'SHOP_ADMIN'].includes(user?.role || '');

  const [tab, setTab] = useState('collections');
  const [collections, setCollections] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [suppliers, setSuppliers] = useState([]);
  const [plants, setPlants] = useState([]);
  const [shops, setShops] = useState([]);
  const [loading, setLoading] = useState(true);

  const [adminLocType, setAdminLocType] = useState('PLANT');
  const [adminPlantId, setAdminPlantId] = useState('');
  const [adminShopId, setAdminShopId] = useState('');

  const [rateInfo, setRateInfo] = useState({
    locationName: '',
    milkFatRates: { cowRatePerFat: 7.5, buffaloRatePerFat: 8.5, mixedRatePerFat: 8.0 },
    looseMilkProductId: '',
    availableMilkLitres: 0,
    milkProducts: [],
  });

  const [rateModalOpen, setRateModalOpen] = useState(false);
  const [rateForm, setRateForm] = useState({
    cowRatePerFat: '7.5',
    buffaloRatePerFat: '8.5',
    mixedRatePerFat: '8',
    looseMilkProductId: '',
  });

  const [milkOpen, setMilkOpen] = useState(false);
  const [editingMilkId, setEditingMilkId] = useState(null);
  const [deleteMilkTarget, setDeleteMilkTarget] = useState(null);
  const [deletingMilk, setDeletingMilk] = useState(false);
  const [deleteFarmerTarget, setDeleteFarmerTarget] = useState(null);
  const [deletingFarmer, setDeletingFarmer] = useState(false);
  const [deletePaymentTarget, setDeletePaymentTarget] = useState(null);
  const [deletingPayment, setDeletingPayment] = useState(false);
  const [supOpen, setSupOpen] = useState(false);
  const [editingFarmerId, setEditingFarmerId] = useState(null);
  const [modalFarmerQuery, setModalFarmerQuery] = useState('');
  const [highlightedFarmerIdx, setHighlightedFarmerIdx] = useState(0);
  const [tableSearch, setTableSearch] = useState('');
  const [debouncedTableSearch, setDebouncedTableSearch] = useState('');
  const [ledgerData, setLedgerData] = useState(null);
  const [sendingWaFarmerId, setSendingWaFarmerId] = useState(null);
  const [downloadingPdfFarmerId, setDownloadingPdfFarmerId] = useState(null);
  const getLocalTodayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const [todaySummary, setTodaySummary] = useState({
    date: getLocalTodayIso(),
    totalEntries: 0,
    acceptedEntries: 0,
    totalLitres: 0,
    avgFat: 0,
    avgSnf: 0,
    totalAmount: 0,
    totalPaid: 0,
  });
  const [collectionPdfStart, setCollectionPdfStart] = useState(getLocalTodayIso);
  const [collectionPdfEnd, setCollectionPdfEnd] = useState(getLocalTodayIso);
  const [collectionPdfFarmerId, setCollectionPdfFarmerId] = useState('');
  const [collectionPdfMode, setCollectionPdfMode] = useState('FARMER_SUMMARY');
  const [downloadingCollectionPdf, setDownloadingCollectionPdf] = useState(false);
  const [pdfStartDate, setPdfStartDate] = useState('');
  const [pdfEndDate, setPdfEndDate] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [payNote, setPayNote] = useState('');
  const [paying, setPaying] = useState(false);
  const [submittingMilk, setSubmittingMilk] = useState(false);
  const [autoWhatsAppOnSave, setAutoWhatsAppOnSave] = useState(true);
  const [lastSavedWhatsApp, setLastSavedWhatsApp] = useState(null);
  const [savingFarmer, setSavingFarmer] = useState(false);
  const [savingRates, setSavingRates] = useState(false);
  const [shiftManuallyChanged, setShiftManuallyChanged] = useState(false);
  const farmerSearchInputRef = useRef(null);
  const quantityInputRef = useRef(null);
  const fatInputRef = useRef(null);
  const submittingMilkRef = useRef(false);
  const savingFarmerRef = useRef(false);
  const payingFarmerRef = useRef(false);
  const payIdempotencyKeyRef = useRef('');
  const milkIdempotencyKeyRef = useRef('');
  const generateMilkIdempotencyKey = () => `milk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  const getRatePerFatForType = (milkType, rates = rateInfo.milkFatRates) => {
    if (milkType === 'BUFFALO') return Number(rates?.buffaloRatePerFat ?? 8.5);
    if (milkType === 'MIXED') return Number(rates?.mixedRatePerFat ?? 8.0);
    return Number(rates?.cowRatePerFat ?? 7.5);
  };

  const [milkForm, setMilkForm] = useState({
    supplierId: '',
    milkProductId: '',
    collectionDate: toLocalDateInputValue(),
    shift: getDefaultShiftByTime(),
    milkType: 'BUFFALO',
    quantityLitres: '4.4',
    fatPercent: '6.0',
    snfPercent: '8.5',
    ratePerFat: '8.5',
    ratePerLitre: '51',
    qualityStatus: 'ACCEPTED',
    paymentMethod: 'CREDIT',
    paidAmount: '',
    notes: '',
  });

  const [supForm, setSupForm] = useState({
    farmerCode: '',
    name: '',
    phone: '',
    address: '',
    supplierType: 'FARMER',
    openingBalance: '0',
    bankDetails: '',
    isActive: true,
  });

  const openAddFarmerModal = () => {
    setEditingFarmerId(null);
    setSupForm({
      farmerCode: '',
      name: '',
      phone: '',
      address: '',
      supplierType: 'FARMER',
      openingBalance: '0',
      bankDetails: '',
      isActive: true,
    });
    setSupOpen(true);
  };

  const openEditFarmerModal = (farmer) => {
    setEditingFarmerId(farmer._id);
    setSupForm({
      farmerCode: farmer.farmerCode || '',
      name: farmer.name || '',
      phone: farmer.phone || '',
      address: farmer.address || '',
      supplierType: farmer.supplierType || 'FARMER',
      openingBalance: String(farmer.openingBalance ?? 0),
      bankDetails: farmer.bankDetails || '',
      isActive: farmer.isActive !== false,
    });
    setSupOpen(true);
  };

  const buildScopeQuery = useCallback(
    (locType = adminLocType, pid = adminPlantId, sid = adminShopId) => {
      const qs = new URLSearchParams();
      if (isSuperAdmin) {
        qs.set('locationType', locType);
        if (locType === 'PLANT' && pid) qs.set('plantId', pid);
        if (locType === 'SHOP' && sid) qs.set('shopId', sid);
      }
      return qs;
    },
    [isSuperAdmin, adminLocType, adminPlantId, adminShopId]
  );

  const loadLocationsOnce = useCallback(async () => {
    if (!isSuperAdmin) return { pid: '', sid: '' };
    const [pRes, sRes] = await Promise.all([api.get('/admin/plants?activeOnly=true'), api.get('/admin/shops?activeOnly=true')]);
    const pList = pRes.data.data || [];
    const sList = sRes.data.data || [];
    setPlants(pList);
    setShops(sList);
    const pid = adminPlantId || pList[0]?._id || '';
    const sid = adminShopId || sList[0]?._id || '';
    if (!adminPlantId && pid) setAdminPlantId(pid);
    if (!adminShopId && sid) setAdminShopId(sid);
    return { pid, sid };
  }, [isSuperAdmin, adminPlantId, adminShopId]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      let pid = adminPlantId;
      let sid = adminShopId;
      if (isSuperAdmin && !plants.length && !shops.length) {
        const res = await loadLocationsOnce();
        pid = res.pid;
        sid = res.sid;
      }

      const scopeQs = buildScopeQuery(adminLocType, pid, sid);
      const colQs = new URLSearchParams(scopeQs);
      colQs.set('page', String(page));
      colQs.set('limit', '20');
      if (debouncedTableSearch.trim()) {
        colQs.set('search', debouncedTableSearch.trim());
      }

      const supQs = new URLSearchParams(scopeQs);
      supQs.set('supplierType', 'FARMER');

      const canQueryRates = !isSuperAdmin || (adminLocType === 'PLANT' ? Boolean(pid) : Boolean(sid));

      const [mRes, sRes, rRes] = await Promise.allSettled([
        api.get(`/plant/milk-collections?${colQs.toString()}`),
        api.get(`/plant/suppliers?${supQs.toString()}`),
        canQueryRates ? api.get(`/plant/milk-rates?${scopeQs.toString()}`) : Promise.resolve(null),
      ]);

      if (mRes.status === 'fulfilled') {
        setCollections(mRes.value.data.data || []);
        setTotalPages(mRes.value.data.meta?.totalPages || 1);
        if (mRes.value.data.meta?.todaySummary) {
          setTodaySummary(mRes.value.data.meta.todaySummary);
        }
      } else {
        dispatch(addToast({ type: 'error', message: getApiErrorMessage(mRes.reason) }));
      }

      if (sRes.status === 'fulfilled') {
        setSuppliers(sRes.value.data.data || []);
      } else {
        dispatch(addToast({ type: 'error', message: getApiErrorMessage(sRes.reason) }));
      }

      if (!canQueryRates) {
        setRateInfo({
          locationName: '',
          milkFatRates: { cowRatePerFat: 7.5, buffaloRatePerFat: 8.5, mixedRatePerFat: 8.0 },
          looseMilkProductId: '',
          availableMilkLitres: 0,
          milkProducts: [],
        });
      } else if (rRes.status === 'fulfilled' && rRes.value) {
        const rd = rRes.value.data.data;
        setRateInfo(rd);
        setRateForm({
          cowRatePerFat: String(rd.milkFatRates?.cowRatePerFat ?? 7.5),
          buffaloRatePerFat: String(rd.milkFatRates?.buffaloRatePerFat ?? 8.5),
          mixedRatePerFat: String(rd.milkFatRates?.mixedRatePerFat ?? 8.0),
          looseMilkProductId: rd.looseMilkProductId || '',
        });
      }
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setLoading(false);
    }
  }, [dispatch, isSuperAdmin, plants.length, shops.length, loadLocationsOnce, buildScopeQuery, adminLocType, adminPlantId, adminShopId, page, debouncedTableSearch]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedTableSearch(tableSearch.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [tableSearch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSuppliers = useMemo(() => suppliers.filter((s) => s.isActive !== false), [suppliers]);

  const selectMilkFarmer = (farmer) => {
    if (!farmer) return;
    setMilkForm((prev) => ({ ...prev, supplierId: farmer._id }));
    setModalFarmerQuery('');
    setTimeout(() => {
      quantityInputRef.current?.focus();
      quantityInputRef.current?.select?.();
    }, 30);
  };

  const getNumericIdMatch = (farmerCode, query) => {
    const codeDigits = String(farmerCode || '').replace(/\D/g, '');
    if (!codeDigits) return { matched: false, exact: false };
    const qDigits = String(query || '').replace(/\D/g, '');
    if (!qDigits) return { matched: false, exact: false };
    const exact = Number(codeDigits) === Number(qDigits);
    const matched = exact || codeDigits.includes(qDigits);
    return { matched, exact };
  };

  const modalFilteredFarmers = useMemo(() => {
    const q = modalFarmerQuery.trim().toLowerCase();
    if (!q) return [];
    const isNumericQuery = /^\d+$/.test(q);
    if (isNumericQuery) {
      const idMatches = activeSuppliers
        .map((s) => ({ s, ...getNumericIdMatch(s.farmerCode, q) }))
        .filter((x) => x.matched)
        .sort((a, b) => Number(b.exact) - Number(a.exact) || (a.s.farmerCode || '').localeCompare(b.s.farmerCode || ''))
        .map((x) => x.s);
      const idSet = new Set(idMatches.map((x) => x._id));
      const phoneMatches = q.length >= 4
        ? activeSuppliers.filter((s) => !idSet.has(s._id) && (s.phone || '').toLowerCase().includes(q))
        : [];
      return [...idMatches, ...phoneMatches];
    }
    const qDigits = q.replace(/\D/g, '');
    return activeSuppliers
      .filter((s) => {
        const code = (s.farmerCode || '').toLowerCase();
        const name = (s.name || '').toLowerCase();
        const idNumMatch = qDigits ? getNumericIdMatch(s.farmerCode, qDigits).exact : false;
        return code.includes(q) || name.includes(q) || idNumMatch;
      })
      .sort((a, b) => {
        const aExact = (a.farmerCode || '').toLowerCase() === q || (a.name || '').toLowerCase().startsWith(q);
        const bExact = (b.farmerCode || '').toLowerCase() === q || (b.name || '').toLowerCase().startsWith(q);
        return Number(bExact) - Number(aExact);
      });
  }, [activeSuppliers, modalFarmerQuery]);

  const tableFilteredSuppliers = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter(
      (s) =>
        (s.farmerCode || '').toLowerCase().includes(q) ||
        (s.name || '').toLowerCase().includes(q) ||
        (s.phone || '').toLowerCase().includes(q) ||
        (s.address || '').toLowerCase().includes(q)
    );
  }, [suppliers, tableSearch]);

  const selectedMilkFarmer = useMemo(
    () => suppliers.find((s) => s._id === milkForm.supplierId) || null,
    [suppliers, milkForm.supplierId]
  );

  const buildFreshMilkForm = (shift = getDefaultShiftByTime(), milkProductId = '', collectionDate = toLocalDateInputValue()) => {
    const defaultType = 'BUFFALO';
    const defaultFat = '6.0';
    const rpf = getRatePerFatForType(defaultType);
    const rpl = (Number(defaultFat) * rpf).toFixed(2);
    return {
      supplierId: '',
      milkProductId: milkProductId || rateInfo.looseMilkProductId || rateInfo.milkProducts?.[0]?._id || '',
      collectionDate,
      shift,
      milkType: defaultType,
      quantityLitres: '',
      fatPercent: defaultFat,
      snfPercent: '8.5',
      ratePerFat: String(rpf),
      ratePerLitre: rpl,
      qualityStatus: 'ACCEPTED',
      paymentMethod: 'CREDIT',
      paidAmount: '',
      notes: '',
    };
  };

  const openMilkEntryModal = () => {
    setEditingMilkId(null);
    setShiftManuallyChanged(false);
    setModalFarmerQuery('');
    setLastSavedWhatsApp(null);
    milkIdempotencyKeyRef.current = generateMilkIdempotencyKey();
    setMilkForm(buildFreshMilkForm(getDefaultShiftByTime()));
    setMilkOpen(true);
    setTimeout(() => farmerSearchInputRef.current?.focus(), 0);
  };

  const openEditMilkModal = (entry) => {
    setEditingMilkId(entry._id);
    setShiftManuallyChanged(false);
    setModalFarmerQuery('');
    setMilkForm({
      supplierId: entry.supplierId?._id || entry.supplierId || '',
      milkProductId: entry.milkProductId || rateInfo.looseMilkProductId || rateInfo.milkProducts?.[0]?._id || '',
      collectionDate: entry.collectionDate ? toLocalDateInputValue(new Date(entry.collectionDate)) : toLocalDateInputValue(),
      shift: entry.shift || getDefaultShiftByTime(),
      milkType: entry.milkType || 'BUFFALO',
      quantityLitres: String(entry.quantityLitres ?? ''),
      fatPercent: String(entry.fatPercent ?? ''),
      snfPercent: String(entry.snfPercent ?? '8.5'),
      ratePerFat: String(entry.ratePerFat ?? getRatePerFatForType(entry.milkType)),
      ratePerLitre: String(entry.ratePerLitre ?? ''),
      qualityStatus: entry.qualityStatus || 'ACCEPTED',
      paymentMethod: entry.paymentMethod || 'CREDIT',
      paidAmount: entry.paymentMethod === 'CREDIT' ? '' : String(entry.paidAmount ?? ''),
      notes: entry.notes || '',
    });
    setMilkOpen(true);
  };

  const handleDeleteMilk = async () => {
    if (!deleteMilkTarget || deletingMilk) return;
    setDeletingMilk(true);
    try {
      await api.delete(`/plant/milk-collections/${deleteMilkTarget._id}`);
      dispatch(addToast({ type: 'success', message: 'Milk entry deleted and tank/ledger reversed' }));
      if (ledgerData?.supplier?._id) {
        await openFarmerLedger(ledgerData.supplier._id);
      }
      setDeleteMilkTarget(null);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setDeletingMilk(false);
    }
  };

  const handleDeleteFarmer = async () => {
    if (!deleteFarmerTarget || deletingFarmer) return;
    setDeletingFarmer(true);
    try {
      await api.delete(`/plant/suppliers/${deleteFarmerTarget._id}`);
      dispatch(addToast({ type: 'success', message: 'Farmer deleted from ledger' }));
      if (ledgerData?.supplier?._id === deleteFarmerTarget._id) {
        setLedgerData(null);
      }
      setDeleteFarmerTarget(null);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setDeletingFarmer(false);
    }
  };

  const handleDeleteFarmerPayment = async () => {
    if (!ledgerData?.supplier?._id || !deletePaymentTarget || deletingPayment) return;
    setDeletingPayment(true);
    try {
      await api.delete(`/plant/farmers/${ledgerData.supplier._id}/payments/${deletePaymentTarget._id}`);
      dispatch(addToast({ type: 'success', message: 'Farmer payment deleted & Register/balance updated' }));
      await openFarmerLedger(ledgerData.supplier._id);
      setDeletePaymentTarget(null);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setDeletingPayment(false);
    }
  };

  const handleMilkFieldChange = (field, val) => {
    if (field === 'shift') setShiftManuallyChanged(true);
    setMilkForm((prev) => {
      const next = { ...prev, [field]: val };
      if (field === 'qualityStatus' && val === 'REJECTED') {
        next.paidAmount = '';
      } else if (field === 'paymentMethod' && val === 'CREDIT') {
        next.paidAmount = '';
      } else if (field === 'milkType') {
        const rpf = getRatePerFatForType(val);
        next.ratePerFat = String(rpf);
        next.ratePerLitre = (Number(next.fatPercent || 0) * rpf).toFixed(2);
      } else if (field === 'fatPercent') {
        next.ratePerLitre = (Number(val || 0) * Number(next.ratePerFat || 0)).toFixed(2);
      } else if (field === 'ratePerFat') {
        next.ratePerLitre = (Number(next.fatPercent || 0) * Number(val || 0)).toFixed(2);
      }
      return next;
    });
  };

  const handleRecordMilk = async (e) => {
    e.preventDefault();
    if (submittingMilkRef.current || submittingMilk) return;
    if (!milkForm.supplierId) {
      dispatch(addToast({ type: 'error', message: 'Please search and select a Farmer first' }));
      return;
    }
    const qtyNum = Number(milkForm.quantityLitres);
    const fatNum = Number(milkForm.fatPercent);
    const ratePerFatNum = Number(milkForm.ratePerFat || 0);
    const ratePerLitreNum = Number(milkForm.ratePerLitre || 0);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
      dispatch(addToast({ type: 'error', message: 'Quantity (Litres) must be greater than 0' }));
      return;
    }
    if (!Number.isFinite(fatNum) || fatNum < 0 || fatNum > 15) {
      dispatch(addToast({ type: 'error', message: 'Fat % must be between 0 and 15' }));
      return;
    }
    if (milkForm.qualityStatus === 'ACCEPTED' && fatNum <= 0) {
      dispatch(addToast({ type: 'error', message: 'Fat % must be greater than 0 for accepted milk' }));
      return;
    }
    if (!Number.isFinite(ratePerFatNum) || ratePerFatNum < 0 || !Number.isFinite(ratePerLitreNum) || ratePerLitreNum < 0) {
      dispatch(addToast({ type: 'error', message: 'Milk rates cannot be negative' }));
      return;
    }
    const maxPayable = milkForm.qualityStatus === 'REJECTED' ? 0 : Number((qtyNum * ratePerLitreNum).toFixed(2));
    if (milkForm.qualityStatus !== 'REJECTED' && milkForm.paymentMethod !== 'CREDIT' && milkForm.paidAmount !== '') {
      const paidVal = Number(milkForm.paidAmount);
      if (!Number.isFinite(paidVal) || paidVal < 0 || paidVal > maxPayable + 0.01) {
        dispatch(addToast({ type: 'error', message: `Paid amount must be between ₹0 and ₹${maxPayable.toFixed(2)}` }));
        return;
      }
    }
    const targetFarmer = selectedMilkFarmer;
    const shouldOpenWhatsApp = !editingMilkId && autoWhatsAppOnSave && Boolean(targetFarmer);
    const waTab = shouldOpenWhatsApp ? window.open('about:blank', '_blank') : null;
    submittingMilkRef.current = true;
    setSubmittingMilk(true);
    try {
      const locPayload = isShopUser
        ? { locationType: 'SHOP', shopId: user?.shopId }
        : isPlantUser
        ? { locationType: 'PLANT', plantId: user?.plantId }
        : {
            locationType: adminLocType,
            plantId: adminLocType === 'PLANT' ? adminPlantId : null,
            shopId: adminLocType === 'SHOP' ? adminShopId : null,
          };

      const payload = {
        supplierId: milkForm.supplierId,
        milkProductId: milkForm.milkProductId || undefined,
        ...(canEditCollectionDate && milkForm.collectionDate ? { collectionDate: milkForm.collectionDate } : {}),
        shift: milkForm.shift,
        milkType: milkForm.milkType,
        quantityLitres: Number(milkForm.quantityLitres),
        fatPercent: fatNum,
        ...(milkForm.snfPercent !== '' ? { snfPercent: Number(milkForm.snfPercent) } : {}),
        ratePerFat: ratePerFatNum,
        ratePerLitre: ratePerLitreNum,
        qualityStatus: milkForm.qualityStatus,
        paymentMethod: milkForm.paymentMethod,
        ...(milkForm.qualityStatus !== 'REJECTED' && milkForm.paymentMethod !== 'CREDIT' && milkForm.paidAmount !== '' ? { paidAmount: Number(milkForm.paidAmount) } : {}),
        notes: milkForm.notes,
      };
      if (editingMilkId) {
        await api.patch(`/plant/milk-collections/${editingMilkId}`, payload);
        dispatch(addToast({ type: 'success', message: 'Milk entry updated & tank/ledger synced' }));
        setMilkOpen(false);
        setEditingMilkId(null);
      } else {
        const key = milkIdempotencyKeyRef.current || generateMilkIdempotencyKey();
        milkIdempotencyKeyRef.current = key;
        const saveRes = await api.post('/plant/milk-collections', { ...locPayload, ...payload, idempotencyKey: key });
        const savedEntry = saveRes.data?.data?.entry || saveRes.data?.data || {
          ...payload,
          totalAmount: estimatedTotal,
          paidAmount: payload.paymentMethod === 'CREDIT' ? 0 : (payload.paidAmount ?? estimatedTotal),
          collectionDate: payload.collectionDate || new Date().toISOString(),
        };
        if (targetFarmer) {
          const waUrl = buildMilkEntryWhatsAppUrl({
            farmer: targetFarmer,
            entry: savedEntry,
            previousPending: targetFarmer.stats?.pendingBalance ?? 0,
            locationName: rateInfo.locationName,
          });
          setLastSavedWhatsApp({
            url: waUrl,
            farmerName: targetFarmer.name,
            amount: Number(savedEntry.totalAmount || 0),
          });
          if (shouldOpenWhatsApp) {
            if (waTab && !waTab.closed) {
              waTab.location.href = waUrl;
            } else {
              window.open(waUrl, '_blank', 'noopener,noreferrer');
            }
          }
        } else if (waTab && !waTab.closed) {
          waTab.close();
        }
        dispatch(addToast({ type: 'success', message: 'Milk collection saved! Ready for next farmer entry.' }));
        milkIdempotencyKeyRef.current = generateMilkIdempotencyKey();
        setModalFarmerQuery('');
        const nextShift = shiftManuallyChanged ? milkForm.shift : getDefaultShiftByTime();
        setMilkForm(buildFreshMilkForm(nextShift, milkForm.milkProductId, milkForm.collectionDate || toLocalDateInputValue()));
        setTimeout(() => farmerSearchInputRef.current?.focus(), 50);
      }
      loadData();
    } catch (err) {
      if (waTab && !waTab.closed) {
        waTab.close();
      }
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      submittingMilkRef.current = false;
      setSubmittingMilk(false);
    }
  };

  const handleSaveFatRates = async (e) => {
    e.preventDefault();
    if (savingRates) return;
    setSavingRates(true);
    try {
      const locPayload = isShopUser
        ? { locationType: 'SHOP', shopId: user?.shopId }
        : isPlantUser
        ? { locationType: 'PLANT', plantId: user?.plantId }
        : {
            locationType: adminLocType,
            plantId: adminLocType === 'PLANT' ? adminPlantId : null,
            shopId: adminLocType === 'SHOP' ? adminShopId : null,
          };

      await api.patch('/plant/milk-rates', {
        ...locPayload,
        cowRatePerFat: Number(rateForm.cowRatePerFat),
        buffaloRatePerFat: Number(rateForm.buffaloRatePerFat),
        mixedRatePerFat: Number(rateForm.mixedRatePerFat),
        looseMilkProductId: rateForm.looseMilkProductId || null,
      });
      dispatch(addToast({ type: 'success', message: 'Milk Fat rates updated successfully' }));
      setRateModalOpen(false);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setSavingRates(false);
    }
  };

  const handleSaveSupplier = async (e) => {
    e.preventDefault();
    if (savingFarmerRef.current || savingFarmer) return;
    if (supForm.phone.replace(/\D/g, '').length < 10) {
      dispatch(addToast({ type: 'error', message: 'Please enter a valid 10+ digit mobile number' }));
      return;
    }
    savingFarmerRef.current = true;
    setSavingFarmer(true);
    try {
      const locPayload = isShopUser
        ? { locationType: 'SHOP', shopId: user?.shopId }
        : isPlantUser
        ? { locationType: 'PLANT', plantId: user?.plantId }
        : {
            locationType: adminLocType,
            plantId: adminLocType === 'PLANT' ? adminPlantId : null,
            shopId: adminLocType === 'SHOP' ? adminShopId : null,
          };

      if (editingFarmerId) {
        await api.patch(`/plant/suppliers/${editingFarmerId}`, {
          farmerCode: supForm.farmerCode || undefined,
          name: supForm.name,
          phone: supForm.phone.trim(),
          address: supForm.address,
          openingBalance: Number(supForm.openingBalance || 0),
          bankDetails: supForm.bankDetails,
          isActive: supForm.isActive,
        });
        dispatch(addToast({ type: 'success', message: 'Farmer details updated successfully' }));
        if (ledgerData?.supplier?._id === editingFarmerId) {
          openFarmerLedger(editingFarmerId);
        }
      } else {
        await api.post('/plant/suppliers', {
          ...supForm,
          phone: supForm.phone.trim(),
          farmerCode: supForm.farmerCode || undefined,
          ...locPayload,
          openingBalance: Number(supForm.openingBalance || 0),
        });
        dispatch(addToast({ type: 'success', message: 'Farmer added successfully' }));
      }
      setSupOpen(false);
      setEditingFarmerId(null);
      setSupForm({ farmerCode: '', name: '', phone: '', address: '', supplierType: 'FARMER', openingBalance: '0', bankDetails: '', isActive: true });
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      savingFarmerRef.current = false;
      setSavingFarmer(false);
    }
  };

  const openFarmerLedger = async (supplierId) => {
    try {
      const res = await api.get(`/plant/farmers/${supplierId}/ledger`);
      payIdempotencyKeyRef.current = `farmer-pay-${supplierId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setLedgerData(res.data.data);
      setPayAmount('');
      setPayNote('');
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    }
  };

  const handleSendFarmerWhatsApp = async (supplier) => {
    if (!supplier?._id || sendingWaFarmerId) return;
    setSendingWaFarmerId(supplier._id);
    const waTab = window.open('about:blank', '_blank');
    try {
      const res = await api.get(`/plant/farmers/${supplier._id}/ledger`);
      const data = res.data.data;
      const waUrl = buildFarmerWhatsAppUrl({
        farmer: data.supplier || supplier,
        summary: data.summary || {},
        collections: data.collections || [],
        locationName: rateInfo.locationName,
      });
      if (waTab) {
        waTab.location.href = waUrl;
      } else {
        window.open(waUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      if (waTab) waTab.close();
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      setSendingWaFarmerId(null);
    }
  };

  const handleDownloadCollectionsPdf = async (
    start = collectionPdfStart,
    end = collectionPdfEnd,
    farmerId = collectionPdfFarmerId,
    mode = collectionPdfMode
  ) => {
    if (downloadingCollectionPdf) return;
    setDownloadingCollectionPdf(true);
    try {
      const qs = new URLSearchParams(buildScopeQuery());
      qs.set('mode', mode || 'FARMER_SUMMARY');
      if (start) qs.set('startDate', start);
      if (end) qs.set('endDate', end);
      if (farmerId) {
        qs.set('supplierId', farmerId);
      } else if (debouncedTableSearch) {
        qs.set('search', debouncedTableSearch);
      }
      const qStr = qs.toString();
      const res = await api.get(`/plant/milk-collections/pdf${qStr ? `?${qStr}` : ''}`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      const selectedFarmer = farmerId ? suppliers.find((s) => s._id === farmerId) : null;
      const farmerSlug = selectedFarmer
        ? `${String(selectedFarmer.farmerCode || selectedFarmer.name).replace(/[^a-zA-Z0-9._-]/g, '-')}-`
        : '';
      const prefix = mode === 'ENTRIES' ? 'milk-collection' : 'milk-farmer-summary';
      const period = start && end && start !== end ? `${start}-to-${end}` : (start || end || getLocalTodayIso());
      a.download = `${prefix}-${farmerSlug}${period}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: await getBlobApiErrorMessage(err) }));
    } finally {
      setDownloadingCollectionPdf(false);
    }
  };

  const handleDownloadFarmerPdf = async (supplier, start = '', end = '') => {
    if (!supplier?._id || downloadingPdfFarmerId) return;
    setDownloadingPdfFarmerId(supplier._id);
    try {
      const qs = new URLSearchParams();
      if (start) qs.set('startDate', start);
      if (end) qs.set('endDate', end);
      const qStr = qs.toString();
      const res = await api.get(`/plant/farmers/${supplier._id}/ledger/pdf${qStr ? `?${qStr}` : ''}`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      const code = String(supplier.farmerCode || supplier.phone || supplier._id).replace(/[^a-zA-Z0-9._-]/g, '-');
      a.download = `farmer-ledger-${code}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      dispatch(addToast({ type: 'error', message: await getBlobApiErrorMessage(err) }));
    } finally {
      setDownloadingPdfFarmerId(null);
    }
  };

  const handlePayFarmer = async (e) => {
    e.preventDefault();
    if (!ledgerData?.supplier?._id || payingFarmerRef.current || paying) return;
    const payVal = Number(payAmount);
    if (!Number.isFinite(payVal) || payVal <= 0) {
      dispatch(addToast({ type: 'error', message: 'Enter a valid payment amount greater than 0' }));
      return;
    }
    payingFarmerRef.current = true;
    setPaying(true);
    try {
      const idempKey = payIdempotencyKeyRef.current || `farmer-pay-${ledgerData.supplier._id}-${Date.now()}`;
      payIdempotencyKeyRef.current = idempKey;
      await api.post(`/plant/farmers/${ledgerData.supplier._id}/pay`, {
        amount: payVal,
        paymentMethod: payMethod,
        notes: payNote,
        idempotencyKey: idempKey,
      });
      const currentPending = Number(ledgerData.summary?.pendingBalance || 0);
      const isAdvance = currentPending < payVal;
      dispatch(addToast({
        type: 'success',
        message: isAdvance
          ? 'Payment & Advance recorded! Extra amount will auto-deduct from future milk bills.'
          : 'Farmer payment recorded & Cash/Online Register updated!',
      }));
      setPayAmount('');
      setPayNote('');
      await openFarmerLedger(ledgerData.supplier._id);
      loadData();
    } catch (err) {
      dispatch(addToast({ type: 'error', message: getApiErrorMessage(err) }));
    } finally {
      payingFarmerRef.current = false;
      setPaying(false);
    }
  };

  const estimatedTotal =
    milkForm.qualityStatus === 'REJECTED'
      ? 0
      : Number(milkForm.quantityLitres || 0) * Number(milkForm.ratePerLitre || 0);

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1F2937]">Farmer Milk Procurement &amp; Fat-Based Ledger</h2>
          <p className="text-xs text-[#64748B]">
            Record farmer milk collections by Fat %, sync tank stock automatically, and manage farmer payments.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canEditFatRates && (
            <button
              onClick={() => {
                setRateForm({
                  cowRatePerFat: String(rateInfo.milkFatRates?.cowRatePerFat ?? 7.5),
                  buffaloRatePerFat: String(rateInfo.milkFatRates?.buffaloRatePerFat ?? 8.5),
                  mixedRatePerFat: String(rateInfo.milkFatRates?.mixedRatePerFat ?? 8.0),
                  looseMilkProductId: rateInfo.looseMilkProductId || '',
                });
                setRateModalOpen(true);
              }}
              className="btn-secondary"
            >
              <Settings2 className="h-4 w-4" /> Set Fat Rates (₹/Fat)
            </button>
          )}
          <button onClick={openAddFarmerModal} className="btn-secondary">
            <UserPlus className="h-4 w-4" /> Add Farmer
          </button>
          <button onClick={openMilkEntryModal} className="btn-primary">
            <Droplets className="h-4 w-4" /> Milk Collection Entry
          </button>
        </div>
      </div>

      {/* Super Admin Location Picker */}
      {isSuperAdmin && (
        <div className="card flex flex-wrap items-center gap-3 p-3.5">
          <div>
            <label className="label-text">Location Type</label>
            <select
              value={adminLocType}
              onChange={(e) => {
                setAdminLocType(e.target.value);
                setPage(1);
              }}
              className="input-field w-36"
            >
              <option value="PLANT">Dairy Plant</option>
              <option value="SHOP">Retail Shop</option>
            </select>
          </div>
          {adminLocType === 'PLANT' ? (
            <div>
              <label className="label-text">Select Plant</label>
              <select
                value={adminPlantId}
                onChange={(e) => {
                  setAdminPlantId(e.target.value);
                  setPage(1);
                }}
                className="input-field w-64"
              >
                {plants.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label className="label-text">Select Shop</label>
              <select
                value={adminShopId}
                onChange={(e) => {
                  setAdminShopId(e.target.value);
                  setPage(1);
                }}
                className="input-field w-64"
              >
                {shops.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Active Fat Rates & Milk Tank Banner */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="card border-emerald-200 bg-[#F0FDF4] p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#14532D]">Milk Tank Stock</p>
          <p className="mt-1 text-xl font-extrabold text-[#166534]">{rateInfo.availableMilkLitres ?? 0} L</p>
          <p className="text-[11px] text-[#475569]">{rateInfo.locationName || 'Current Location'}</p>
        </div>
        <div className="card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#64748B]">Cow Rate / Fat</p>
          <p className="mt-1 text-lg font-bold text-[#1F2937]">{formatINR(rateInfo.milkFatRates?.cowRatePerFat ?? 7.5)} / Fat</p>
          <p className="text-[11px] text-[#64748B]">e.g. 4.5% Fat = {formatINR(4.5 * (rateInfo.milkFatRates?.cowRatePerFat ?? 7.5))}/L</p>
        </div>
        <div className="card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#64748B]">Buffalo Rate / Fat</p>
          <p className="mt-1 text-lg font-bold text-[#1F2937]">{formatINR(rateInfo.milkFatRates?.buffaloRatePerFat ?? 8.5)} / Fat</p>
          <p className="text-[11px] text-[#64748B]">e.g. 6.5% Fat = {formatINR(6.5 * (rateInfo.milkFatRates?.buffaloRatePerFat ?? 8.5))}/L</p>
        </div>
        <div className="card p-3.5">
          <p className="text-[11px] font-semibold uppercase text-[#64748B]">Mixed Rate / Fat</p>
          <p className="mt-1 text-lg font-bold text-[#1F2937]">{formatINR(rateInfo.milkFatRates?.mixedRatePerFat ?? 8.0)} / Fat</p>
          <p className="text-[11px] text-[#64748B]">Editable per entry if needed</p>
        </div>
      </div>

      {/* Tabs + Direct Farmer Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setTab('collections')} className={tab === 'collections' ? 'btn-primary' : 'btn-secondary'}>
            <Droplets className="h-4 w-4" /> Milk Entries ({collections.length})
          </button>
          <button onClick={() => setTab('farmers')} className={tab === 'farmers' ? 'btn-primary' : 'btn-secondary'}>
            <Users className="h-4 w-4" /> Farmers &amp; Ledger ({tableFilteredSuppliers.length})
          </button>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={tableSearch}
            onChange={(e) => {
              setTableSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search Farmer ID (1, 2, 3), Name, Phone..."
            className="input-field pl-9 pr-8"
          />
          {tableSearch && (
            <button
              type="button"
              onClick={() => {
                setTableSearch('');
                setPage(1);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#1F2937]"
              title="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {tab === 'collections' ? (
        <div className="space-y-3">
          {/* Today's Milk Summary + Custom Date-Range PDF Download */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card border-emerald-200 bg-[#F0FDF4]/60 p-3.5">
              <p className="text-[11px] font-semibold uppercase text-[#14532D]">Today&apos;s Milk Collected</p>
              <p className="mt-1 text-xl font-bold text-[#166534]">{Number(todaySummary.totalLitres || 0).toFixed(2)} L</p>
              <p className="text-[11px] text-[#64748B]">
                {todaySummary.acceptedEntries || 0} accepted of {todaySummary.totalEntries || 0} entry(s)
              </p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] font-semibold uppercase text-[#64748B]">Today&apos;s Average Fat</p>
              <p className="mt-1 text-xl font-bold text-[#1F2937]">{Number(todaySummary.avgFat || 0).toFixed(2)}%</p>
              <p className="text-[11px] text-[#64748B]">Avg SNF: {Number(todaySummary.avgSnf || 0).toFixed(2)}%</p>
            </div>
            <div className="card p-3.5">
              <p className="text-[11px] font-semibold uppercase text-[#64748B]">Today&apos;s Milk Bill</p>
              <p className="mt-1 text-xl font-bold text-[#1F2937]">{formatINR(todaySummary.totalAmount || 0)}</p>
              <p className="text-[11px] text-[#166534]">Paid: {formatINR(todaySummary.totalPaid || 0)}</p>
            </div>
          </div>

          <div className="card flex flex-wrap items-end justify-between gap-3 bg-[#FFFDF5] p-3.5 text-xs">
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[180px]">
                <label className="mb-0.5 block text-[10px] font-semibold uppercase text-[#64748B]">Report Type</label>
                <select
                  value={collectionPdfMode}
                  onChange={(e) => setCollectionPdfMode(e.target.value)}
                  className="input-field bg-white py-1.5 text-xs font-semibold text-[#14532D]"
                >
                  <option value="FARMER_SUMMARY">Farmer Summary (1 Row / ID)</option>
                  <option value="ENTRIES">Date-wise Entries</option>
                </select>
              </div>
              <div className="min-w-[220px] flex-1 sm:flex-none">
                <label className="mb-0.5 block text-[10px] font-semibold uppercase text-[#64748B]">Farmer (Optional)</label>
                <SearchableSelect
                  value={collectionPdfFarmerId}
                  onChange={setCollectionPdfFarmerId}
                  allLabel="All Farmers"
                  placeholder="All Farmers (Search ID/name/phone)"
                  options={suppliers.map((s) => ({
                    value: s._id,
                    label: `${s.farmerCode ? `[${s.farmerCode}] ` : ''}${s.name}`,
                    subLabel: s.phone || 'No phone',
                    searchText: `${s.farmerCode || ''} ${s.name || ''} ${s.phone || ''}`,
                  }))}
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-semibold uppercase text-[#64748B]">From Date</label>
                <input
                  type="date"
                  value={collectionPdfStart}
                  onChange={(e) => setCollectionPdfStart(e.target.value)}
                  className="input-field bg-white py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-semibold uppercase text-[#64748B]">To Date</label>
                <input
                  type="date"
                  value={collectionPdfEnd}
                  onChange={(e) => setCollectionPdfEnd(e.target.value)}
                  className="input-field bg-white py-1.5 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const today = getLocalTodayIso();
                  setCollectionPdfStart(today);
                  setCollectionPdfEnd(today);
                }}
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-semibold text-[#14532D] hover:bg-[#F0FDF4]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => {
                  const end = new Date();
                  const start = new Date();
                  start.setDate(end.getDate() - 6);
                  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                  setCollectionPdfStart(fmt(start));
                  setCollectionPdfEnd(fmt(end));
                }}
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-semibold text-[#14532D] hover:bg-[#F0FDF4]"
              >
                Last 7 Days
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const start = new Date(now.getFullYear(), now.getMonth(), 1);
                  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                  setCollectionPdfStart(fmt(start));
                  setCollectionPdfEnd(fmt(now));
                }}
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-semibold text-[#14532D] hover:bg-[#F0FDF4]"
              >
                This Month
              </button>
            </div>
            <button
              type="button"
              disabled={downloadingCollectionPdf}
              onClick={() => handleDownloadCollectionsPdf(collectionPdfStart, collectionPdfEnd)}
              className="btn-primary px-3.5 py-2 text-xs disabled:opacity-60"
            >
              <Download className="h-4 w-4" /> {downloadingCollectionPdf ? 'Generating PDF...' : 'Download Milk PDF'}
            </button>
          </div>

          <DataTable
            loading={loading}
            data={collections}
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
            columns={[
            {
              key: 'date',
              header: 'Date / Shift',
              render: (m) => (
                <div>
                  <p className="text-xs font-medium">{formatDateTime(m.collectionDate)}</p>
                  <span className="text-[11px] text-[#64748B]">
                    {m.shift} • {m.milkType}
                  </span>
                </div>
              ),
            },
            {
              key: 'sup',
              header: 'Farmer',
              render: (m) => (
                <button
                  type="button"
                  onClick={() => m.supplierId?._id && openFarmerLedger(m.supplierId._id)}
                  className="text-left hover:underline"
                >
                  <div className="flex items-center gap-1.5">
                    {m.supplierId?.farmerCode && (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#14532D]">
                        {m.supplierId.farmerCode}
                      </span>
                    )}
                    <span className="font-semibold text-[#14532D]">{m.supplierId?.name || '-'}</span>
                  </div>
                  {(m.supplierId?.phone || m.supplierId?.address) && (
                    <p className="text-[11px] text-[#64748B]">
                      {m.supplierId?.phone} {m.supplierId?.address ? `• ${m.supplierId.address}` : ''}
                    </p>
                  )}
                </button>
              ),
            },
            { key: 'qty', header: 'Qty (L)', render: (m) => <span className="font-bold">{m.quantityLitres} L</span> },
            { key: 'qc', header: 'Fat / SNF', render: (m) => `${m.fatPercent}% / ${m.snfPercent}%` },
            {
              key: 'rate',
              header: 'Fat Rate & Price/L',
              render: (m) => (
                <div className="text-xs">
                  <p className="font-semibold text-[#1F2937]">{formatINR(m.ratePerLitre)}/L</p>
                  {m.ratePerFat > 0 && <p className="text-[11px] text-[#64748B]">@{formatINR(m.ratePerFat)}/Fat</p>}
                </div>
              ),
            },
            { key: 'qual', header: 'Quality', render: (m) => <StatusBadge status={m.qualityStatus} /> },
            {
              key: 'amt',
              header: 'Total Bill',
              render: (m) => <span className="font-bold text-[#166534]">{formatINR(m.totalAmount)}</span>,
            },
            { key: 'pay', header: 'Payment', render: (m) => <StatusBadge status={m.paymentStatus} /> },
            {
              key: 'act',
              header: 'Actions',
              render: (m) => (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditMilkModal(m)}
                    className="btn-secondary px-2 py-1 text-xs"
                    title="Edit Milk Entry"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteMilkTarget(m)}
                    className="inline-flex items-center justify-center rounded-lg border border-red-200 px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                    title="Delete Milk Entry"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ),
            },
          ]}
        />
        </div>
      ) : (
        <DataTable
          loading={loading}
          data={tableFilteredSuppliers}
          mobilePrimaryKey="name"
          emptyMessage={tableSearch ? 'No farmers matched your search.' : "No farmers added yet. Click 'Add Farmer' above."}
          columns={[
            {
              key: 'id',
              header: 'Farmer ID',
              render: (s) => (
                <span className="inline-block rounded bg-emerald-100 px-2 py-0.5 font-mono text-xs font-bold text-[#14532D]">
                  {s.farmerCode || '-'}
                </span>
              ),
            },
            {
              key: 'name',
              header: 'Farmer',
              render: (s) => (
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-[#1F2937]">{s.name}</p>
                    {s.isActive === false && (
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">Inactive</span>
                    )}
                  </div>
                  <p className="text-xs text-[#64748B]">{s.phone} {s.address ? `• ${s.address}` : ''}</p>
                </div>
              ),
            },
            { key: 'qty', header: 'Total Milk', render: (s) => <span className="font-semibold">{s.stats?.totalLitres || 0} L</span> },
            { key: 'earned', header: 'Total Earned', render: (s) => formatINR(s.stats?.totalEarned || 0) },
            { key: 'paid', header: 'Total Paid', render: (s) => <span className="text-emerald-700">{formatINR(s.stats?.totalPaid || 0)}</span> },
            {
              key: 'due',
              header: 'Balance (Due / Adv)',
              render: (s) => {
                const bal = Number(s.stats?.pendingBalance || 0);
                if (bal > 0) {
                  return <span className="font-bold text-red-600">Due: {formatINR(bal)}</span>;
                }
                if (bal < 0) {
                  return (
                    <div>
                      <span className="font-bold text-amber-700">Adv: {formatINR(Math.abs(bal))}</span>
                      <p className="text-[10px] text-[#64748B]">Deduct next time</p>
                    </div>
                  );
                }
                return <span className="font-semibold text-emerald-700">₹0.00</span>;
              },
            },
            {
              key: 'act',
              header: 'Actions & Ledger',
              render: (s) => (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditFarmerModal(s)}
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                    title="Edit Farmer Details"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button type="button" onClick={() => openFarmerLedger(s._id)} className="btn-primary px-3 py-1.5 text-xs">
                    <IndianRupee className="h-3.5 w-3.5" /> Ledger / Pay
                  </button>
                  <button
                    type="button"
                    disabled={sendingWaFarmerId === s._id}
                    onClick={() => handleSendFarmerWhatsApp(s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-[#F0FDF4] px-2.5 py-1.5 text-xs font-semibold text-[#166534] hover:bg-emerald-100 disabled:opacity-60"
                    title="Send Farmer Account on WhatsApp"
                  >
                    <WhatsAppIcon className="h-3.5 w-3.5 text-[#25D366]" /> {sendingWaFarmerId === s._id ? 'Opening...' : 'WhatsApp'}
                  </button>
                  <button
                    type="button"
                    disabled={downloadingPdfFarmerId === s._id}
                    onClick={() => handleDownloadFarmerPdf(s)}
                    className="btn-secondary px-2.5 py-1.5 text-xs disabled:opacity-60"
                    title="Download Producer Ledger PDF Slip"
                  >
                    <Download className="h-3.5 w-3.5" /> {downloadingPdfFarmerId === s._id ? 'PDF...' : 'PDF'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteFarmerTarget(s)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100"
                    title="Delete Farmer from Ledger"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}

      {/* Milk Collection Entry Modal */}
      <Modal
        open={milkOpen}
        onClose={() => {
          setMilkOpen(false);
          setEditingMilkId(null);
        }}
        title={editingMilkId ? 'Edit Milk Collection Entry' : 'Record Farmer Milk Collection'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleRecordMilk} className="space-y-4">
          <div className="space-y-2 rounded-xl border border-[#E5E7EB] bg-[#FFFDF5] p-3">
            <div className="flex items-center justify-between">
              <label className="label-text mb-0">Search &amp; Select Farmer (ID, Name, Mobile, Village)</label>
              <button
                type="button"
                onClick={() => {
                  setMilkOpen(false);
                  setEditingMilkId(null);
                  openAddFarmerModal();
                }}
                className="text-xs font-semibold text-[#166534] hover:underline"
              >
                + Add New Farmer
              </button>
            </div>

            {selectedMilkFarmer ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-[#F0FDF4] px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#166534] px-2 py-0.5 font-mono text-xs font-bold text-white">
                      {selectedMilkFarmer.farmerCode || 'ID'}
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#14532D]">{selectedMilkFarmer.name}</p>
                      <p className="text-[11px] text-[#475569]">
                        {selectedMilkFarmer.phone} {selectedMilkFarmer.address ? `• ${selectedMilkFarmer.address}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMilkForm({ ...milkForm, supplierId: '' });
                      setModalFarmerQuery('');
                      setTimeout(() => farmerSearchInputRef.current?.focus(), 0);
                    }}
                    className="btn-secondary px-2.5 py-1 text-xs"
                  >
                    Change
                  </button>
                </div>
                {(selectedMilkFarmer.stats?.pendingBalance || 0) < 0 && (
                  <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                    Advance Paid Balance: {formatINR(Math.abs(selectedMilkFarmer.stats.pendingBalance))} — Keep mode &quot;Credit (Ledger)&quot; to auto-deduct from this milk bill!
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    ref={farmerSearchInputRef}
                    type="text"
                    autoFocus
                    value={modalFarmerQuery}
                    onChange={(e) => {
                      setModalFarmerQuery(e.target.value);
                      setHighlightedFarmerIdx(0);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        if (!modalFilteredFarmers.length) return;
                        setHighlightedFarmerIdx((prev) => Math.min(modalFilteredFarmers.slice(0, 30).length - 1, prev + 1));
                        return;
                      }
                      if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        setHighlightedFarmerIdx((prev) => Math.max(0, prev - 1));
                        return;
                      }
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const q = modalFarmerQuery.trim();
                        if (!modalFilteredFarmers.length) return;
                        const exactById = /^\d+$/.test(q)
                          ? modalFilteredFarmers.find((s) => getNumericIdMatch(s.farmerCode, q).exact)
                          : modalFilteredFarmers.find((s) => (s.farmerCode || '').toLowerCase() === q.toLowerCase());
                        if (exactById && highlightedFarmerIdx === 0) {
                          selectMilkFarmer(exactById);
                        } else {
                          const target = modalFilteredFarmers[highlightedFarmerIdx] || modalFilteredFarmers[0];
                          selectMilkFarmer(target);
                        }
                      }
                    }}
                    placeholder="Search by Farmer ID (e.g. 1, 001, KIS-001) or Name..."
                    className="input-field bg-white pl-9"
                  />
                </div>
                {modalFarmerQuery.trim().length > 0 && (
                  <div className="max-h-44 divide-y divide-[#E5E7EB] overflow-y-auto rounded-lg border border-[#E5E7EB] bg-white">
                    {modalFilteredFarmers.length === 0 ? (
                      <p className="p-3 text-center text-xs text-[#64748B]">
                        No matching farmer found. Check Farmer ID or Name.
                      </p>
                    ) : (
                      modalFilteredFarmers.slice(0, 30).map((s, idx) => (
                        <button
                          key={s._id}
                          type="button"
                          onClick={() => selectMilkFarmer(s)}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition ${
                            idx === highlightedFarmerIdx ? 'bg-[#DCFCE7]' : 'hover:bg-[#F0FDF4]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#14532D]">
                              {s.farmerCode || 'FARMER'}
                            </span>
                            <div>
                              <p className="font-semibold text-[#1F2937]">{s.name}</p>
                              {s.address && (
                                <p className="text-[11px] text-[#64748B]">{s.address}</p>
                              )}
                            </div>
                          </div>
                          <span className="font-semibold text-[#166534]">Select &rarr;</span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={`grid gap-3 ${canEditCollectionDate ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
            {canEditCollectionDate && (
              <div>
                <label className="label-text">Entry Date</label>
                <input
                  type="date"
                  required
                  max={toLocalDateInputValue()}
                  value={milkForm.collectionDate || toLocalDateInputValue()}
                  onChange={(e) => handleMilkFieldChange('collectionDate', e.target.value)}
                  className="input-field"
                />
                <p className="mt-1 text-[10px] text-[#64748B]">Select current or past date</p>
              </div>
            )}
            <div>
              <label className="label-text">Shift (Auto / Editable)</label>
              <select value={milkForm.shift} onChange={(e) => handleMilkFieldChange('shift', e.target.value)} className="input-field">
                <option value="MORNING">Morning</option>
                <option value="EVENING">Evening</option>
              </select>
              <p className="mt-1 text-[10px] text-[#64748B]">Auto: 4 AM–2 PM Morning • 2 PM–2 AM Evening</p>
            </div>
            <div>
              <label className="label-text">Milk Type</label>
              <select value={milkForm.milkType} onChange={(e) => handleMilkFieldChange('milkType', e.target.value)} className="input-field">
                <option value="COW">Cow</option>
                <option value="BUFFALO">Buffalo</option>
                <option value="MIXED">Mixed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-text">Quantity (Litres)</label>
              <input
                ref={quantityInputRef}
                type="number"
                step="0.01"
                min="0.01"
                required
                placeholder="e.g. 2 or 4.4"
                value={milkForm.quantityLitres}
                onChange={(e) => handleMilkFieldChange('quantityLitres', e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (Number(milkForm.quantityLitres) > 0) {
                      fatInputRef.current?.focus();
                      fatInputRef.current?.select?.();
                    } else {
                      dispatch(addToast({ type: 'error', message: 'Please enter milk quantity first' }));
                    }
                  }
                }}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Fat %</label>
              <input
                ref={fatInputRef}
                type="number"
                step="0.01"
                min="0"
                max="15"
                required
                value={milkForm.fatPercent}
                onChange={(e) => handleMilkFieldChange('fatPercent', e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (milkForm.qualityStatus === 'ACCEPTED' && Number(milkForm.fatPercent) <= 0) {
                      dispatch(addToast({ type: 'error', message: 'Fat % must be greater than 0' }));
                      return;
                    }
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">SNF % (Optional)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="15"
                value={milkForm.snfPercent}
                onChange={(e) => handleMilkFieldChange('snfPercent', e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-lg border border-emerald-200 bg-[#F0FDF4]/60 p-3">
            <div>
              <label className="label-text">₹ / Fat (Editable)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={milkForm.ratePerFat}
                onChange={(e) => handleMilkFieldChange('ratePerFat', e.target.value)}
                className="input-field bg-white"
              />
              <p className="mt-1 text-[10px] text-[#64748B]">Editable per farmer if needed</p>
            </div>
            <div>
              <label className="label-text">Rate / Litre (₹ Editable)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={milkForm.ratePerLitre}
                onChange={(e) => setMilkForm({ ...milkForm, ratePerLitre: e.target.value })}
                className="input-field bg-white font-bold text-[#14532D]"
              />
              <p className="mt-1 text-[10px] text-[#64748B]">Auto: Fat % × ₹/Fat (or edit directly)</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="label-text">Quality Test</label>
              <select value={milkForm.qualityStatus} onChange={(e) => handleMilkFieldChange('qualityStatus', e.target.value)} className="input-field">
                <option value="ACCEPTED">Accepted</option>
                <option value="REJECTED">Rejected</option>
              </select>
            </div>
            <div>
              <label className="label-text">Payment Mode</label>
              <select value={milkForm.paymentMethod} onChange={(e) => handleMilkFieldChange('paymentMethod', e.target.value)} className="input-field">
                <option value="CREDIT">Credit (Ledger)</option>
                <option value="CASH">Cash Register</option>
                <option value="ONLINE">Online / UPI Register</option>
              </select>
            </div>
            {milkForm.paymentMethod !== 'CREDIT' && milkForm.qualityStatus !== 'REJECTED' && (
              <div>
                <label className="label-text">Paid Now (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder={estimatedTotal.toFixed(2)}
                  value={milkForm.paidAmount}
                  onChange={(e) => setMilkForm({ ...milkForm, paidAmount: e.target.value })}
                  className="input-field"
                />
              </div>
            )}
          </div>

          <div className="rounded-lg bg-[#14532D] p-3 text-sm font-bold text-white">
            Farmer Bill Amount: {formatINR(estimatedTotal)}
          </div>

          {!editingMilkId && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-[#F0FDF4] px-3 py-2 text-xs">
              <label className="flex items-center gap-2 font-semibold text-[#14532D]">
                <input
                  type="checkbox"
                  checked={autoWhatsAppOnSave}
                  onChange={(e) => setAutoWhatsAppOnSave(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#166534]"
                />
                Redirect to WhatsApp receipt after save
              </label>
              {lastSavedWhatsApp && (
                <a
                  href={lastSavedWhatsApp.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-[#166534] underline"
                >
                  <WhatsAppIcon className="h-3.5 w-3.5 text-[#25D366]" /> Open Receipt ({lastSavedWhatsApp.farmerName})
                </a>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setMilkOpen(false);
                setEditingMilkId(null);
              }}
              className="btn-secondary"
            >
              {editingMilkId ? 'Cancel' : 'Close'}
            </button>
            <button type="submit" disabled={submittingMilk} className="btn-primary">
              {submittingMilk ? 'Saving...' : editingMilkId ? 'Update Milk Entry' : 'Save & Next Farmer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Update Default Fat Rates Modal (Admin Only) */}
      <Modal open={rateModalOpen} onClose={() => setRateModalOpen(false)} title={`Milk Fat Rates — ${rateInfo.locationName || ''}`}>
        <form onSubmit={handleSaveFatRates} className="space-y-4">
          <p className="text-xs text-[#64748B]">
            Rate/Litre is calculated using <strong>Fat % × ₹ per Fat</strong>.
          </p>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-text">Cow (₹ / Fat)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                required
                value={rateForm.cowRatePerFat}
                onChange={(e) => setRateForm({ ...rateForm, cowRatePerFat: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Buffalo (₹ / Fat)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                required
                value={rateForm.buffaloRatePerFat}
                onChange={(e) => setRateForm({ ...rateForm, buffaloRatePerFat: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Mixed (₹ / Fat)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                required
                value={rateForm.mixedRatePerFat}
                onChange={(e) => setRateForm({ ...rateForm, mixedRatePerFat: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          {rateInfo.milkProducts?.length > 0 && (
            <div>
              <label className="label-text">Default Loose Milk Tank Product</label>
              <select
                value={rateForm.looseMilkProductId}
                onChange={(e) => setRateForm({ ...rateForm, looseMilkProductId: e.target.value })}
                className="input-field"
              >
                {rateInfo.milkProducts.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.unit})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRateModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={savingRates} className="btn-primary disabled:opacity-50">{savingRates ? 'Saving...' : 'Save Fat Rates'}</button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Farmer Modal */}
      <Modal
        open={supOpen}
        onClose={() => {
          setSupOpen(false);
          setEditingFarmerId(null);
        }}
        title={editingFarmerId ? 'Edit Farmer' : 'Add Milk Farmer'}
      >
        <form onSubmit={handleSaveSupplier} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label-text">Farmer ID No.</label>
              <input
                value={supForm.farmerCode}
                onChange={(e) => setSupForm({ ...supForm, farmerCode: e.target.value.toUpperCase() })}
                className="input-field font-mono"
                placeholder="Auto (1, 2, 3...)"
              />
            </div>
            <div className="col-span-2">
              <label className="label-text">Farmer Name</label>
              <input required minLength={2} title="Enter letters only (at least 2 characters)" value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: sanitizeName(e.target.value) })} className="input-field" placeholder="Farmer full name" />
            </div>
          </div>
          <div>
            <label className="label-text">Mobile Number</label>
            <input type="tel" inputMode="numeric" maxLength={10} pattern="\d{10}" title="Enter a valid 10-digit mobile number" required minLength={10} value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: sanitizePhone(e.target.value) })} className="input-field" placeholder="10-digit mobile" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Village / Address</label>
              <input value={supForm.address} onChange={(e) => setSupForm({ ...supForm, address: e.target.value })} className="input-field" />
            </div>
            <div>
              <label className="label-text">Opening Balance (₹ Due)</label>
              <input type="number" min="0" value={supForm.openingBalance} onChange={(e) => setSupForm({ ...supForm, openingBalance: e.target.value })} className="input-field" />
            </div>
          </div>
          <div>
            <label className="label-text">Bank / UPI Details (Optional)</label>
            <input value={supForm.bankDetails} onChange={(e) => setSupForm({ ...supForm, bankDetails: e.target.value })} className="input-field" placeholder="UPI ID or Account number" />
          </div>
          {editingFarmerId && (
            <label className="flex items-center gap-2 text-xs font-medium text-[#1F2937]">
              <input
                type="checkbox"
                checked={supForm.isActive}
                onChange={(e) => setSupForm({ ...supForm, isActive: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-[#166534]"
              />
              Farmer Active (visible in milk entry dropdown)
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setSupOpen(false);
                setEditingFarmerId(null);
              }}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={savingFarmer} className="btn-primary disabled:opacity-50">
              <Plus className="h-4 w-4" /> {savingFarmer ? 'Saving...' : editingFarmerId ? 'Update Farmer' : 'Save Farmer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Farmer Ledger & Payment Settlement Modal */}
      <Modal
        open={Boolean(ledgerData) && !deleteMilkTarget && !deletePaymentTarget}
        onClose={() => setLedgerData(null)}
        title={`Farmer Ledger — ${ledgerData?.supplier?.farmerCode ? `[${ledgerData.supplier.farmerCode}] ` : ''}${ledgerData?.supplier?.name || ''}`}
        maxWidth="max-w-3xl"
      >
        {ledgerData && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#E5E7EB] bg-[#FFFDF5] p-3">
                <p className="text-[11px] text-[#64748B]">Total Milk</p>
                <p className="text-base font-bold text-[#1F2937]">{ledgerData.summary.totalLitres} L</p>
                <p className="text-[10px] text-[#64748B]">Avg Fat: {ledgerData.summary.avgFat}%</p>
              </div>
              <div className="rounded-lg border border-[#E5E7EB] bg-[#F0FDF4] p-3">
                <p className="text-[11px] text-[#64748B]">Total Earned</p>
                <p className="text-base font-bold text-[#166534]">{formatINR(ledgerData.summary.totalEarned)}</p>
              </div>
              <div className="rounded-lg border border-white bg-white p-3">
                <p className="text-[11px] text-[#64748B]">Total Paid</p>
                <p className="text-base font-bold text-[#1F2937]">{formatINR(ledgerData.summary.totalPaid)}</p>
              </div>
              <div className={`rounded-lg border p-3 ${ledgerData.summary.pendingBalance < 0 ? 'border-amber-200 bg-amber-50' : 'border-red-200 bg-red-50'}`}>
                <p className={`text-[11px] ${ledgerData.summary.pendingBalance < 0 ? 'text-amber-800' : 'text-red-700'}`}>
                  {ledgerData.summary.pendingBalance < 0 ? 'Advance Paid (Deduct Next)' : 'Pending Payable (Due)'}
                </p>
                <p className={`text-base font-bold ${ledgerData.summary.pendingBalance < 0 ? 'text-amber-800' : 'text-red-700'}`}>
                  {formatINR(Math.abs(ledgerData.summary.pendingBalance || 0))}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-[#64748B]">
                Mobile: <strong>{ledgerData.supplier.phone}</strong> {ledgerData.supplier.bankDetails ? `• Bank/UPI: ${ledgerData.supplier.bankDetails}` : ''}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={buildFarmerWhatsAppUrl({
                    farmer: ledgerData.supplier,
                    summary: ledgerData.summary,
                    collections: ledgerData.collections,
                    locationName: rateInfo.locationName,
                  })}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-[#F0FDF4] px-3 py-1.5 text-xs font-semibold text-[#166534] hover:bg-emerald-100"
                >
                  <WhatsAppIcon className="h-4 w-4 text-[#25D366]" /> Send Ledger on WhatsApp
                </a>
                <button
                  type="button"
                  disabled={downloadingPdfFarmerId === ledgerData.supplier._id}
                  onClick={() => handleDownloadFarmerPdf(ledgerData.supplier, pdfStartDate, pdfEndDate)}
                  className="btn-secondary px-3 py-1.5 text-xs disabled:opacity-60"
                >
                  <Download className="h-4 w-4" /> {downloadingPdfFarmerId === ledgerData.supplier._id ? 'Generating...' : 'Download Ledger PDF'}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-2 rounded-lg border border-[#E5E7EB] bg-[#F8F9F7] px-3 py-2 text-xs">
              <div>
                <label className="mb-0.5 block text-[10px] font-semibold text-[#64748B]">PDF From</label>
                <input type="date" value={pdfStartDate} onChange={(e) => setPdfStartDate(e.target.value)} className="input-field bg-white py-1 text-xs" />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-semibold text-[#64748B]">PDF To</label>
                <input type="date" value={pdfEndDate} onChange={(e) => setPdfEndDate(e.target.value)} className="input-field bg-white py-1 text-xs" />
              </div>
              <button
                type="button"
                onClick={() => {
                  const end = new Date();
                  const start = new Date();
                  start.setDate(end.getDate() - 9);
                  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                  setPdfStartDate(fmt(start));
                  setPdfEndDate(fmt(end));
                }}
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-semibold text-[#14532D] hover:bg-[#F0FDF4]"
              >
                Last 10 Days
              </button>
              <button
                type="button"
                onClick={() => {
                  setPdfStartDate('');
                  setPdfEndDate('');
                }}
                className="rounded-lg border border-[#E5E7EB] bg-white px-2.5 py-1.5 font-semibold text-[#64748B] hover:bg-slate-100"
              >
                All Dates
              </button>
            </div>

            <form onSubmit={handlePayFarmer} className="rounded-xl border border-emerald-200 bg-[#F0FDF4]/60 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase text-[#14532D]">
                  {ledgerData.summary.pendingBalance > 0 ? 'Settle / Pay Extra Advance to Farmer' : 'Give Advance Payment to Farmer'}
                </h4>
                {ledgerData.summary.pendingBalance > 0 && (
                  <button
                    type="button"
                    onClick={() => setPayAmount(String(ledgerData.summary.pendingBalance))}
                    className="text-xs font-semibold text-[#166534] underline"
                  >
                    Fill Due ({formatINR(ledgerData.summary.pendingBalance)})
                  </button>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-4">
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  placeholder="Amount (₹)"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="input-field bg-white"
                />
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="input-field bg-white">
                  <option value="CASH">Cash Register</option>
                  <option value="ONLINE">Online / UPI Register</option>
                </select>
                <input
                  placeholder="Note (e.g. Advance for next week)"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="input-field bg-white"
                />
                <button type="submit" disabled={paying} className="btn-primary">
                  <CheckCircle2 className="h-4 w-4" /> {paying ? 'Paying...' : 'Pay / Advance'}
                </button>
              </div>
              {Number(payAmount) > Math.max(0, Number(ledgerData.summary.pendingBalance || 0)) && (
                <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                  Extra {formatINR(Number(payAmount) - Math.max(0, Number(ledgerData.summary.pendingBalance || 0)))} will be saved as Farmer Advance and auto-deducted from future milk entries!
                </p>
              )}
            </form>

            <div className="max-h-60 overflow-y-auto rounded-lg border border-[#E5E7EB]">
              {/* Desktop Table */}
              <table className="hidden w-full text-left text-xs md:table">
                <thead className="sticky top-0 bg-slate-50">
                  <tr>
                    <th className="p-2">Date</th>
                    <th className="p-2">Milk</th>
                    <th className="p-2">Qty</th>
                    <th className="p-2">Fat %</th>
                    <th className="p-2">Rate</th>
                    <th className="p-2">Amount</th>
                    <th className="p-2">Status</th>
                    <th className="p-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {ledgerData.collections.map((c) => (
                    <tr key={c._id}>
                      <td className="p-2">{formatDateTime(c.collectionDate)}</td>
                      <td className="p-2">{c.shift} • {c.milkType}</td>
                      <td className="p-2 font-bold">{c.quantityLitres} L</td>
                      <td className="p-2">{c.fatPercent}%</td>
                      <td className="p-2">{formatINR(c.ratePerLitre)}/L {c.ratePerFat ? `(@${c.ratePerFat}/F)` : ''}</td>
                      <td className="p-2 font-bold text-[#166534]">{formatINR(c.totalAmount)}</td>
                      <td className="p-2"><StatusBadge status={c.paymentStatus} /></td>
                      <td className="p-2">
                        <button
                          type="button"
                          onClick={() => setDeleteMilkTarget({ ...c, supplierId: ledgerData.supplier })}
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                          title="Delete Milk Entry"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {ledgerData.payments
                    .filter((p) => p.referenceType === 'FARMER_SETTLEMENT')
                    .map((p) => (
                      <tr key={p._id} className="bg-emerald-50/40">
                        <td className="p-2">{formatDateTime(p.createdAt)}</td>
                        <td className="p-2 font-semibold text-[#14532D]" colSpan={4}>
                          Payment Settled ({p.paymentMethod}) {p.notes ? `— ${p.notes}` : ''}
                        </td>
                        <td className="p-2 font-bold text-emerald-700">-{formatINR(p.amount)}</td>
                        <td className="p-2"><StatusBadge status="PAID" /></td>
                        <td className="p-2">
                          <button
                            type="button"
                            onClick={() => setDeletePaymentTarget(p)}
                            className="rounded p-1 text-red-600 hover:bg-red-50"
                            title="Delete Payment Entry"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {/* Mobile Cards */}
              <div className="divide-y divide-[#E5E7EB] md:hidden">
                {ledgerData.collections.map((c) => (
                  <div key={c._id} className="space-y-1 p-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-[#1F2937]">{c.quantityLitres} L • {c.fatPercent}% Fat</p>
                        <p className="text-[11px] text-[#64748B]">{formatDateTime(c.collectionDate)} ({c.shift})</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[#166534]">{formatINR(c.totalAmount)}</span>
                        <button
                          type="button"
                          onClick={() => setDeleteMilkTarget({ ...c, supplierId: ledgerData.supplier })}
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                          title="Delete Milk Entry"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
                      <span>{c.milkType} • {formatINR(c.ratePerLitre)}/L</span>
                      <StatusBadge status={c.paymentStatus} />
                    </div>
                  </div>
                ))}
                {ledgerData.payments
                  .filter((p) => p.referenceType === 'FARMER_SETTLEMENT')
                  .map((p) => (
                    <div key={p._id} className="space-y-1 bg-emerald-50/50 p-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#14532D]">Payment ({p.paymentMethod})</p>
                          <p className="text-[11px] text-[#64748B]">{formatDateTime(p.createdAt)}{p.notes ? ` • ${p.notes}` : ''}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-emerald-700">-{formatINR(p.amount)}</span>
                          <button
                            type="button"
                            onClick={() => setDeletePaymentTarget(p)}
                            className="rounded p-1 text-red-600 hover:bg-red-50"
                            title="Delete Payment Entry"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteMilkTarget)}
        onClose={() => setDeleteMilkTarget(null)}
        onConfirm={handleDeleteMilk}
        loading={deletingMilk}
        danger
        title="Delete Milk Collection Entry"
        message={
          deleteMilkTarget
            ? `Are you sure you want to delete ${deleteMilkTarget.supplierId?.name || 'Farmer'}'s ${deleteMilkTarget.quantityLitres} L (${formatINR(deleteMilkTarget.totalAmount)}) milk entry? Tank stock, farmer payable, and Gala balances will be reversed automatically.`
            : ''
        }
        confirmLabel="Delete & Reverse"
      />

      <ConfirmDialog
        open={Boolean(deleteFarmerTarget)}
        onClose={() => setDeleteFarmerTarget(null)}
        onConfirm={handleDeleteFarmer}
        loading={deletingFarmer}
        danger
        title="Delete Farmer from Ledger"
        message={
          deleteFarmerTarget
            ? `Are you sure you want to delete "${deleteFarmerTarget.name}" (${deleteFarmerTarget.farmerCode || deleteFarmerTarget.phone}) from the Farmer Ledger? (Pending balance must be ₹0.)`
            : ''
        }
        confirmLabel="Yes, Delete Farmer"
      />

      <ConfirmDialog
        open={Boolean(deletePaymentTarget)}
        onClose={() => setDeletePaymentTarget(null)}
        onConfirm={handleDeleteFarmerPayment}
        loading={deletingPayment}
        danger
        title="Delete Farmer Payment Entry"
        message={
          deletePaymentTarget
            ? `Are you sure you want to delete this ${formatINR(deletePaymentTarget.amount)} payment entry? Cash/Online Gala will be reversed back and the farmer's pending due will be recalculated.`
            : ''
        }
        confirmLabel="Yes, Delete Payment"
      />
    </div>
  );
}
