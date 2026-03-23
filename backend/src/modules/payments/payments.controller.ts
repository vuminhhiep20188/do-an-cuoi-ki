import { Controller, Post, Get, Body, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Request } from 'express';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles, Role } from '../../common/decorators/roles.decorator';
import { Public } from '../../common/decorators/public.decorator';

@ApiTags('Payments')
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @ApiBearerAuth()
  @Post('vnpay/create')
  createVnpayUrl(@Body() body: { orderId: string; returnUrl?: string }, @Req() req: Request) {
    const ipAddr =
      (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      req.socket?.remoteAddress ||
      '127.0.0.1';
    return this.paymentsService.createVnpayUrl(body.orderId, body.returnUrl || '', ipAddr);
  }

  /** Return URL — người dùng quay lại từ VNPay (trình duyệt redirect) */
  @Public()
  @Get('vnpay/callback')
  handleVnpayCallback(@Query() query: any) {
    return this.paymentsService.handleVnpayCallback(query);
  }

  /** IPN URL — VNPay gọi trực tiếp server-to-server để xác nhận GD */
  @Public()
  @Get('vnpay/ipn')
  handleVnpayIpn(@Query() query: any) {
    return this.paymentsService.handleVnpayIpn(query);
  }

  @ApiBearerAuth()
  @Roles(Role.ADMIN, Role.STAFF_SALES)
  @Post('confirm')
  confirmBankTransfer(@Body() body: { orderId: string; transactionId: string }, @Req() req: Request & { user?: any }) {
    return this.paymentsService.confirmBankTransfer(body.orderId, body.transactionId, req.user?.sub);
  }
}
