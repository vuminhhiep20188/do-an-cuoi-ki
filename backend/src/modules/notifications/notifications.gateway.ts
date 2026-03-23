import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { Logger } from '@nestjs/common';

@WebSocketGateway({
  cors: {
    origin: [
      'http://localhost:5173',
      'http://localhost:4173',
      process.env.FRONTEND_URL,
    ].filter(Boolean),
    credentials: true,
  },
  namespace: '/',
  transports: ['websocket', 'polling'],
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(NotificationsGateway.name);

  constructor(private readonly jwtService: JwtService) {}

  async handleConnection(client: Socket) {
    try {
      // Lấy token từ handshake auth hoặc query
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers?.authorization?.replace('Bearer ', '') ||
        client.handshake.query?.token;

      if (!token) {
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify(token as string);
      const userId: string = payload.sub || payload._id;
      const role: string = payload.role;

      // Gắn thông tin user vào socket để dùng sau
      (client as any).userId = userId;
      (client as any).role = role;

      // Join room cá nhân và room theo role
      await client.join(`user:${userId}`);
      await client.join(`role:${role}`);

      this.logger.log(`Client connected: ${userId} (${role}) — socket: ${client.id}`);
    } catch {
      // Token không hợp lệ → ngắt kết nối
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    const userId = (client as any).userId;
    if (userId) {
      this.logger.log(`Client disconnected: ${userId} — socket: ${client.id}`);
    }
  }

  // Client gửi event "mark_read" để đánh dấu đã đọc realtime
  @SubscribeMessage('mark_read')
  handleMarkRead(@MessageBody() data: { id: string }, @ConnectedSocket() client: Socket) {
    const userId = (client as any).userId;
    if (userId) {
      // Broadcast lại cho chính user đó (nếu mở nhiều tab)
      this.server.to(`user:${userId}`).emit('notification_read', { id: data.id });
    }
  }

  // ─── Emit helpers (được gọi từ NotificationsService) ─────────────────────

  /** Gửi thông báo đến user cụ thể */
  emitToUser(userId: string, notification: any) {
    this.server.to(`user:${userId}`).emit('notification', notification);
  }

  /** Gửi thông báo đến tất cả user có role nhất định */
  emitToRole(role: string, notification: any) {
    this.server.to(`role:${role}`).emit('notification', notification);
  }

  /** Gửi thông báo broadcast cho tất cả */
  emitBroadcast(notification: any) {
    this.server.emit('notification', notification);
  }
}
