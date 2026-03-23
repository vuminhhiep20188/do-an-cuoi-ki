import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Table, Tabs, Button, Tag, Modal, Form, Input, InputNumber,
  Select, Popconfirm, Space, Tooltip, Descriptions, Badge,
} from 'antd';
import {
  PlusOutlined, EditOutlined, UserDeleteOutlined, CheckOutlined,
  DollarOutlined, TeamOutlined, FileDoneOutlined,
} from '@ant-design/icons';
import api, { formatPrice } from '../../services/api';
import dayjs from 'dayjs';
import toast from 'react-hot-toast';

const DEPT_OPTIONS = [
  'Kinh doanh', 'Kho hàng', 'Kế toán', 'Marketing', 'IT', 'Hành chính', 'Quản lý',
].map((v) => ({ value: v, label: v }));

const PAYROLL_STATUS_COLORS: Record<string, string> = {
  draft: 'default', approved: 'blue', paid: 'green',
};
const PAYROLL_STATUS_LABELS: Record<string, string> = {
  draft: 'Nháp', approved: 'Đã duyệt', paid: 'Đã thanh toán',
};

export default function HRPage() {
  const [activeTab, setActiveTab] = useState('employees');
  const qc = useQueryClient();

  // Employees state
  const [empModalOpen, setEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<any>(null);
  const [empForm] = Form.useForm();
  const [empDetail, setEmpDetail] = useState<any>(null);

  // Payroll state
  const [payrollMonth, setPayrollMonth] = useState(dayjs().month() + 1);
  const [payrollYear, setPayrollYear] = useState(dayjs().year());
  const [payrollDetail, setPayrollDetail] = useState<any>(null);
  const [editPayroll, setEditPayroll] = useState<any>(null);
  const [payrollForm] = Form.useForm();

  // Queries
  const { data: empData, isLoading: empLoading } = useQuery({
    queryKey: ['employees'],
    queryFn: () => api.get('/employees?limit=100').then((r) => r.data),
  });

  const { data: payrollData, isLoading: payrollLoading } = useQuery({
    queryKey: ['payroll', payrollMonth, payrollYear],
    queryFn: () => api.get(`/payroll?month=${payrollMonth}&year=${payrollYear}&limit=100`).then((r) => r.data),
  });

  const employees = empData?.data?.items || empData?.items || empData || [];
  const payrolls = payrollData?.data?.items || payrollData?.items || payrollData || [];

  // Mutations
  const saveEmpMutation = useMutation({
    mutationFn: (values: any) => editingEmp
      ? api.put(`/employees/${editingEmp._id}`, values)
      : api.post('/employees', values),
    onSuccess: () => {
      toast.success(editingEmp ? 'Đã cập nhật nhân viên' : 'Đã thêm nhân viên');
      qc.invalidateQueries({ queryKey: ['employees'] });
      setEmpModalOpen(false);
      empForm.resetFields();
      setEditingEmp(null);
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const deactivateEmpMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/employees/${id}`),
    onSuccess: () => { toast.success('Đã vô hiệu hóa nhân viên'); qc.invalidateQueries({ queryKey: ['employees'] }); },
  });

  const generatePayrollMutation = useMutation({
    mutationFn: () => api.post('/payroll/generate', { month: payrollMonth, year: payrollYear }),
    onSuccess: () => { toast.success('Đã tạo bảng lương'); qc.invalidateQueries({ queryKey: ['payroll', payrollMonth, payrollYear] }); },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const approvePayrollMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/payroll/${id}/approve`),
    onSuccess: () => { toast.success('Đã duyệt'); qc.invalidateQueries({ queryKey: ['payroll', payrollMonth, payrollYear] }); },
  });

  const paidPayrollMutation = useMutation({
    mutationFn: (id: string) => api.patch(`/payroll/${id}/pay`),
    onSuccess: () => { toast.success('Đã đánh dấu thanh toán'); qc.invalidateQueries({ queryKey: ['payroll', payrollMonth, payrollYear] }); },
  });

  const updatePayrollMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.put(`/payroll/${id}`, data),
    onSuccess: () => {
      toast.success('Đã cập nhật bảng lương');
      qc.invalidateQueries({ queryKey: ['payroll', payrollMonth, payrollYear] });
      setEditPayroll(null);
      payrollForm.resetFields();
    },
    onError: (e: any) => toast.error(e.response?.data?.message || 'Lỗi'),
  });

  const openEditEmp = (emp: any) => {
    setEditingEmp(emp);
    empForm.setFieldsValue({
      department: emp.department,
      position: emp.position,
      salary: emp.salary,
      bankAccount: emp.bankAccount,
    });
    setEmpModalOpen(true);
  };

  const empColumns = [
    { title: 'Mã NV', dataIndex: 'employeeCode', key: 'code', render: (c: string) => <span className="font-mono text-sm">{c}</span> },
    { title: 'Phòng ban', dataIndex: 'department', key: 'dept' },
    { title: 'Chức vụ', dataIndex: 'position', key: 'pos' },
    {
      title: 'Lương cơ bản', key: 'salary',
      render: (_: any, r: any) => formatPrice(r.salary?.base || 0),
    },
    {
      title: 'Ngày vào', dataIndex: 'startDate', key: 'startDate',
      render: (d: string) => d ? dayjs(d).format('DD/MM/YYYY') : '—',
    },
    {
      title: 'Trạng thái', dataIndex: 'isActive', key: 'status',
      render: (v: boolean) => v
        ? <Badge status="success" text="Đang làm" />
        : <Badge status="default" text="Đã nghỉ" />,
    },
    {
      title: '', key: 'actions',
      render: (_: any, r: any) => (
        <Space>
          <Tooltip title="Xem chi tiết"><Button size="small" onClick={() => setEmpDetail(r)}>Chi tiết</Button></Tooltip>
          <Tooltip title="Chỉnh sửa"><Button size="small" icon={<EditOutlined />} onClick={() => openEditEmp(r)} /></Tooltip>
          {r.isActive && (
            <Popconfirm title="Vô hiệu hóa nhân viên này?" onConfirm={() => deactivateEmpMutation.mutate(r._id)} okText="Xác nhận" cancelText="Hủy" okButtonProps={{ danger: true }}>
              <Tooltip title="Vô hiệu hóa"><Button size="small" danger icon={<UserDeleteOutlined />} /></Tooltip>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const payrollColumns = [
    {
      title: 'Nhân viên', key: 'emp',
      render: (_: any, r: any) => (
        <div>
          <div className="font-medium text-sm">{r.employeeId?.fullName || r.employeeId?.employeeCode || '—'}</div>
          <div className="text-xs text-gray-400">{r.employeeId?.employeeCode} · {r.employeeId?.position}</div>
        </div>
      ),
    },
    { title: 'Lương CB', dataIndex: 'baseSalary', key: 'base', render: (v: number) => formatPrice(v) },
    { title: 'Phụ cấp', dataIndex: 'allowance', key: 'allowance', render: (v: number) => formatPrice(v || 0) },
    { title: 'Thưởng', dataIndex: 'bonus', key: 'bonus', render: (v: number) => v ? <span className="text-green-600">+{formatPrice(v)}</span> : '—' },
    { title: 'Khấu trừ', dataIndex: 'deduction', key: 'deduction', render: (v: number) => v ? <span className="text-red-500">-{formatPrice(v)}</span> : '—' },
    { title: 'Thực nhận', dataIndex: 'netSalary', key: 'net', render: (v: number) => <span className="font-bold text-green-700">{formatPrice(v)}</span> },
    {
      title: 'Trạng thái', dataIndex: 'status', key: 'status',
      render: (s: string) => <Tag color={PAYROLL_STATUS_COLORS[s]}>{PAYROLL_STATUS_LABELS[s]}</Tag>,
    },
    {
      title: '', key: 'actions',
      render: (_: any, r: any) => (
        <Space>
          {r.status === 'draft' && (
            <>
              <Tooltip title="Điều chỉnh thưởng/phạt">
                <Button size="small" icon={<EditOutlined />} onClick={() => {
                  setEditPayroll(r);
                  payrollForm.setFieldsValue({ bonus: r.bonus || 0, deduction: r.deduction || 0, note: r.note || '' });
                }} />
              </Tooltip>
              <Tooltip title="Duyệt lương">
                <Button size="small" type="primary" icon={<CheckOutlined />}
                  onClick={() => approvePayrollMutation.mutate(r._id)}
                  style={{ backgroundColor: '#7c3aed' }} />
              </Tooltip>
            </>
          )}
          {r.status === 'approved' && (
            <Tooltip title="Đánh dấu đã trả">
              <Button size="small" type="primary" icon={<DollarOutlined />} onClick={() => paidPayrollMutation.mutate(r._id)} style={{ backgroundColor: '#059669' }} />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  const MONTHS = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `Tháng ${i + 1}` }));
  const YEARS = [2023, 2024, 2025, 2026].map((y) => ({ value: y, label: `${y}` }));

  return (
    <div>
      <h1 className="text-xl font-bold text-gray-800 mb-6">👥 Quản lý Nhân sự</h1>

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: 'employees',
            label: <span><TeamOutlined /> Nhân viên</span>,
            children: (
              <div>
                <div className="flex justify-end mb-4">
                  <Button type="primary" icon={<PlusOutlined />} style={{ backgroundColor: '#7c3aed' }}
                    onClick={() => { setEditingEmp(null); empForm.resetFields(); setEmpModalOpen(true); }}>
                    Thêm nhân viên
                  </Button>
                </div>
                <Table
                  dataSource={Array.isArray(employees) ? employees : []}
                  columns={empColumns}
                  rowKey="_id"
                  loading={empLoading}
                  pagination={{ pageSize: 15 }}
                  locale={{ emptyText: 'Chưa có nhân viên' }}
                  size="middle"
                />
              </div>
            ),
          },
          {
            key: 'payroll',
            label: <span><FileDoneOutlined /> Bảng lương</span>,
            children: (
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <Select value={payrollMonth} onChange={setPayrollMonth} options={MONTHS} style={{ width: 120 }} />
                  <Select value={payrollYear} onChange={setPayrollYear} options={YEARS} style={{ width: 100 }} />
                  <Button type="primary" icon={<PlusOutlined />} onClick={() => generatePayrollMutation.mutate()}
                    loading={generatePayrollMutation.isPending} style={{ backgroundColor: '#7c3aed' }}>
                    Tạo bảng lương
                  </Button>
                </div>
                <Table
                  dataSource={Array.isArray(payrolls) ? payrolls : []}
                  columns={payrollColumns}
                  rowKey="_id"
                  loading={payrollLoading}
                  pagination={false}
                  locale={{ emptyText: 'Chưa có bảng lương. Nhấn "Tạo bảng lương" để tạo.' }}
                  size="middle"
                  summary={(rows) => {
                    const total = rows.reduce((s, r: any) => s + (r.netSalary || 0), 0);
                    return rows.length > 0 ? (
                      <Table.Summary.Row>
                        <Table.Summary.Cell index={0} colSpan={5}><strong>Tổng chi lương</strong></Table.Summary.Cell>
                        <Table.Summary.Cell index={5}><strong className="text-green-700">{formatPrice(total)}</strong></Table.Summary.Cell>
                        <Table.Summary.Cell index={6} colSpan={2} />
                      </Table.Summary.Row>
                    ) : null;
                  }}
                />
              </div>
            ),
          },
        ]}
      />

      {/* Payroll Edit Modal */}
      <Modal
        title={`Điều chỉnh lương — ${editPayroll?.employeeId?.fullName || editPayroll?.employeeId?.employeeCode || ''}`}
        open={!!editPayroll}
        onCancel={() => { setEditPayroll(null); payrollForm.resetFields(); }}
        onOk={() => payrollForm.submit()}
        okText="Lưu"
        confirmLoading={updatePayrollMutation.isPending}
        okButtonProps={{ style: { backgroundColor: '#7c3aed' } }}
      >
        <Form
          form={payrollForm}
          layout="vertical"
          onFinish={(values) => updatePayrollMutation.mutate({ id: editPayroll._id, data: values })}
        >
          <Form.Item name="bonus" label="Thưởng thêm (VND)">
            <InputNumber min={0} formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={(v) => Number(v!.replace(/,/g, '')) as any} className="w-full" />
          </Form.Item>
          <Form.Item name="deduction" label="Khấu trừ (VND)">
            <InputNumber min={0} formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')} parser={(v) => Number(v!.replace(/,/g, '')) as any} className="w-full" />
          </Form.Item>
          <Form.Item name="note" label="Ghi chú">
            <Input.TextArea rows={2} placeholder="Lý do thưởng/phạt..." />
          </Form.Item>
          {editPayroll && (
            <div className="bg-gray-50 rounded p-3 text-sm text-gray-600">
              <p>Lương CB: <strong>{formatPrice(editPayroll.baseSalary)}</strong></p>
              <p>Phụ cấp: <strong>{formatPrice(editPayroll.allowance || 0)}</strong></p>
              <p className="text-purple-700 font-semibold mt-1">Thực nhận = CB + Phụ cấp + Thưởng - Khấu trừ</p>
            </div>
          )}
        </Form>
      </Modal>

      {/* Employee Form Modal */}
      <Modal
        title={editingEmp ? 'Chỉnh sửa nhân viên' : 'Thêm nhân viên mới'}
        open={empModalOpen}
        onCancel={() => { setEmpModalOpen(false); setEditingEmp(null); empForm.resetFields(); }}
        onOk={() => empForm.submit()}
        okText={editingEmp ? 'Lưu' : 'Thêm'}
        confirmLoading={saveEmpMutation.isPending}
        okButtonProps={{ style: { backgroundColor: '#7c3aed' } }}
        width={500}
      >
        <Form form={empForm} layout="vertical" onFinish={(v) => saveEmpMutation.mutate(v)} className="mt-4">
          {!editingEmp && (
            <Form.Item name="userId" label="ID tài khoản (userId)" rules={[{ required: true, message: 'Nhập userId' }]}>
              <Input placeholder="MongoDB ObjectId của user" />
            </Form.Item>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name="department" label="Phòng ban" rules={[{ required: true }]}>
              <Select options={DEPT_OPTIONS} placeholder="Chọn phòng ban" />
            </Form.Item>
            <Form.Item name="position" label="Chức vụ" rules={[{ required: true, message: 'Nhập chức vụ' }]}>
              <Input placeholder="Nhân viên kinh doanh" />
            </Form.Item>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Form.Item name={['salary', 'base']} label="Lương cơ bản">
              <InputNumber min={0} className="w-full" placeholder="8000000" />
            </Form.Item>
            <Form.Item name={['salary', 'allowance']} label="Phụ cấp">
              <InputNumber min={0} className="w-full" placeholder="500000" />
            </Form.Item>
          </div>
          <Form.Item name={['bankAccount', 'number']} label="Số tài khoản ngân hàng">
            <Input placeholder="0123456789" />
          </Form.Item>
          <Form.Item name={['bankAccount', 'bank']} label="Ngân hàng">
            <Input placeholder="Vietcombank" />
          </Form.Item>
        </Form>
      </Modal>

      {/* Employee Detail Modal */}
      <Modal
        title={`Chi tiết nhân viên: ${empDetail?.employeeCode}`}
        open={!!empDetail}
        onCancel={() => setEmpDetail(null)}
        footer={null}
        width={500}
      >
        {empDetail && (
          <Descriptions bordered size="small" column={1} className="mt-4">
            <Descriptions.Item label="Mã NV">{empDetail.employeeCode}</Descriptions.Item>
            <Descriptions.Item label="Phòng ban">{empDetail.department}</Descriptions.Item>
            <Descriptions.Item label="Chức vụ">{empDetail.position}</Descriptions.Item>
            <Descriptions.Item label="Lương cơ bản">{formatPrice(empDetail.salary?.base || 0)}</Descriptions.Item>
            <Descriptions.Item label="Phụ cấp">{formatPrice(empDetail.salary?.allowance || 0)}</Descriptions.Item>
            <Descriptions.Item label="Ngân hàng">{empDetail.bankAccount?.bank || '—'}</Descriptions.Item>
            <Descriptions.Item label="Số TK">{empDetail.bankAccount?.number || '—'}</Descriptions.Item>
            <Descriptions.Item label="Ngày vào">
              {empDetail.startDate ? dayjs(empDetail.startDate).format('DD/MM/YYYY') : '—'}
            </Descriptions.Item>
            <Descriptions.Item label="Trạng thái">
              {empDetail.isActive
                ? <Badge status="success" text="Đang làm việc" />
                : <Badge status="default" text="Đã nghỉ" />}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Modal>
    </div>
  );
}
