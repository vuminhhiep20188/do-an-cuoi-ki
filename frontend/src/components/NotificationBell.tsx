import { Badge, Popover, Button, Spin, Empty, Divider } from 'antd';
import { BellOutlined, CheckOutlined, DeleteOutlined } from '@ant-design/icons';
import { useNotificationStore } from '../store/notification.store';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import 'dayjs/locale/vi';

dayjs.extend(relativeTime);
dayjs.locale('vi');

const TYPE_ICON: Record<string, string> = {
  new_order: '🛒',
  order_status: '📦',
  low_stock: '⚠️',
  return_request: '🔄',
  payment_received: '💰',
  system: '🔔',
};

export default function NotificationBell() {
  const { items, unreadCount, loading, markAsRead, markAllAsRead, remove } = useNotificationStore();

  const content = (
    <div className="w-80 max-h-96 flex flex-col">
      {/* Header */}
      <div className="flex justify-between items-center px-1 pb-2">
        <span className="font-semibold text-gray-800">
          Thông báo {unreadCount > 0 && <span className="text-purple-600">({unreadCount} mới)</span>}
        </span>
        {unreadCount > 0 && (
          <Button
            type="link"
            size="small"
            icon={<CheckOutlined />}
            className="text-xs text-purple-600 p-0"
            onClick={() => markAllAsRead()}
          >
            Đọc tất cả
          </Button>
        )}
      </div>

      <Divider className="my-0" />

      {/* List */}
      <div className="overflow-y-auto flex-1 max-h-72">
        {loading && <div className="flex justify-center py-6"><Spin /></div>}
        {!loading && items.length === 0 && (
          <Empty description="Không có thông báo" image={Empty.PRESENTED_IMAGE_SIMPLE} className="py-6" />
        )}
        {!loading && items.map((n) => (
          <div
            key={n._id}
            onClick={() => !n.isRead && markAsRead(n._id)}
            className={`flex gap-3 px-3 py-2.5 cursor-pointer hover:bg-gray-50 transition-colors border-b border-gray-50 ${!n.isRead ? 'bg-purple-50' : ''}`}
          >
            <span className="text-lg flex-shrink-0 mt-0.5">{TYPE_ICON[n.type] || '🔔'}</span>
            <div className="flex-1 min-w-0">
              <div className={`text-sm ${!n.isRead ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
                {n.title}
              </div>
              <div className="text-xs text-gray-500 truncate">{n.body}</div>
              <div className="text-xs text-gray-400 mt-0.5">{dayjs(n.createdAt).fromNow()}</div>
            </div>
            <button
              className="text-gray-300 hover:text-red-400 flex-shrink-0 self-start mt-1 transition-colors"
              onClick={(e) => { e.stopPropagation(); remove(n._id); }}
            >
              <DeleteOutlined style={{ fontSize: 12 }} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <Popover
      content={content}
      trigger="click"
      placement="bottomRight"
      overlayClassName="notification-popover"
      overlayStyle={{ padding: 0 }}
    >
      <Badge count={unreadCount} size="small" offset={[-2, 2]}>
        <button className="p-2 rounded-full hover:bg-gray-100 transition-colors text-gray-600">
          <BellOutlined style={{ fontSize: 20 }} />
        </button>
      </Badge>
    </Popover>
  );
}
