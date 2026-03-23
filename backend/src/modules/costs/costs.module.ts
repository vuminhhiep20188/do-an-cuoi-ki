import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CostsController } from './costs.controller';
import { CostsService } from './costs.service';
import { Cost, CostSchema } from './schemas/cost.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: Cost.name, schema: CostSchema }])],
  controllers: [CostsController],
  providers: [CostsService],
  exports: [CostsService],
})
export class CostsModule {}
