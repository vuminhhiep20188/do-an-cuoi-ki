import { useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { Layout, Menu, Button, Avatar, Dropdown } from 'antd';
import {
  DashboardOutlined,
  ShoppingOutlined,
  InboxOutlined,
  UserOutlined,
  TagOutlined,
  BarChartOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  WarningOutlined,
  FileTextOutlined,
  TeamOutlined,
  DollarOutlined,
  StarOutlined,
  GlobalOutlined,
  ImportOutlined,
  RollbackOutlined,
  ShopOutlined,
  ScanOutlined,
  FireOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { useAuthStore } from '../../store/auth.store';
import NotificationBell from '../NotificationBell';

const { Sider, Content, Header } = Layout;

const menuItems = [
  { key: '/admin', icon: <DashboardOutlined />, label: <Link to="/admin">Dashboard</Link> },
  { key: '/admin/don-hang', icon: <InboxOutlined />, label: <Link to="/admin/don-hang">Đơn hàng</Link> },
  { key: '/admin/san-pham', icon: <ShoppingOutlined />, label: <Link to="/admin/san-pham">Sản phẩm</Link> },
  {
    key: '/admin/kho',
    icon: <WarningOutlined />,
    label: 'Kho hàng',
    children: [
      { key: '/admin/kho-hang', icon: <InboxOutlined />, label: <Link to="/admin/kho-hang">Tồn kho</Link> },
      { key: '/admin/kho/nhap-hang', icon: <ImportOutlined />, label: <Link to="/admin/kho/nhap-hang">Nhập hàng</Link> },
      { key: '/admin/kho/tra-hang', icon: <RollbackOutlined />, label: <Link to="/admin/kho/tra-hang">Trả hàng</Link> },
      { key: '/admin/kho/nha-cung-cap', icon: <ShopOutlined />, label: <Link to="/admin/kho/nha-cung-cap">Nhà cung cấp</Link> },
    ],
  },
  { key: '/admin/khach-hang', icon: <UserOutlined />, label: <Link to="/admin/khach-hang">Khách hàng</Link> },
  { key: '/admin/marketing', icon: <TagOutlined />, label: <Link to="/admin/marketing">Marketing</Link> },
  { key: '/admin/nhan-su', icon: <TeamOutlined />, label: <Link to="/admin/nhan-su">Nhân sự</Link> },
  { key: '/admin/tai-chinh', icon: <DollarOutlined />, label: <Link to="/admin/tai-chinh">Tài chính</Link> },
  { key: '/admin/bao-cao', icon: <BarChartOutlined />, label: <Link to="/admin/bao-cao">Báo cáo</Link> },
  { key: '/admin/hoa-don', icon: <FileTextOutlined />, label: <Link to="/admin/hoa-don">Hóa đơn</Link> },
  { key: '/admin/danh-gia', icon: <StarOutlined />, label: <Link to="/admin/danh-gia">Đánh giá</Link> },
  { key: '/admin/san-tmdt', icon: <GlobalOutlined />, label: <Link to="/admin/san-tmdt">Sàn TMĐT</Link> },
  { key: '/admin/pos', icon: <ScanOutlined />, label: <Link to="/admin/pos">Bán tại quầy (POS)</Link> },
  { key: '/admin/dau-gia-quan-ly', icon: <FireOutlined />, label: <Link to="/admin/dau-gia-quan-ly">Quản lý Đấu giá</Link> },
  { key: '/admin/trao-doi-quan-ly', icon: <SwapOutlined />, label: <Link to="/admin/trao-doi-quan-ly">Quản lý Trao đổi</Link> },
];

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const { user, clearAuth } = useAuthStore();
  const location = useLocation();
  const navigate = useNavigate();

  // Flatten all keys (including submenu children) for selectedKey detection
  const allKeys: { key: string }[] = menuItems.flatMap((m: any) => m.children ? m.children : [m]);
  const selectedKey = allKeys
    .slice()
    .reverse()
    .find((m) => location.pathname === m.key || location.pathname.startsWith(m.key + '/'))?.key || '/admin';

  // Open submenus that contain the selected key
  const openKeys = menuItems
    .filter((m: any) => m.children?.some((c: any) => c.key === selectedKey))
    .map((m: any) => m.key);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        style={{ background: '#1e1b4b' }}
        width={220}
      >
        <div
          className="flex items-center justify-center py-4 border-b"
          style={{ borderColor: '#312e81' }}
        >
          {collapsed ? (
            <span className="text-2xl">🌸</span>
          ) : (
            <span className="text-white font-bold text-base">🌸 Perfume Admin</span>
          )}
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selectedKey]}
          defaultOpenKeys={openKeys}
          items={menuItems}
          style={{ background: '#1e1b4b', borderRight: 0, marginTop: 8 }}
        />
      </Sider>

      <Layout>
        <Header
          className="bg-white flex items-center justify-between shadow-sm"
          style={{ padding: '0 20px', height: 56 }}
        >
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
          />
          <div className="flex items-center gap-3">
            <NotificationBell />
            <Dropdown
              menu={{
                items: [
                  { key: 'store', label: <Link to="/">🏪 Xem cửa hàng</Link> },
                  { type: 'divider' },
                  {
                    key: 'logout',
                    label: <span className="text-red-500">Đăng xuất</span>,
                    icon: <LogoutOutlined className="text-red-500" />,
                    onClick: () => {
                      clearAuth();
                      navigate('/dang-nhap');
                    },
                  },
                ],
              }}
              placement="bottomRight"
              trigger={['click']}
            >
              <div className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 px-2 py-1 rounded">
                <Avatar size={30} style={{ backgroundColor: '#7c3aed', fontSize: 12 }}>
                  {(user?.profile?.fullName || user?.email || 'U').charAt(0).toUpperCase()}
                </Avatar>
                <div className="hidden md:block">
                  <div className="text-sm font-medium text-gray-800">
                    {user?.profile?.fullName || user?.email}
                  </div>
                  <div className="text-xs text-gray-400">{user?.role}</div>
                </div>
              </div>
            </Dropdown>
          </div>
        </Header>

        <Content className="m-4" style={{ overflow: 'initial' }}>
          <div className="bg-white rounded-lg p-6 min-h-full shadow-sm">
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  );
}
