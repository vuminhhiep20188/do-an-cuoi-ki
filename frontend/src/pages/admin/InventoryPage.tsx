import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Table, Tag, Button, Modal, Form, InputNumber, Input,
  Alert, Tooltip, Progress, Select, Space,
} from 'antd';
import {
  WarningOutlined, SearchOutlined, SyncOutlined,
  FileExcelOutlined, DownloadOutlined,
} from '@ant-design/icons';
import * as XLSX from 'xlsx';
import api from '../../services/api';
import toast from 'react-hot-toast';

const STATUS_COLORS: Record<string, string> = {
  active: 'green', inactive: 'default', discontinued: 'red',
};
const STATUS_LABELS: Record<string, string> = {
  active: 'Đang bán', inactive: 'Tạm dừng', discontinued: 'Ngừng bán',
};

// ── Hàm xuất Excel ───────────────────────────────────────────────
function exportToExcel(rows: any[], filename: string) {
  const sheetData = rows.map((r) => {
    const avail = r.inventory?.availableStock ?? 0;
    const total = r.inventory?.totalStock ?? 0;
    const reserved = r.inventory?.reservedStock ?? 0;
    const alert = r.inventory?.lowStockAlert ?? 0;
    const pct = total > 0 ? Math.round((avail / total) * 100) : 0;

    let stockStatus = 'Còn hàng';
    if (avail === 0) stockStatus = 'Hết hàng';
    else if (avail <= alert) stockStatus = 'Sắp hết';

    return {
      'SKU': r.sku || '',
      'Tên sản phẩm': r.name || '',
      'Thương hiệu': r.brand || '',
      'Trạng thái sản phẩm': STATUS_LABELS[r.status] || r.status || '',
      'Tổng tồn kho': total,
      'Khả dụng (shop)': avail,
      'Đang giữ (đơn hàng)': reserved,
      'Ngưỡng cảnh báo': alert,
      '% khả dụng': `${pct}%`,
      'Tình trạng tồn kho': stockStatus,
    };
  });

  const ws = XLSX.utils.json_to_sheet(sheetData);

  // Căn chỉnh độ rộng cột
  ws['!cols'] = [
    { wch: 16 }, { wch: 36 }, { wch: 18 }, { wch: 20 },
    { wch: 14 }, { wch: 16 }, { wch: 18 }, { wch: 16 },
    { wch: 12 }, { wch: 18 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Tồn kho');
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export default function AdminInventoryPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [filterStock, setFilterStock] = useState<string>('');
  const [filterBrand, setFilterBrand] = useState<string>('');
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [adjustModal, setAdjustModal] = useState<any>(null);
  const [syncModal, setSyncModal] = useState<any>(null);
  const [form] = Form.useForm();
  const [syncForm] = Form.useForm();
  const queryClient = useQueryClient();

  // Lấy tất cả dữ liệu (không phân trang khi cần export)
  const { data, isLoading } = useQuery({
    queryKey: ['inventory', page, search],
    queryFn: () =>
      api.get(`/inventory?page=${page}&limit=20${search ? `&keyword=${search}` : ''}`).then((r) => r.data),
  });

  // Lấy toàn bộ để export (limit cao)
  const { data: allData, isFetching: isFetchingAll } = useQuery({
    queryKey: ['inventory-all', search],
    queryFn: () =>
      api.get(`/inventory?page=1&limit=9999${search ? `&keyword=${search}` : ''}`).then((r) => r.data),
    staleTime: 30 * 1000,
  });

  const { data: lowStock } = useQuery({
    queryKey: ['inventory-low'],
    queryFn: () => api.get('/inventory/low-stock').then((r) => r.data),
  });

  const adjustMutation = useMutation({
    mutationFn: (values: any) =>
      api.post('/inventory/adjust', { productId: adjustModal._id, ...values }),
    onSuccess: () => {
      toast.success('Đã điều chỉnh tồn kho');
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-all'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-low'] });
      setAdjustModal(null);
      form.resetFields();
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const syncMutation = useMutation({
    mutationFn: ({ id, availableStock }: any) =>
      api.put(`/products/${id}`, { 'inventory.availableStock': availableStock }),
    onSuccess: () => {
      toast.success('Đã đồng bộ tồn kho khả dụng');
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['inventory-all'] });
      setSyncModal(null);
      syncForm.resetFields();
    },
    onError: (err: any) => toast.error(err.response?.data?.error?.message || 'Lỗi'),
  });

  const rawProducts: any[] = data?.items || [];
  const total = data?.total || 0;
  const allProducts: any[] = allData?.items || [];
  const lowStockItems = lowStock || [];

  // ── Lấy danh sách brands từ dữ liệu ──────────────────────────────
  const brandOptions = useMemo(() => {
    const set = new Set(allProducts.map((p) => p.brand).filter(Boolean));
    return Array.from(set).sort().map((b) => ({ value: b, label: b }));
  }, [allProducts]);

  // ── Lọc phía client (trên trang hiện tại) ────────────────────────
  const displayProducts = useMemo(() => {
    return rawProducts.filter((r) => {
      if (filterStatus && r.status !== filterStatus) return false;
      if (filterBrand && r.brand !== filterBrand) return false;
      if (filterStock) {
        const avail = r.inventory?.availableStock ?? 0;
        const alert = r.inventory?.lowStockAlert ?? 10;
        if (filterStock === 'out' && avail !== 0) return false;
        if (filterStock === 'low' && !(avail > 0 && avail <= alert)) return false;
        if (filterStock === 'ok' && (avail === 0 || avail <= alert)) return false;
      }
      return true;
    });
  }, [rawProducts, filterStatus, filterBrand, filterStock]);

  // ── Rows để export (ưu tiên đã chọn > tất cả lọc được) ──────────
  const getExportRows = () => {
    const source = allProducts.length > 0 ? allProducts : rawProducts;
    const filtered = source.filter((r) => {
      if (filterStatus && r.status !== filterStatus) return false;
      if (filterBrand && r.brand !== filterBrand) return false;
      if (filterStock) {
        const avail = r.inventory?.availableStock ?? 0;
        const alert = r.inventory?.lowStockAlert ?? 10;
        if (filterStock === 'out' && avail !== 0) return false;
        if (filterStock === 'low' && !(avail > 0 && avail <= alert)) return false;
        if (filterStock === 'ok' && (avail === 0 || avail <= alert)) return false;
      }
      return true;
    });
    if (selectedRowKeys.length > 0) {
      return filtered.filter((r) => selectedRowKeys.includes(r._id));
    }
    return filtered;
  };

  const handleExport = () => {
    const rows = getExportRows();
    if (rows.length === 0) {
      toast.error('Không có sản phẩm nào để xuất');
      return;
    }
    const now = new Date();
    const dateStr = `${now.getDate()}-${now.getMonth() + 1}-${now.getFullYear()}`;
    const name = selectedRowKeys.length > 0
      ? `ton-kho-chon-loc_${dateStr}`
      : `ton-kho-tat-ca_${dateStr}`;
    exportToExcel(rows, name);
    toast.success(`Đã xuất ${rows.length} sản phẩm ra Excel`);
  };

  const clearFilters = () => {
    setFilterStatus('');
    setFilterStock('');
    setFilterBrand('');
    setSearch('');
    setPage(1);
    setSelectedRowKeys([]);
  };

  const openAdjust = (r: any) => {
    setAdjustModal(r);
    form.setFieldsValue({ quantity: undefined, note: '' });
  };

  const openSync = (r: any) => {
    const expected = (r.inventory?.totalStock || 0) - (r.inventory?.reservedStock || 0);
    setSyncModal(r);
    syncForm.setFieldsValue({ availableStock: Math.max(0, expected) });
  };

  const hasActiveFilters = filterStatus || filterStock || filterBrand || search;

  const columns = [
    {
      title: 'Sản phẩm',
      key: 'product',
      render: (_: any, r: any) => (
        <div>
          <div className="font-medium text-sm">{r.name}</div>
          <div className="text-xs text-gray-400">{r.sku}</div>
        </div>
      ),
    },
    { title: 'Thương hiệu', dataIndex: 'brand', key: 'brand' },
    {
      title: 'Trên shop',
      key: 'status',
      render: (_: any, r: any) => (
        <Tag color={STATUS_COLORS[r.status] || 'default'}>
          {STATUS_LABELS[r.status] || r.status}
        </Tag>
      ),
    },
    {
      title: 'Tổng tồn kho',
      key: 'total',
      render: (_: any, r: any) => (
        <span className="font-medium">{r.inventory?.totalStock ?? 0}</span>
      ),
    },
    {
      title: 'Khả dụng (shop)',
      key: 'avail',
      render: (_: any, r: any) => {
        const avail = r.inventory?.availableStock ?? 0;
        const alert = r.inventory?.lowStockAlert ?? 10;
        const tot = r.inventory?.totalStock ?? 0;
        const isLow = avail <= alert && avail > 0;
        const isEmpty = avail === 0;
        const pct = tot > 0 ? Math.round((avail / tot) * 100) : 0;
        return (
          <Tooltip title={`${pct}% tổng tồn kho còn khả dụng`}>
            <div className="min-w-[90px]">
              <div className="flex items-center gap-1 mb-1">
                <Tag color={isEmpty ? 'red' : isLow ? 'orange' : 'green'} className="mr-0">
                  {avail}
                </Tag>
                {isEmpty && <span className="text-xs text-red-500 font-medium">Hết hàng</span>}
                {isLow && !isEmpty && <span className="text-xs text-orange-500">Sắp hết</span>}
              </div>
              <Progress
                percent={pct}
                size="small"
                showInfo={false}
                strokeColor={isEmpty ? '#ef4444' : isLow ? '#f97316' : '#22c55e'}
              />
            </div>
          </Tooltip>
        );
      },
    },
    {
      title: 'Đang giữ',
      key: 'reserved',
      render: (_: any, r: any) => {
        const reserved = r.inventory?.reservedStock ?? 0;
        return reserved > 0
          ? <Tag color="blue">{reserved}</Tag>
          : <span className="text-gray-300">—</span>;
      },
    },
    {
      title: 'Cảnh báo',
      key: 'alert',
      render: (_: any, r: any) => (
        <span className="text-sm text-gray-500">{r.inventory?.lowStockAlert ?? 0}</span>
      ),
    },
    {
      title: 'Đồng bộ',
      key: 'sync',
      render: (_: any, r: any) => {
        const avail = r.inventory?.availableStock ?? 0;
        const expected = Math.max(0, (r.inventory?.totalStock ?? 0) - (r.inventory?.reservedStock ?? 0));
        const outOfSync = avail !== expected;
        return outOfSync ? (
          <Tooltip title={`Khả dụng (${avail}) ≠ Tổng − Giữ = ${expected}. Nhấn để sửa.`}>
            <Tag
              color="volcano"
              icon={<SyncOutlined />}
              className="cursor-pointer"
              onClick={() => openSync(r)}
            >
              Lệch
            </Tag>
          </Tooltip>
        ) : (
          <Tag color="green">✓ OK</Tag>
        );
      },
    },
    {
      title: '',
      key: 'action',
      render: (_: any, r: any) => (
        <Button
          size="small"
          type="primary"
          style={{ backgroundColor: '#7c3aed', borderColor: '#7c3aed' }}
          onClick={() => openAdjust(r)}
        >
          Điều chỉnh
        </Button>
      ),
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">Quản lý kho hàng</h1>
        <Button
          type="primary"
          icon={<FileExcelOutlined />}
          onClick={handleExport}
          loading={isFetchingAll}
          style={{ backgroundColor: '#16a34a', borderColor: '#16a34a' }}
        >
          {selectedRowKeys.length > 0
            ? `Xuất Excel (${selectedRowKeys.length} đã chọn)`
            : `Xuất Excel ${hasActiveFilters ? '(đã lọc)' : '(tất cả)'}`}
        </Button>
      </div>

      {/* Low stock alert */}
      {lowStockItems.length > 0 && (
        <Alert
          type="warning"
          icon={<WarningOutlined />}
          message={`⚠️ ${lowStockItems.length} sản phẩm sắp hết hàng`}
          description={
            <div className="flex flex-wrap gap-2 mt-1">
              {lowStockItems.slice(0, 5).map((p: any) => (
                <Tag key={p._id} color="orange">
                  {p.name} — còn {p.inventory?.availableStock}
                </Tag>
              ))}
              {lowStockItems.length > 5 && (
                <span className="text-xs text-gray-500">+{lowStockItems.length - 5} sản phẩm khác</span>
              )}
            </div>
          }
          showIcon
          className="mb-4"
          closable
        />
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 mb-3 bg-gray-50 rounded p-2 border">
        <span><strong>Tổng</strong> = Khả dụng + Đang giữ</span>
        <span>|</span>
        <span><strong>Khả dụng</strong> = Số khách còn mua được trên shop</span>
        <span>|</span>
        <span><strong>Đang giữ</strong> = Đơn đã đặt chưa hoàn thành</span>
      </div>

      {/* ── Bộ lọc & Tìm kiếm ─────────────────────────────────────── */}
      <div className="bg-gray-50 border rounded-lg p-3 mb-4">
        <div className="flex flex-wrap gap-3 items-end">
          {/* Tìm kiếm */}
          <div>
            <div className="text-xs text-gray-500 mb-1">Tìm kiếm</div>
            <Input.Search
              placeholder="Tên sản phẩm, SKU..."
              style={{ width: 220 }}
              prefix={<SearchOutlined />}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onSearch={(v) => { setSearch(v); setPage(1); setSelectedRowKeys([]); }}
              allowClear
              onClear={() => { setSearch(''); setPage(1); setSelectedRowKeys([]); }}
            />
          </div>

          {/* Lọc thương hiệu */}
          <div>
            <div className="text-xs text-gray-500 mb-1">Thương hiệu</div>
            <Select
              placeholder="Tất cả"
              style={{ width: 160 }}
              value={filterBrand || undefined}
              onChange={(v) => { setFilterBrand(v || ''); setSelectedRowKeys([]); }}
              options={[{ value: '', label: 'Tất cả' }, ...brandOptions]}
              allowClear
              onClear={() => setFilterBrand('')}
            />
          </div>

          {/* Lọc trạng thái sản phẩm */}
          <div>
            <div className="text-xs text-gray-500 mb-1">Trạng thái sản phẩm</div>
            <Select
              placeholder="Tất cả"
              style={{ width: 150 }}
              value={filterStatus || undefined}
              onChange={(v) => { setFilterStatus(v || ''); setSelectedRowKeys([]); }}
              options={[
                { value: '', label: 'Tất cả' },
                { value: 'active', label: 'Đang bán' },
                { value: 'inactive', label: 'Tạm dừng' },
                { value: 'discontinued', label: 'Ngừng bán' },
              ]}
              allowClear
              onClear={() => setFilterStatus('')}
            />
          </div>

          {/* Lọc tình trạng tồn kho */}
          <div>
            <div className="text-xs text-gray-500 mb-1">Tình trạng tồn kho</div>
            <Select
              placeholder="Tất cả"
              style={{ width: 160 }}
              value={filterStock || undefined}
              onChange={(v) => { setFilterStock(v || ''); setSelectedRowKeys([]); }}
              options={[
                { value: '', label: 'Tất cả' },
                { value: 'out', label: '🔴 Hết hàng (= 0)' },
                { value: 'low', label: '🟠 Sắp hết (≤ ngưỡng)' },
                { value: 'ok', label: '🟢 Còn hàng' },
              ]}
              allowClear
              onClear={() => setFilterStock('')}
            />
          </div>

          {/* Xóa lọc */}
          {hasActiveFilters && (
            <Button size="small" onClick={clearFilters}>
              Xóa lọc
            </Button>
          )}
        </div>

        {/* Thông tin đã chọn */}
        {selectedRowKeys.length > 0 && (
          <div className="mt-2 flex items-center gap-3 text-sm">
            <span className="text-purple-700 font-medium">
              Đã chọn {selectedRowKeys.length} sản phẩm
            </span>
            <Button
              size="small"
              type="link"
              className="p-0 text-gray-400"
              onClick={() => setSelectedRowKeys([])}
            >
              Bỏ chọn tất cả
            </Button>
            <Button
              size="small"
              icon={<DownloadOutlined />}
              style={{ backgroundColor: '#16a34a', borderColor: '#16a34a', color: '#fff' }}
              onClick={handleExport}
            >
              Xuất {selectedRowKeys.length} sản phẩm đã chọn
            </Button>
          </div>
        )}
      </div>

      {/* ── Bảng dữ liệu ─────────────────────────────────────────── */}
      <Table
        dataSource={displayProducts}
        columns={columns}
        rowKey="_id"
        loading={isLoading}
        rowSelection={{
          selectedRowKeys,
          onChange: (keys) => setSelectedRowKeys(keys),
          selections: [
            Table.SELECTION_ALL,
            Table.SELECTION_INVERT,
            Table.SELECTION_NONE,
          ],
        }}
        pagination={{
          current: page,
          pageSize: 20,
          total,
          onChange: (p) => { setPage(p); setSelectedRowKeys([]); },
          showTotal: (t) => `${t} sản phẩm`,
        }}
        scroll={{ x: 1000 }}
        size="small"
        rowClassName={(r) => {
          if ((r.inventory?.availableStock ?? 0) === 0) return 'bg-red-50';
          if ((r.inventory?.availableStock ?? 0) <= (r.inventory?.lowStockAlert ?? 10)) return 'bg-orange-50';
          return '';
        }}
        footer={() => (
          <div className="flex items-center justify-between text-xs text-gray-500">
            <Space>
              <span>🔴 Hết hàng</span>
              <span>🟠 Sắp hết (màu cam)</span>
              <span>🟢 Còn hàng (bình thường)</span>
            </Space>
            {displayProducts.length > 0 && (
              <span>Hiển thị {displayProducts.length} / {total} sản phẩm</span>
            )}
          </div>
        )}
      />

      {/* ── Modal Điều chỉnh ────────────────────────────────────── */}
      <Modal
        title={
          <div>
            <div>Điều chỉnh tồn kho: <span className="text-purple-700">{adjustModal?.name}</span></div>
            <div className="text-sm font-normal text-gray-500 mt-1">
              Tổng: <strong>{adjustModal?.inventory?.totalStock ?? 0}</strong>
              {' | '}Khả dụng: <strong>{adjustModal?.inventory?.availableStock ?? 0}</strong>
              {' | '}Đang giữ: <strong>{adjustModal?.inventory?.reservedStock ?? 0}</strong>
            </div>
          </div>
        }
        open={!!adjustModal}
        onCancel={() => { setAdjustModal(null); form.resetFields(); }}
        onOk={() => form.submit()}
        confirmLoading={adjustMutation.isPending}
        okText="Xác nhận"
        okButtonProps={{ style: { backgroundColor: '#7c3aed', borderColor: '#7c3aed' } }}
      >
        <Form form={form} layout="vertical" onFinish={(v) => adjustMutation.mutate(v)}>
          <Form.Item
            name="quantity"
            label="Số lượng điều chỉnh"
            rules={[{ required: true, message: 'Nhập số lượng' }]}
            extra={
              <span className="text-xs">
                Số <span className="text-green-600 font-medium">dương (+)</span> = nhập thêm hàng &nbsp;|&nbsp;
                Số <span className="text-red-500 font-medium">âm (−)</span> = xuất / kiểm kê bớt
              </span>
            }
          >
            <InputNumber style={{ width: '100%' }} placeholder="VD: 50 hoặc -10" />
          </Form.Item>
          <Form.Item name="note" label="Lý do / Ghi chú" rules={[{ required: true, message: 'Nhập lý do' }]}>
            <Input placeholder="VD: Nhập hàng từ NCC, kiểm kê thực tế, hàng lỗi trả về..." />
          </Form.Item>
        </Form>
      </Modal>

      {/* ── Modal Đồng bộ ──────────────────────────────────────── */}
      <Modal
        title={
          <div className="flex items-center gap-2 text-orange-600">
            <SyncOutlined />
            Đồng bộ tồn kho: {syncModal?.name}
          </div>
        }
        open={!!syncModal}
        onCancel={() => { setSyncModal(null); syncForm.resetFields(); }}
        onOk={() => syncForm.submit()}
        confirmLoading={syncMutation.isPending}
        okText="Đồng bộ ngay"
        okButtonProps={{ style: { backgroundColor: '#ea580c', borderColor: '#ea580c' } }}
      >
        <Alert
          type="warning"
          showIcon
          className="mb-4"
          message="Số liệu không khớp"
          description={
            <span>
              Khả dụng hiện tại: <strong>{syncModal?.inventory?.availableStock}</strong>
              {' ≠ '}
              Tổng ({syncModal?.inventory?.totalStock}) − Đang giữ ({syncModal?.inventory?.reservedStock}){' '}
              = <strong>{(syncModal?.inventory?.totalStock ?? 0) - (syncModal?.inventory?.reservedStock ?? 0)}</strong>
            </span>
          }
        />
        <Form
          form={syncForm}
          layout="vertical"
          onFinish={(v) => syncMutation.mutate({ id: syncModal._id, availableStock: v.availableStock })}
        >
          <Form.Item
            name="availableStock"
            label="Đặt lại số khả dụng thành"
            rules={[{ required: true }, { type: 'number', min: 0 }]}
          >
            <InputNumber style={{ width: '100%' }} min={0} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
