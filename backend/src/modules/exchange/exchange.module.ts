import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ExchangeController } from './exchange.controller';
import { ExchangeService } from './exchange.service';
import { ExchangePost, ExchangePostSchema } from './schemas/exchange-post.schema';
import { ExchangeRequest, ExchangeRequestSchema } from './schemas/exchange-request.schema';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ExchangePost.name, schema: ExchangePostSchema },
      { name: ExchangeRequest.name, schema: ExchangeRequestSchema },
    ]),
    NotificationsModule,
  ],
  controllers: [ExchangeController],
  providers: [ExchangeService],
  exports: [ExchangeService],
})
export class ExchangeModule {}
