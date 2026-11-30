import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { Server, Socket } from 'socket.io';
import { ThongBao } from 'src/entity/notification.entity';

@WebSocketGateway({ namespace: 'notifications', cors: { origin: '*' } })
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwtService: JwtService) {}

  async handleConnection(client: Socket) {
    const token = this.extractToken(client);
    if (!token) {
      client.disconnect();
      return;
    }
    try {
      const payload = await this.jwtService.verifyAsync<{ TaiKhoan?: string }>(token);
      if (!payload?.TaiKhoan) {
        client.disconnect();
        return;
      }
      client.data.taiKhoan = payload.TaiKhoan;
      await client.join(payload.TaiKhoan);
    } catch {
      client.disconnect();
    }
  }

  handleDisconnect(client: Socket) {
    // Socket.IO tự động rời khỏi các room khi ngắt kết nối.
    void client;
  }

  sendNotification(taiKhoan: string, payload: ThongBao) {
    if (!this.server || !taiKhoan) return;
    this.server.to(taiKhoan).emit('notification:new', payload);
  }

  private extractToken(client: Socket): string | undefined {
    const authToken = client.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.trim()) {
      return authToken.replace(/^Bearer\s+/i, '').trim();
    }
    const headerAuth = client.handshake.headers?.authorization;
    if (typeof headerAuth === 'string') {
      const [type, token] = headerAuth.split(' ');
      if (type === 'Bearer' && token) return token.trim();
    }
    return undefined;
  }
}
